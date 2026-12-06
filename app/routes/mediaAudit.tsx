import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { MediaAuthField } from '../components/media/MediaAuthField'
import { MediaAuthenticationError, useMediaAuth, type MediaCredential } from '../lib/mediaAuth'
import {
  getAudit,
  getAuditFindings,
  getLatestAudit,
  startAudit,
  type AuditCounts,
  type AuditFilter,
  type AuditJob,
  type Finding,
  type FindingPage
} from '../lib/mediaAudits'

const statuses: Record<AuditJob['status'], string> = {
  pending: 'ワーカーの開始待ち',
  running: '照合中',
  done: '照合完了',
  failed: '照合に失敗しました'
}

const kinds: Record<Finding['kind'], string> = {
  series: 'シリーズ',
  season: 'シーズン',
  episode: 'エピソード'
}

const assetNames: Record<Finding['media'], string> = {
  video: '動画',
  thumbnail: 'サムネイル',
  portrait: '縦長画像'
}

const activities: Record<NonNullable<Finding['activity']>, string> = {
  upload_reserved: 'アップロード予約中',
  deletion_pending: '削除待ち',
  deletion_failed: '削除失敗',
  changed_during_scan: '照合中に変更'
}

const metrics: { key: keyof AuditCounts; filter: AuditFilter; label: string }[] = [
  { key: 'missing_videos', filter: 'missing_video', label: '動画の欠損' },
  { key: 'missing_images', filter: 'missing_image', label: '画像の欠損' },
  { key: 'unregistered_objects', filter: 'unregistered', label: '登録なし' },
  { key: 'changing_objects', filter: 'changing', label: '変更・処理中' },
  { key: 'deletion_failed_objects', filter: 'deletion_failed', label: '削除失敗' }
]

const number = new Intl.NumberFormat('ja-JP')
const date = new Intl.DateTimeFormat('ja-JP', {
  dateStyle: 'medium',
  timeStyle: 'medium',
  timeZone: 'Asia/Tokyo'
})

const actionStyle = 'rounded border border-border px-3 py-2 text-sm disabled:opacity-50'

export default function MediaAuditPage() {
  const auth = useMediaAuth()
  const activeSession = auth.session
  const [job, setJob] = useState<AuditJob | null | undefined>()
  const [action, setAction] = useState<'latest' | 'start'>()
  const [error, setError] = useState('')
  const jobId = job?.id
  const isRunning = !!activeSession && (job?.status === 'pending' || job?.status === 'running')

  async function requestAudit(next: 'latest' | 'start') {
    if (action || !auth.credential) return
    setAction(next)
    setError('')
    try {
      setJob(
        await (next === 'start' ? startAudit(auth.credential) : getLatestAudit(auth.credential))
      )
    } catch (cause) {
      setError(errorMessage(cause, '照合情報を取得できませんでした'))
    } finally {
      setAction(undefined)
    }
  }

  useEffect(() => {
    if (!jobId || !isRunning || !activeSession || action) return
    const request = new AbortController()
    let timer = setTimeout(poll, 2000)
    async function poll() {
      if (!jobId || !activeSession) return
      try {
        const current = await getAudit(jobId, activeSession, request.signal)
        if (request.signal.aborted) return
        setJob(current)
        setError('')
        if (current.status === 'pending' || current.status === 'running') {
          timer = setTimeout(poll, 2000)
        }
      } catch (cause) {
        if (!request.signal.aborted) {
          setError(errorMessage(cause, '進捗を取得できませんでした'))
        }
      }
    }
    return () => {
      request.abort()
      clearTimeout(timer)
    }
  }, [jobId, isRunning, activeSession, action])

  return (
    <main className='mx-auto w-full max-w-6xl space-y-5 p-4 sm:p-6'>
      <title>ストレージ照合</title>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h1 className='text-xl font-bold'>ストレージ照合</h1>
        <Link to='/media/deletions' className='text-sm text-muted-foreground underline'>
          削除状況
        </Link>
      </div>

      <form
        className='flex flex-wrap items-end gap-3 rounded border border-border bg-card p-4'
        onSubmit={event => {
          event.preventDefault()
          void requestAudit('latest')
        }}
      >
        <MediaAuthField
          auth={auth}
          disabled={!!action}
          className='min-w-0 basis-64 grow sm:grow-0'
        />
        <button type='submit' className={actionStyle} disabled={!!action || !auth.credential}>
          {action === 'latest' ? '取得中…' : '最新結果を表示'}
        </button>
        <button
          type='button'
          className={actionStyle + ' bg-primary text-primary-foreground'}
          disabled={!!action || !auth.credential || isRunning}
          onClick={() => void requestAudit('start')}
        >
          {action === 'start' ? '受付中…' : '照合を開始'}
        </button>
      </form>
      {error && (
        <p role='alert' className='text-sm text-red-500'>
          {error}
        </p>
      )}
      {activeSession && job === null && !error && <p role='status'>照合結果はまだありません。</p>}
      {activeSession && job && (
        <section className='rounded border border-border bg-card px-4 py-3'>
          <p role='status' className='font-medium'>
            {statuses[job.status]}
          </p>
          <p className='mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground'>
            <span>ジョブ {number.format(job.id)}</span>
            <span>
              {job.finished_at
                ? '終了 ' + date.format(new Date(job.finished_at))
                : '受付 ' + date.format(new Date(job.requested_at))}
            </span>
            {job.bucket && <span className='break-all'>バケット {job.bucket}</span>}
          </p>
          {job.status === 'failed' && (
            <p className='mt-1 text-sm text-muted-foreground'>
              ワーカーのログで失敗の理由を確認できます。
            </p>
          )}
        </section>
      )}
      {activeSession && job?.status === 'done' && job.summary && (
        <AuditResults key={job.id} jobId={job.id} summary={job.summary} token={activeSession} />
      )}
    </main>
  )
}

