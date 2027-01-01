// Mocked contract tests for the frontend services; no real network or data mutations.
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const vm = require('node:vm')
const source = fs.readFileSync(path.join(__dirname, '../src/features/admin/admin.service.ts'), 'utf8')
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } }).outputText
const ok = (data = []) => ({ data: { success: true, message: 'OK', data } })
function load(api) {
  const exports = {}
  vm.runInNewContext(js, { exports, require: (name) => {
    assert.equal(name, '@/api/client')
    return api
  }, Error, Set, Promise, Number })
  return exports
}
const normal = (id, name = 'Item') => ({ id, name, is_active: true })
const asPlain = (obj) => JSON.parse(JSON.stringify(obj))
test('create university, faculty and department with required parent and null leader', async () => {
  const calls = []
  const service = load({ post: async (url, body) => { calls.push([url, asPlain(body)]); return ok(normal(1)) } })
  await service.createOrganization('university', 'University')
  await service.createOrganization('faculty', 'Faculty', 11)
  await service.createOrganization('department', 'Department', 22)
  assert.deepEqual(calls, [
    ['/universities', { name: 'University' }],
    ['/faculties', { name: 'Faculty', university_id: 11, admin_id: null }],
    ['/departments', { name: 'Department', faculty_id: 22, admin_id: null }],
  ])
  await assert.rejects(service.createOrganization('department', 'No parent'), /Select the assigned location/)
  assert.equal(calls.length, 3)
})
test('list queries use hierarchy filters and follow pages', async () => {
  const calls = []
  const service = load({ get: async (url, config) => {
    calls.push([url, asPlain(config.params)])
    return ok(config.params.page === 1 ? Array.from({ length: 100 }, (_, i) => normal(i + 1)) : [normal(101)])
  } })
  assert.equal((await service.listFaculties(8)).length, 101)
  assert.equal((await service.listDepartments(12)).length, 101)
  assert.deepEqual(calls.map(([url, params]) => [url, params.page, params['filter[university_id]'] ?? params['filter[faculty_id]']]), [
    ['/faculties', 1, 8], ['/faculties', 2, 8], ['/departments', 1, 12], ['/departments', 2, 12],
  ])
})
test('edit leaves administrative assignment and parent untouched', async () => {
  const service = load({ put: async (url, body) => {
    assert.equal(url, '/faculties/1')
    assert.deepEqual(asPlain(body), { name: 'Renamed', is_active: false })
    return ok(normal(1))
  } })
  await service.updateOrganization('faculty', 1, 'Renamed', false)
})
test('deletion preflight rejects children and user scope dependencies', async () => {
  const children = load({ get: async (url) => ok(url === '/universities/1' ? normal(1) : url === '/faculties' ? [normal(2)] : []) })
  await assert.rejects(children.checkOrganizationDeletion('university', normal(1)), /related records/)
  const scoped = load({ get: async (url) => ok(url === '/departments/1' ? { ...normal(1), admin: null } : url === '/users' ? [{ id: 9, scopes: [{ scope_type: 'DEPARTMENT', scope_id: 1 }] }] : []) })
  await assert.rejects(scoped.checkOrganizationDeletion('department', normal(1)), /Users are assigned/)
})
test('deletion requires fresh leader data, blocks assigned leader or buildings', async () => {
  const assigned = load({ get: async () => ok({ ...normal(1), admin: normal(9) }) })
  await assert.rejects(assigned.checkOrganizationDeletion('faculty', normal(1)), /leadership assignment/)
  const missing = load({ get: async () => ok(normal(1)) })
  await assert.rejects(missing.checkOrganizationDeletion('faculty', normal(1)), /Cannot verify leadership/)
  const linked = load({ get: async (url) => ok(url === '/departments/1' ? { ...normal(1), admin: null } : url.endsWith('/department-buildings') ? [normal(4)] : []) })
  await assert.rejects(linked.checkOrganizationDeletion('department', normal(1)), /related records/)
})
test('independent department can be deleted with existing DELETE contract', async () => {
  const calls = []
  const service = load({
    get: async (url) => ok(url === '/departments/1' ? { ...normal(1), admin: null } : []),
    delete: async (url) => { calls.push(url); return ok() },
  })
  await service.checkOrganizationDeletion('department', normal(1))
  await service.deleteOrganization('department', 1)
  assert.deepEqual(calls, ['/departments/1'])
})
test('manager creation requires valid distinct building IDs and sends selected IDs', async () => {
  const calls = []
  const service = load({ post: async (url, body) => { calls.push([url, asPlain(body)]); return ok(normal(1)) } })
  const base = { role: 'MANAGER', type: 'Manager', scope_type: 'UNIVERSITY', scope_id: 1 }
  await assert.rejects(service.createAccount(base), /Select at least one building/)
  await assert.rejects(service.createAccount({ ...base, building_ids: [1, 1] }), /Select at least one building/)
  await service.createAccount({ ...base, building_ids: [1, 2] })
  assert.deepEqual(calls, [['/auth/register', { ...base, building_ids: [1, 2] }]])
})
test('manager editing adds before removing, verifies final state and prevents zero assignments', async () => {
  let current = [1, 2]
  const calls = []
  const service = load({
    get: async (url) => ok((url === '/buildings' ? [1, 2, 3, 4] : current).map((id) => normal(id))),
    post: async (url, body) => { calls.push('add:' + body.building_id); current.push(body.building_id); return ok() },
    delete: async (url) => { const id = Number(url.split('/')[2]); calls.push('remove:' + id); current = current.filter((item) => item !== id); return ok() },
  })
  await assert.rejects(service.syncManagerBuildings(5, []), /Select at least one building/)
  await assert.rejects(service.syncManagerBuildings(5, [99]), /no longer available/)
  const result = await service.syncManagerBuildings(5, [2, 3, 4])
  assert.deepEqual(calls, ['add:3', 'add:4', 'remove:1'])
  assert.deepEqual(asPlain(result).map((item) => item.id), [2, 3, 4])
})
test('failed additions stop assignment removal', async () => {
  let deleted = false
  const service = load({
    get: async (url) => ok((url === '/buildings' ? [1, 2] : [1]).map((id) => normal(id))),
    post: async () => ({ data: { success: false, message: 'Failed' } }),
    delete: async () => { deleted = true; return ok() },
  })
  await assert.rejects(service.syncManagerBuildings(5, [2]), /Failed/)
  assert.equal(deleted, false)
})
