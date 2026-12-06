import { clearMediaAuth, type useMediaAuth } from '../../lib/mediaAuth'

export function MediaAuthField({
  auth,
  disabled,
  className = ''
}: {
  auth: ReturnType<typeof useMediaAuth>
  disabled?: boolean
  className?: string
}) {
  if (auth.session) {
    return (
      <div className={'flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ' + className}>
        <span>メディア認証済み</span>
        <button
          type='button'
          className='text-muted-foreground underline disabled:opacity-50'
          disabled={disabled}
          onClick={clearMediaAuth}
        >
          認証を解除
        </button>
      </div>
    )
  }

  return (
    <div className={className}>
      {auth.notice && (
        <p role='alert' className='mb-2 text-sm text-red-500'>
          {auth.notice}
        </p>
      )}
      <label className='block text-sm'>
        メディア削除トークン
        <input
          className='mt-1 block w-full rounded border border-border bg-background px-3 py-2'
          type='password'
          value={auth.input}
          onChange={event => auth.setInput(event.target.value)}
          autoComplete='off'
          required
          disabled={disabled}
        />
      </label>
    </div>
  )
}
