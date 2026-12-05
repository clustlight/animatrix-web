import { useEffect, useRef, useState, type ReactNode } from 'react'
import { MdClose, MdEdit } from 'react-icons/md'
import { catalogPersonPath, requestCatalog } from '../../lib/catalog'
import type { CatalogPerson } from '../../lib/catalog'
import { changeProfile, profileLinkKeys, profileLinkLabels } from '../../lib/catalogProfile'
import type { CatalogProfileData, ProfileMutation } from '../../lib/catalogProfile'
import { CatalogProfileEditor } from './CatalogProfileEditor'

function ProfilePicture({ url, alt }: { url: string; alt: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return (
    <img
      src={url}
      alt={alt}
      referrerPolicy='no-referrer'
      onError={() => setFailed(true)}
      className='h-40 w-full max-w-48 shrink-0 rounded border border-border bg-card object-contain'
    />
  )
}

export function CatalogProfile({
  person,
  namesEditor
}: {
  person: CatalogPerson
  namesEditor: ReactNode
}) {
  const path = catalogPersonPath(person.id, person.kind) + '/profile'
  const editDialog = useRef<HTMLDialogElement>(null)
  const [editSection, setEditSection] = useState<'names' | 'profile'>('names')
  const [profile, setProfile] = useState<CatalogProfileData>()
  const [busy, setBusy] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (busy) return
    const controller = new AbortController()
    let timer: number | undefined
    async function load() {
      try {
        const next = await requestCatalog<CatalogProfileData>(path, { signal: controller.signal })
        if (!controller.signal.aborted) {
          setProfile(next)
          setUnavailable(false)
        }
      } catch {
        if (controller.signal.aborted) return
        setUnavailable(true)
        if (profile) timer = window.setTimeout(load, 15000)
      }
    }

    if (!profile) {
      void load()
    } else if (profile.refresh_at) {
      const delay = Date.parse(profile.refresh_at) - Date.now()
      if (delay <= 5 * 60 * 1000) {
        timer = window.setTimeout(load, Math.max(3000, delay))
      }
    }
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [busy, path, profile])

  const mutate: ProfileMutation = async (suffix, method, body, success) => {
    setBusy(true)
    setMessage('')
    try {
      setProfile(await changeProfile(path + suffix, method, body))
      setMessage(success)
      return true
    } catch {
      setMessage('更新できませんでした。入力内容や取得状況を確認してください。')
      return false
    } finally {
      setBusy(false)
    }
  }

  const links = profileLinkKeys.filter(key => profile?.links[key])
  return (
    <section className='space-y-3' aria-labelledby='catalog-profile-title'>
      <div className='flex items-start justify-between gap-3'>
        <h1 id='catalog-profile-title' className='min-w-0 wrap-anywhere text-2xl font-bold'>
          {person.name}
          {person.disambiguation && `（${person.disambiguation}）`}
        </h1>
        <button
          type='button'
          aria-haspopup='dialog'
          aria-controls='catalog-profile-dialog'
          className='inline-flex shrink-0 items-center gap-1 rounded-md border border-border px-2.5 py-1.5 text-sm hover:bg-accent'
          onClick={() => editDialog.current?.showModal()}
        >
          <MdEdit size={16} aria-hidden='true' />
          編集
        </button>
      </div>
      {profile && (profile.image_url || links.length > 0) && (
        <div className='flex flex-wrap items-start gap-4'>
          {profile.image_url && (
            <ProfilePicture
              key={profile.image_url}
              url={profile.image_url}
              alt={person.kind === 'studio' ? `${person.name}のロゴ` : person.name}
            />
          )}
          {links.length > 0 && (
            <ul className='flex flex-wrap gap-2' aria-label='外部リンク'>
              {links.map(key => (
                <li key={key}>
                  <a
                    href={profile.links[key]}
                    target='_blank'
                    rel='noreferrer'
                    className='inline-block rounded border border-border px-2 py-1 text-sm hover:bg-accent'
                  >
                    {profileLinkLabels[key]}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      <dialog
        id='catalog-profile-dialog'
        ref={editDialog}
        aria-labelledby='catalog-profile-edit-title'
        className='m-auto max-h-[90dvh] w-[calc(100%_-_2rem)] max-w-xl overflow-y-auto overscroll-contain rounded-lg border border-border bg-card p-0 text-sm text-card-foreground shadow-xl backdrop:bg-black/60'
      >
        <header className='sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-border bg-card px-4 py-3 sm:px-5'>
          <h2 id='catalog-profile-edit-title' className='text-base font-semibold'>
            プロフィールを編集
          </h2>
          <button
            type='button'
            aria-label='閉じる'
            className='rounded-md p-1.5 hover:bg-accent'
            onClick={() => editDialog.current?.close()}
          >
            <MdClose size={20} aria-hidden='true' />
          </button>
        </header>
        <div className='space-y-4 p-4 sm:p-5'>
          <div className='flex flex-wrap items-center gap-2' role='group' aria-label='編集項目'>
            {(
              [
                ['names', '読み・別名'],
                ['profile', '画像・外部リンク']
              ] as const
            ).map(([section, label]) => (
              <button
                key={section}
                type='button'
                aria-pressed={section === editSection}
                aria-controls={`catalog-edit-${section}`}
                className='rounded-md border border-border px-3 py-1.5 hover:bg-accent aria-pressed:border-primary aria-pressed:bg-accent aria-pressed:font-semibold'
                onClick={() => setEditSection(section)}
              >
                {label}
              </button>
            ))}
          </div>
          <div id='catalog-edit-names' hidden={editSection !== 'names'}>
            {namesEditor}
          </div>
          <div id='catalog-edit-profile' hidden={editSection !== 'profile'}>
            {profile && (
              <CatalogProfileEditor
                person={person}
                profile={profile}
                path={path}
                mutate={mutate}
                busy={busy}
              />
            )}
            {(message || unavailable || !profile) && (
              <p role='status' className='mt-2 text-muted-foreground'>
                {message || (unavailable ? 'プロフィールを取得できませんでした' : '読み込み中…')}
              </p>
            )}
          </div>
        </div>
      </dialog>
    </section>
  )
}