function AuditResults({
  jobId,
  summary,
  token
}: {
  jobId: number
  summary: AuditCounts
  token: MediaCredential
}) {
  const [filter, setFilter] = useState<AuditFilter>('')
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<FindingPage>()
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const request = new AbortController()
    setError('')
    setResult(undefined)
    getAuditFindings(jobId, token, filter, search, page, request.signal).then(
      data => {
        if (!request.signal.aborted) setResult(data)
      },
      cause => {
        if (!request.signal.aborted) setError(errorMessage(cause, '差分を取得できませんでした'))
      }
    )
    return () => request.abort()
  }, [jobId, token, filter, search, page, refresh])

  return (
    <section aria-label='照合結果' className='space-y-4'>
      <p className='text-sm text-muted-foreground'>
        登録キー {number.format(summary.registered_keys)} 件　 走査ファイル{' '}
        {number.format(summary.scanned_objects)} 件　 対象外{' '}
        {number.format(summary.unmanaged_objects)} 件
      </p>
      <div className='grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5'>
        {metrics.map(metric => (
          <button
            key={metric.key}
            type='button'
            aria-pressed={filter === metric.filter}
            className={
              'rounded border px-3 py-2 text-left text-sm ' +
              (filter === metric.filter ? 'border-primary bg-secondary' : 'border-border bg-card')
            }
            onClick={() => {
              setFilter(filter === metric.filter ? '' : metric.filter)
              setPage(1)
            }}
          >
            <span className='block'>{metric.label}</span>
            <strong className='text-lg tabular-nums'>{number.format(summary[metric.key])}</strong>
          </button>
        ))}
      </div>

      <form
        className='flex flex-wrap items-end gap-2'
        onSubmit={event => {
          event.preventDefault()
          setSearch(draftSearch.trim())
          setPage(1)
        }}
      >
        <label className='min-w-0 basis-64 grow text-sm sm:grow-0'>
          登録 ID・保存キー
          <input
            className='mt-1 block w-full rounded border border-border bg-background px-3 py-2'
            type='search'
            value={draftSearch}
            maxLength={255}
            onChange={event => setDraftSearch(event.target.value)}
          />
        </label>
        <button type='submit' className={actionStyle}>
          検索
        </button>
        {(filter || search) && (
          <button
            type='button'
            className={actionStyle}
            onClick={() => {
              setFilter('')
              setDraftSearch('')
              setSearch('')
              setPage(1)
            }}
          >
            絞り込みを解除
          </button>
        )}
      </form>

      {error ? (
        <div className='flex flex-wrap items-center gap-3'>
          <p role='alert' className='text-sm text-red-500'>
            {error}
          </p>
          <button
            type='button'
            className={actionStyle}
            onClick={() => setRefresh(value => value + 1)}
          >
            再取得
          </button>
        </div>
      ) : result ? (
        <>
          {result.findings.length === 0 ? (
            <p role='status'>該当する差分はありません。</p>
          ) : (
            <div className='overflow-x-auto rounded border border-border'>
              <table role='table' className='block w-full text-left text-sm sm:table'>
                <thead className='sr-only bg-secondary sm:not-sr-only sm:table-header-group'>
                  <tr>
                    <th scope='col' className='px-3 py-2'>
                      差分
                    </th>
                    <th scope='col' className='px-3 py-2'>
                      種別・登録 ID
                    </th>
                    <th scope='col' className='px-3 py-2'>
                      保存キー
                    </th>
                  </tr>
                </thead>
                <tbody role='rowgroup' className='block sm:table-row-group'>
                  {result.findings.map(item => (
                    <tr
                      key={item.key}
                      role='row'
                      className='block border-t border-border align-top first:border-t-0 sm:table-row sm:first:border-t'
                    >
                      <td role='cell' className='block px-3 pt-2 sm:table-cell sm:py-2'>
                        {item.difference === 'missing' ? 'ファイルなし' : '登録なし'}
                        {item.activity && (
                          <div className='text-xs text-muted-foreground'>
                            {activities[item.activity]}
                          </div>
                        )}
                      </td>
                      <td role='cell' className='block px-3 pt-2 sm:table-cell sm:py-2'>
                        {kinds[item.kind]}・{assetNames[item.media]}
                        <div className='break-all text-xs text-muted-foreground'>
                          {item.resource_id}
                        </div>
                      </td>
                      <td
                        role='cell'
                        className='block break-all px-3 py-2 font-mono text-xs sm:table-cell'
                      >
                        <span className='mb-0.5 block font-sans text-muted-foreground sm:hidden'>
                          保存キー
                        </span>
                        {item.key}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {(result.page > 1 || result.has_more) && (
            <nav aria-label='差分のページ' className='flex items-center gap-3 text-sm'>
              <button
                type='button'
                className={actionStyle}
                disabled={result.page <= 1}
                onClick={() => setPage(page - 1)}
              >
                前へ
              </button>
              <span>{number.format(result.page)} ページ</span>
              <button
                type='button'
                className={actionStyle}
                disabled={!result.has_more}
                onClick={() => setPage(page + 1)}
              >
                次へ
              </button>
            </nav>
          )}
        </>
      ) : (
        <p role='status'>差分を取得中…</p>
      )}
    </section>
  )
}

function errorMessage(cause: unknown, fallback: string) {
  if (cause instanceof MediaAuthenticationError) return ''
  return cause instanceof Error ? cause.message : fallback
}
