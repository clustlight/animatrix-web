import { fetchMedia, type MediaCredential } from './mediaAuth'

export type AuditCounts = {
  registered_keys: number
  scanned_objects: number
  missing_videos: number
  missing_images: number
  unregistered_objects: number
  changing_objects: number
  deletion_failed_objects: number
  unmanaged_objects: number
}

export type AuditJob = {
  id: number
  status: 'pending' | 'running' | 'done' | 'failed'
  requested_at: string
  started_at: string | null
  finished_at: string | null
  bucket: string | null
  summary: AuditCounts | null
}

export type Finding = {
  difference: 'missing' | 'unregistered'
  activity?: 'upload_reserved' | 'deletion_pending' | 'deletion_failed' | 'changed_during_scan'
  kind: 'series' | 'season' | 'episode'
  resource_id: string
  media: 'video' | 'thumbnail' | 'portrait'
  key: string
}

export type AuditFilter =
  '' | 'missing_video' | 'missing_image' | 'unregistered' | 'changing' | 'deletion_failed'

export type FindingPage = {
  findings: Finding[]
  page: number
  page_size: number
  has_more: boolean
}

async function auditRequest<T>(
  path: string,
  token: MediaCredential,
  options?: RequestInit
): Promise<T> {
  const response = await fetchMedia('/v1/media/audits' + path, token, options)
  if (response.status === 404) throw new Error('照合 API または指定した結果が見つかりません')
  if (!response.ok) throw new Error('ストレージ照合 API エラー (' + response.status + ')')
  return response.json()
}

export function getLatestAudit(token: MediaCredential) {
  return auditRequest<AuditJob | null>('/latest', token)
}

export function startAudit(token: MediaCredential) {
  return auditRequest<AuditJob>('', token, { method: 'POST' })
}

export function getAudit(id: number, token: MediaCredential, signal: AbortSignal) {
  return auditRequest<AuditJob>('/' + id, token, { signal })
}

export function getAuditFindings(
  id: number,
  token: MediaCredential,
  filter: AuditFilter,
  search: string,
  page: number,
  signal: AbortSignal
) {
  const params = new URLSearchParams({ filter, q: search, page: String(page) })
  return auditRequest<FindingPage>('/' + id + '/findings?' + params, token, { signal })
}
