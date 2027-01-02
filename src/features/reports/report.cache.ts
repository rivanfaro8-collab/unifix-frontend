import { queryOptions, type QueryClient } from '@tanstack/react-query'
import { adminQueries } from '@/features/admin/admin.cache'
import { listCategories, listMyReports, type Report } from './report.service'

export const reportQueries = {
  mine: queryOptions({ queryKey: ['reports', 'mine'] as const, queryFn: ({ signal }) => listMyReports(signal) }),
  categories: queryOptions({ queryKey: ['reports', 'categories'] as const, queryFn: ({ signal }) => listCategories(signal) }),
}
export const reportLocationQueries = [adminQueries.buildings, adminQueries.floors, adminQueries.rooms] as const

export function preloadReports(client: QueryClient) {
  return Promise.allSettled([client.fetchQuery(reportQueries.mine), client.fetchQuery(reportQueries.categories),
    client.fetchQuery(adminQueries.buildings), client.fetchQuery(adminQueries.floors), client.fetchQuery(adminQueries.rooms)])
}

export async function refreshReports(client: QueryClient, locations = false) {
  await client.refetchQueries({ queryKey: ['reports'], type: 'all' }, { cancelRefetch: false })
  if (locations) await Promise.allSettled(reportLocationQueries.map(q => client.refetchQueries({ queryKey: q.queryKey, exact: true }, { cancelRefetch: false })))
}

export async function cacheReport(client: QueryClient, report: Report) {
  await client.cancelQueries({ queryKey: reportQueries.mine.queryKey, exact: true })
  client.setQueryData<Report[]>(reportQueries.mine.queryKey, records =>
    records ? records.some(r => r.id === report.id) ? records.map(r => r.id === report.id ? report : r) : [report, ...records] : undefined)
}

export async function removeCachedReport(client: QueryClient, id: number) {
  await client.cancelQueries({ queryKey: reportQueries.mine.queryKey, exact: true })
  client.setQueryData<Report[]>(reportQueries.mine.queryKey, records => records?.filter(r => r.id !== id))
}
