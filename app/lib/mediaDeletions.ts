import { fetchMedia, type MediaCredential } from './mediaAuth'

export type MediaKind = 'episode' | 'series'

export type MediaDeletion = {
  id: number
  kind: MediaKind
  resource_id: string
  status: 'pending' | 'failed' | 'done'
  attempts: number
  waiting_for_upload: boolean
}

const jobStorageKey = 'animatrix.latestMediaDeletion'

export function latestMediaDeletion() {
  try {
    return sessionStorage.getItem(jobStorageKey) ?? ''
  } catch {
    return ''
  }
}

async function mediaRequest(
  path: string,
  token: MediaCredential,
  options?: RequestInit
): Promise<MediaDeletion> {
  const response = await fetchMedia('/v1/media/deletions' + path, token, {
    ...options,
    headers: options?.body ? { 'Content-Type': 'application/json' } : undefined
  })
  if (response.status === 404) throw new Error('対象が見つからないか、実ファイル削除が無効です')
  if (response.status === 409) throw new Error('子要素があるため削除できません')
  if (!response.ok) throw new Error('実ファイル削除 API エラー (' + response.status + ')')
  return response.json()
}

export async function queueMediaDeletion(
  kind: MediaKind,
  resourceId: string,
  token: MediaCredential
) {
  const job = await mediaRequest('', token, {
    method: 'POST',
    body: JSON.stringify({ kind, resource_id: resourceId })
  })
  try {
    sessionStorage.setItem(jobStorageKey, String(job.id))
  } catch {
    // The job can still be looked up by its ID.
  }
  return job
}

export function getMediaDeletion(jobId: string, token: MediaCredential, signal?: AbortSignal) {
  return mediaRequest('/' + encodeURIComponent(jobId), token, { signal })
}

export function retryMediaDeletion(jobId: number, token: MediaCredential) {
  return mediaRequest('/' + jobId + '/retry', token, { method: 'POST' })
}
