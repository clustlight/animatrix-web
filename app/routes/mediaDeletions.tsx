import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { MediaAuthField } from '../components/media/MediaAuthField'
import { MediaAuthenticationError, useMediaAuth } from '../lib/mediaAuth'
import {
  getMediaDeletion,
  latestMediaDeletion,
  retryMediaDeletion,
  type MediaDeletion
} from '../lib/mediaDeletions'

export default function MediaDeletionsPage() {
  const [params] = useSearchParams()
  const [jobId, setJobId] = useState(params.get('job') ?? '')
  const auth = useMediaAuth()
  const activeSession = auth.session
  const [loading, setLoading] = useState(false)
  const [job, setJob] = useState<MediaDeletion>()
  const [error, setError] = useState('')
  const [retrying, setRetrying] = useState(false)

  useEffect(() => {
    setJobId(params.get('job') ?? latestMediaDeletion())
  }, [params])

  const runningJobId = job?.status === 'pending' ? job.id : undefined
  useEffect(() => {
    if (!runningJobId || !activeSession || loading || retrying) return
    const request = new AbortController()
    let timer = setTimeout(poll, 2500)
    async function poll() {
      if (!runningJobId || !activeSession) return
      try {
        const current = await getMediaDeletion(String(runningJobId), activeSession, request.signal)
        if (request.signal.aborted) return
        setJob(current)
        setError('')
        if (current.status === 'pending') timer = setTimeout(poll, 2500)
      } catch (cause) {
        if (!request.signal.aborted) setError(errorMessage(cause, '状態の取得に失敗しました'))
      }
    }
    return () => {
      request.abort()
      clearTimeout(timer)
    }
  }, [runningJobId, activeSession, loading, retrying])

  async function checkStatus() {
    if (!jobId.trim() || !auth.credential || loading) return
    setLoading(true)
    setJob(undefined)
    setError('')
    try {
      setJob(await getMediaDeletion(jobId.trim(), auth.credential))
    } catch (cause) {
      setError(errorMessage(cause, '状態の取得に失敗しました'))
    } finally {
      setLoading(false)
    }
  }

  async function retry() {
    if (!job || !activeSession || retrying) return
    setRetrying(true)
    setError('')
    try {
      setJob(await retryMediaDeletion(job.id, activeSession))
    } catch (cause) {
      setError(errorMessage(cause, '再試行に失敗しました'))
    } finally {
      setRetrying(false)
    }
  }

  return (
    <main className='mx-auto max-w-xl space-y-4 p-4 sm:p-6'>
      <title>実ファイルの削除状況</title>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h1 className='text-xl font-bold'>実ファイルの削除状況</h1>
        <Link to='/media/audit' className='text-sm text-muted-foreground underline'>
          ストレージ照合
        </Link>
      </div>
      <form
        className='space-y-3 rounded border border-border bg-card p-4'
        onSubmit={event => {
          event.preventDefault()
          void checkStatus()
        }}
      >
        <label className='block'>
          ジョブ ID
          <input
            className='mt-1 block w-full rounded border border-border bg-background px-2 py-1'
            value={jobId}
            onChange={event => setJobId(event.target.value)}
            inputMode='numeric'
            pattern='[0-9]+'
            required
          />
        </label>
        <MediaAuthField auth={auth} disabled={loading || retrying} />
        <button
          type='submit'
          className='rounded bg-secondary px-3 py-1.5 text-secondary-foreground'
          disabled={!jobId.trim() || !auth.credential || loading || retrying}
        >
          {loading ? '確認中…' : '状況を確認'}
        </button>
      </form>
      {error && (
        <p role='alert' className='text-red-500'>
          {error}
        </p>
      )}
      {activeSession && job && (
        <section className='space-y-2 rounded border border-border bg-card p-4'>
          <h2 className='font-semibold'>ジョブ {job.id}</h2>
          <p>{job.resource_id}</p>
          <p role='status'>
            {job.status === 'done' && '実ファイルの削除が完了しました'}
            {job.status === 'failed' && '実ファイルの削除に失敗しました'}
            {job.status === 'pending' &&
              (job.waiting_for_upload ? 'アップロードの完了を待っています' : '削除処理中')}
          </p>
          {job.status !== 'done' && (
            <p className='text-sm text-muted-foreground'>試行回数 {job.attempts}</p>
          )}
          {job.status === 'failed' && (
            <button
              type='button'
              className='rounded bg-secondary px-3 py-1.5 text-secondary-foreground'
              onClick={() => void retry()}
              disabled={retrying}
            >
              {retrying ? '再試行中…' : '再試行する'}
            </button>
          )}
        </section>
      )}
    </main>
  )
}

function errorMessage(cause: unknown, fallback: string) {
  if (cause instanceof MediaAuthenticationError) return ''
  return cause instanceof Error ? cause.message : fallback
}
