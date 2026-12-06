import { useEffect, useState } from 'react'
import { getApiBaseUrl } from '../../lib/config'
import { syoboiRetryTime } from '../../lib/syoboiSeasonSync'

type RefreshStatus = {
  job_id?: number
  discovering?: boolean
  status: 'idle' | 'running' | 'completed' | 'failed' | 'canceled'
  total: number
  processed: number
  updated_seasons: number
  next_run_at?: string
  next_start_at?: string
}

const pollInterval = 5000

async function requestRefresh(
  method: 'GET' | 'POST' | 'DELETE',
  { signal, jobID }: { signal?: AbortSignal; jobID?: number } = {}
) {
  const baseUrl = await getApiBaseUrl()
  const query = jobID ? `?${new URLSearchParams({ job_id: String(jobID) })}` : ''
  const response = await fetch(`${baseUrl}/v1/syoboi/refresh${query}`, { method, signal })
  const conflict = method === 'DELETE' && response.status === 409
  const cooldown = method === 'POST' && response.status === 429
  if (!response.ok && !conflict && !cooldown) throw new Error(`API error: ${response.status}`)
  return { status: (await response.json()) as RefreshStatus, conflict }
}

const nextStart = (refresh: RefreshStatus | null) => Date.parse(refresh?.next_start_at ?? '')

function refreshMessage(refresh: RefreshStatus | null) {
  if (!refresh) return null
  const nextRun = Date.parse(refresh?.next_run_at ?? '')
  const retryLabel =
    nextRun - Date.now() > pollInterval
      ? ` · ${refresh.status === 'failed' ? '取得可能' : '次回取得'} ${syoboiRetryTime.format(nextRun)}（日本時間）`
      : ''
  const startAt = nextStart(refresh)
  const cooldownLabel =
    startAt > Date.now() ? ` · 次回開始 ${syoboiRetryTime.format(startAt)}（日本時間）` : ''
  switch (refresh.status) {
    case 'running':
      if (refresh.discovering) return `更新対象を確認中…${retryLabel}`
      return `取得済み ${refresh.processed} / ${refresh.total} 件（TID）${retryLabel}`
    case 'completed':
      return refresh.updated_seasons === 0
        ? `補完できる項目はありませんでした${cooldownLabel}`
        : `${refresh.updated_seasons} シーズンを補完しました${cooldownLabel}`
    case 'failed':
      return `取得を中断しました（${refresh.processed} / ${refresh.total} 件）${retryLabel}${cooldownLabel}`
    case 'canceled':
      return `キャンセルしました（取得済み ${refresh.processed} / ${refresh.total} 件）${cooldownLabel}`
    default:
      return null
  }
}

export function SyoboiTitleRefresh() {
  const [refresh, setRefresh] = useState<RefreshStatus | null>(null)
  const [action, setAction] = useState<'start' | 'cancel' | null>(null)
  const [actionError, setActionError] = useState('')
  const [statusError, setStatusError] = useState(false)

  useEffect(() => {
    if (action) return
    const controller = new AbortController()
    let timer: number | undefined
    async function poll() {
      try {
        const { status: current } = await requestRefresh('GET', { signal: controller.signal })
        if (controller.signal.aborted) return
        setRefresh(current)
        setStatusError(false)
        const now = Date.now()
        const startWait = nextStart(current) - now
        if (current.status === 'running') {
          const remaining = Date.parse(current.next_run_at ?? '') - now
          timer = window.setTimeout(poll, Math.max(pollInterval, Math.min(remaining || 0, 60_000)))
        } else if (startWait > 0) {
          timer = window.setTimeout(poll, Math.max(1000, Math.min(startWait, 60_000)))
        }
      } catch {
        if (controller.signal.aborted) return
        setStatusError(true)
        timer = window.setTimeout(poll, 15000)
      }
    }
    void poll()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [action])

  async function change(nextAction: 'start' | 'cancel') {
    if (action) return
    const canceling = nextAction === 'cancel'
    const jobID = canceling ? refresh?.job_id : undefined
    if (canceling && !jobID) return
    setAction(nextAction)
    setActionError('')
    try {
      const result = await requestRefresh(canceling ? 'DELETE' : 'POST', { jobID })
      setRefresh(result.status)
      if (result.conflict) setActionError('更新ジョブが切り替わりました')
    } catch {
      setActionError(canceling ? 'キャンセルできませんでした' : '取得を開始できませんでした')
    } finally {
      setAction(null)
    }
  }

  const canCancel = refresh?.job_id && (refresh.status === 'running' || refresh.status === 'failed')
  const buttonClass =
    'rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50'

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <button
        type='button'
        className={buttonClass}
        onClick={() => void change('start')}
        disabled={
          action !== null || refresh?.status === 'running' || nextStart(refresh) > Date.now()
        }
      >
        {refresh?.status === 'failed' ? 'しょぼかる一括更新を再開' : 'しょぼかる一括更新'}
      </button>
      {canCancel && (
        <button
          type='button'
          className={buttonClass}
          onClick={() => void change('cancel')}
          disabled={action !== null}
        >
          キャンセル
        </button>
      )}
      <span role='status' className='text-sm text-muted-foreground'>
        {action === 'start'
          ? '開始しています'
          : action === 'cancel'
            ? 'キャンセルしています'
            : actionError ||
              (statusError ? '取得状況を確認できませんでした' : refreshMessage(refresh))}
      </span>
    </div>
  )
}
