import { useEffect, useState } from 'react'
import { getApiBaseUrl } from '../../lib/config'

type RefreshStatus = {
  status: 'idle' | 'running' | 'completed' | 'failed'
  total: number
  processed: number
  updated_seasons: number
}

async function requestRefresh(
  method: 'GET' | 'POST',
  signal?: AbortSignal
): Promise<RefreshStatus> {
  const baseUrl = await getApiBaseUrl()
  const response = await fetch(`${baseUrl}/v1/syoboi/refresh`, { method, signal })
  if (!response.ok) throw new Error(`API error: ${response.status}`)
  return response.json()
}

function refreshMessage(refresh: RefreshStatus | null) {
  switch (refresh?.status) {
    case 'running':
      return `取得済み ${refresh.processed} / ${refresh.total} 件（TID）`
    case 'completed':
      return refresh.updated_seasons === 0
        ? '補完できる項目はありませんでした'
        : `${refresh.updated_seasons} シーズンを補完しました`
    case 'failed':
      return `取得を中断しました（${refresh.processed} / ${refresh.total} 件）`
    default:
      return null
  }
}

export function SyoboiTitleRefresh() {
  const [refresh, setRefresh] = useState<RefreshStatus | null>(null)
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState(false)
  const [statusError, setStatusError] = useState(false)
  const [pollRevision, setPollRevision] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    async function poll() {
      try {
        const current = await requestRefresh('GET', controller.signal)
        if (controller.signal.aborted) return
        setRefresh(current)
        setStatusError(false)
        if (current.status !== 'running') return
        timer = window.setTimeout(poll, 5000)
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
  }, [pollRevision])

  async function start() {
    setStarting(true)
    setStartError(false)
    try {
      setRefresh(await requestRefresh('POST'))
    } catch {
      setStartError(true)
    } finally {
      setStarting(false)
      setPollRevision(revision => revision + 1)
    }
  }

  return (
    <div className='flex flex-wrap items-center gap-2'>
      <button
        type='button'
        className='rounded-md border border-border px-3 py-2 text-sm font-medium hover:bg-accent disabled:opacity-50'
        onClick={start}
        disabled={starting || refresh?.status === 'running'}
      >
        {refresh?.status === 'failed'
          ? '読み・英語タイトルの補完を再開'
          : '読み・英語タイトルを補完'}
      </button>
      <span role='status' className='text-sm text-muted-foreground'>
        {starting
          ? '開始しています'
          : startError && refresh?.status !== 'running'
            ? '取得を開始できませんでした'
            : statusError
              ? '取得状況を確認できませんでした'
              : refreshMessage(refresh)}
      </span>
    </div>
  )
}
