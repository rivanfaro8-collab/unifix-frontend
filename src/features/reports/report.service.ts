import api from '@/api/client'
import type { NamedRecord } from '@/features/admin/admin.service'
import type { ImagePickerAsset } from 'expo-image-picker'

interface ApiResponse<T> { success: boolean; message: string; data: T }
export const MAX_PHOTOS = 5
export const MAX_PHOTO_BYTES = 9 * 1024 * 1024
export type ReportAttachment = { id: number; file_name: string; file_type: string; file_url: string | null }
export type Report = {
  id: number; title: string; description: string | null; current_status: string; priority: string | null
  room: NamedRecord & { floor?: (NamedRecord & { building?: NamedRecord | null }) | null }
  category: NamedRecord; user: { id: number; name: string; type: string }
  attachments: ReportAttachment[]; created_at: string; updated_at: string
}
export type ReportInput = { room_id: number; category_id: number; title: string; description: string }
export type Photo = { uri: string; name: string; mime: string; file?: File; size?: number }

export function toPhoto(asset: ImagePickerAsset): Photo {
  const mimeHint = asset.mimeType?.toLowerCase()
  const filename = asset.fileName ?? asset.uri.split('/').pop()?.split('?')[0] ?? ''
  const mime = mimeHint === 'image/jpg' ? 'image/jpeg' : mimeHint || (/\.png$/i.test(filename) ? 'image/png' : /\.jpe?g$/i.test(filename) ? 'image/jpeg' : '')
  if (!['image/jpeg', 'image/png'].includes(mime)) throw new Error('Choose a JPG or PNG photo.')
  const size = asset.fileSize ?? asset.file?.size
  if (size !== undefined && size > MAX_PHOTO_BYTES) throw new Error('Each photo must be 9 MB or smaller.')
  const ext = mime === 'image/png' ? 'png' : 'jpg'
  return { uri: asset.uri, name: 'photo-' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext, mime, file: asset.file, size }
}

export function canEditReport(report: Report, userId: number | undefined): boolean {
  return userId === report.user.id && report.current_status === 'Submitted'
}

async function allPages<T extends { id: number }>(url: string, params: Record<string, string | number>, signal?: AbortSignal): Promise<T[]> {
  const all: T[] = []
  const seen = new Set<number>()
  for (let page = 1; page <= 100; page++) {
    const { data } = await api.get<ApiResponse<T[]>>(url, { params: { ...params, page, per_page: 100 }, signal })
    if (!data.success || !Array.isArray(data.data)) throw new Error(data.message || 'Unable to load reports.')
    for (const item of data.data) {
      if (seen.has(item.id)) throw new Error('The server returned overlapping pages. Refresh and try again.')
      seen.add(item.id); all.push(item)
    }
    if (data.data.length < 100) return all
  }
  throw new Error('Too many records. Server-side pagination is required.')
}

export const listMyReports = (signal?: AbortSignal) => allPages<Report>('/maintenance-requests', { mine: 1 }, signal)
export const listCategories = (signal?: AbortSignal) => allPages<NamedRecord>('/categories', {}, signal)

export function buildReportForm(input: ReportInput, photos: Photo[], removed: number[] = [], editing = false): FormData {
  if (!input.title.trim() || input.title.trim().length > 255 || input.room_id <= 0 || input.category_id <= 0) throw new Error('Complete all required fields.')
  if (photos.length > MAX_PHOTOS) throw new Error('You can attach up to five photos.')
  const form = new FormData()
  if (editing) form.append('_method', 'PUT')
  form.append('room_id', String(input.room_id))
  form.append('category_id', String(input.category_id))
  form.append('title', input.title.trim())
  form.append('description', input.description.trim())
  photos.forEach((photo) => {
    if (photo.size !== undefined && photo.size > MAX_PHOTO_BYTES) throw new Error('Each photo must be 9 MB or smaller.')
    if (!['image/jpeg', 'image/png'].includes(photo.mime)) throw new Error('Choose a JPG or PNG photo.')
    if (photo.file) form.append('files[]', photo.file, photo.name)
    else form.append('files[]', { uri: photo.uri, type: photo.mime, name: photo.name } as unknown as Blob)
  })
  removed.forEach((id) => form.append('remove_attachment_ids[]', String(id)))
  return form
}

export async function saveReport(input: ReportInput, photos: Photo[], removed: number[] = [], id?: number): Promise<Report> {
  // PHP parses multipart POST data, then Laravel routes the _method override as PUT.
  const { data } = await api.post<ApiResponse<Report>>(id ? '/maintenance-requests/' + id : '/maintenance-requests',
    buildReportForm(input, photos, removed, !!id), { headers: { 'Content-Type': 'multipart/form-data' }, timeout: 180000 })
  if (!data.success || !data.data?.id) throw new Error(data.message || 'Report could not be saved.')
  return data.data
}

export async function deleteReport(id: number) {
  const { data } = await api.delete<ApiResponse<unknown>>('/maintenance-requests/' + id)
  if (!data.success) throw new Error(data.message)
}

export function photoUrl(reportId: number, attachmentId: number) {
  return api.defaults.baseURL?.replace(/\/$/, '') + '/maintenance-requests/' + reportId + '/attachments/' + attachmentId
}
