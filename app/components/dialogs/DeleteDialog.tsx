import { useId, useState } from 'react'
import { Link } from 'react-router'
import { useMediaAuth, type MediaCredential } from '../../lib/mediaAuth'
import { MediaAuthField } from '../media/MediaAuthField'

type DeleteDialogProps = {
  open: boolean
  subject?: string
  mediaLabel?: string
  onDelete: (token?: MediaCredential) => void
  onCancel: () => void
  loading: boolean
}

export function DeleteDialog({ open, ...props }: DeleteDialogProps) {
  if (!open) return null
  return <DeleteConfirmation {...props} />
}

function DeleteConfirmation({
  subject = 'シリーズ',
  mediaLabel = '画像',
  onDelete,
  onCancel,
  loading
}: Omit<DeleteDialogProps, 'open'>) {
  const headingId = useId()
  const [includeMedia, setIncludeMedia] = useState(false)
  const auth = useMediaAuth()

  return (
    <div className='fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4'>
      <form
        role='dialog'
        aria-modal='true'
        aria-labelledby={headingId}
        className='flex w-full max-w-md flex-col gap-4 rounded border border-border bg-card p-5 text-card-foreground shadow-lg sm:p-6'
        onSubmit={event => {
          event.preventDefault()
          if (!loading && (!includeMedia || auth.credential)) {
            onDelete(includeMedia ? auth.credential : undefined)
          }
        }}
      >
        <h2 id={headingId} className='text-lg font-bold'>
          {subject}を削除しますか？
        </h2>
        <div className='space-y-2 text-sm'>
          <label className='flex items-center gap-2'>
            <input
              type='checkbox'
              checked={includeMedia}
              onChange={event => setIncludeMedia(event.target.checked)}
              disabled={loading}
            />
            {mediaLabel}の実ファイルも削除する
          </label>
          {includeMedia ? (
            <>
              <p className='text-muted-foreground'>実ファイルを削除すると元に戻せません。</p>
              <MediaAuthField auth={auth} disabled={loading} />
            </>
          ) : (
            <p className='text-muted-foreground'>
              カタログから外します。実ファイルは保持されます。
            </p>
          )}
          <Link to='/media/deletions' className='text-muted-foreground underline'>
            実ファイルの削除状況を確認
          </Link>
        </div>
        <div className='flex gap-3'>
          <button
            type='submit'
            className='cursor-pointer rounded bg-red-700 px-4 py-2 text-white disabled:opacity-60'
            disabled={loading || (includeMedia && !auth.credential)}
          >
            {loading ? '削除中…' : includeMedia ? '実ファイルも削除する' : 'カタログから削除する'}
          </button>
          <button
            type='button'
            className='cursor-pointer rounded bg-secondary px-4 py-2 text-secondary-foreground hover:bg-secondary/80'
            onClick={onCancel}
            disabled={loading}
          >
            キャンセル
          </button>
        </div>
      </form>
    </div>
  )
}
