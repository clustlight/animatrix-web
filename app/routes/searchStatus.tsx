import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { getApiBaseUrl } from '../lib/config'

const states = {
  ready: { label: '同期済み', tone: 'text-emerald-700 dark:text-emerald-400' },
  syncing: { label: '同期中', tone: 'text-blue-700 dark:text-blue-400' },
  building: { label: 'インデックスを準備中', tone: 'text-blue-700 dark:text-blue-400' },
  disabled: { label: '無効', tone: 'text-muted-foreground' },
  sync_error: { label: '同期エラー', tone: 'text-destructive' },
  unavailable: { label: '利用不可', tone: 'text-destructive' }
}

const issues: Record<string, string> = {
  opensearch_unavailable: 'OpenSearchのインデックス情報を取得できません。',
  opensearch_shards_unavailable: 'OpenSearchの一部のシャードを読み取れません。',
  queue_unavailable: 'データベースの同期待ち件数を取得できません。',
  worker_failure: '検索インデックスへの反映に失敗しました。自動で再試行します。'
}

type IndexStatus = {
  state: keyof typeof states
  index_name?: string
  issue?: string
  indexed_documents: number | null
  pending_documents: number | null
  last_synced_at: string | null
  last_sync_error_at: string | null
  checked_at: string
}

const dateFormat = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'medium' })
const countFormat = new Intl.NumberFormat('ja-JP')
const refreshInterval = 15_000

function statusTime(value: string | null) {
  return value ? <time dateTime={value}>{dateFormat.format(new Date(value))}</time> : '記録なし'
}

function documentCount(value: number | null) {
  return value === null ? '取得不可' : `${countFormat.format(value)} 件`
}

export default function SearchStatus() {
  const [status, setStatus] = useState<IndexStatus>()
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState(false)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    let timer: number | undefined
    let inFlight = false

    async function refresh() {
      window.clearTimeout(timer)
      if (document.hidden || inFlight) return
      inFlight = true
      setChecking(true)
      try {
        const baseUrl = await getApiBaseUrl()
        const res = await fetch(`${baseUrl}/v1/search/status`, {
          cache: 'no-store',
          signal: AbortSignal.any([request.signal, AbortSignal.timeout(8_000)])
        })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const data: IndexStatus = await res.json()
        if (!data || !Object.hasOwn(states, data.state)) throw new Error('Invalid index status')
        if (request.signal.aborted) return
        setStatus(data)
        setError(false)
      } catch {
        if (!request.signal.aborted) setError(true)
      } finally {
        inFlight = false
        if (!request.signal.aborted) {
          setChecking(false)
          if (!document.hidden) timer = window.setTimeout(refresh, refreshInterval)
        }
      }
    }

    void refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => {
      request.abort()
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [revision])

  const current = status && states[status.state]

  return (
    <main className='mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6'>
      <title>検索インデックスの状態 | animatrix</title>
      <Link to='/search' className='text-sm text-muted-foreground underline underline-offset-4'>
        検索に戻る
      </Link>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h1 className='text-2xl font-bold'>検索インデックスの状態</h1>
        <button
          type='button'
          onClick={() => setRevision(value => value + 1)}
          disabled={checking}
          className='rounded-md border border-border px-3 py-2 text-sm hover:bg-accent disabled:opacity-60'
        >
          {checking ? '確認中…' : '今すぐ更新'}
        </button>
      </div>
      {error && (
        <p className='text-sm text-destructive' role='alert'>
          状態を取得できませんでした。{status && '下には前回の確認結果を表示しています。'}
        </p>
      )}
      {current && status && (
        <section className='rounded-lg border border-border bg-card px-4 py-4 sm:px-6'>
          <p className={`text-lg font-semibold ${current.tone}`} role='status'>
            {status.issue === 'queue_unavailable' ? '同期状況を確認できません' : current.label}
          </p>
          {status.state === 'disabled' && (
            <p className='mt-2 text-sm text-muted-foreground'>
              従来のタイトル検索を使用しています。
            </p>
          )}
          {status.issue && (
            <p className='mt-2 text-sm text-muted-foreground'>{issues[status.issue]}</p>
          )}
          <dl className='mt-4 divide-y divide-border text-sm'>
            {status.state !== 'disabled' && (
              <>
                <Detail label='インデックス'>{status.index_name}</Detail>
                <Detail label='検索可能なドキュメント'>
                  {documentCount(status.indexed_documents)}
                </Detail>
                <Detail label='同期待ち'>{documentCount(status.pending_documents)}</Detail>
                <Detail label='最終同期'>{statusTime(status.last_synced_at)}</Detail>
                {status.last_sync_error_at && (
                  <Detail label='最後の同期エラー'>{statusTime(status.last_sync_error_at)}</Detail>
                )}
              </>
            )}
            <Detail label='確認時刻'>{statusTime(status.checked_at)}</Detail>
          </dl>
        </section>
      )}
    </main>
  )
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='grid gap-1 py-2 sm:grid-cols-2'>
      <dt className='text-muted-foreground'>{label}</dt>
      <dd className='break-all tabular-nums'>{children}</dd>
    </div>
  )
}
