import { useEffect, useState } from 'react'
import { catalogPersonPath, requestCatalog } from '../../lib/catalog'
import type { CatalogPerson } from '../../lib/catalog'
import { changeProfile, profileLinkKeys, profileLinkLabels } from '../../lib/catalogProfile'
import type { CatalogProfileData, ProfileImage, ProfileMutation } from '../../lib/catalogProfile'
import { CatalogProfileEditor } from './CatalogProfileEditor'

function ProfilePicture({ image, alt }: { image: ProfileImage; alt: string }) {
  const [failed, setFailed] = useState(false)
  return (
    <figure className='w-full max-w-48 shrink-0 space-y-1'>
      {!failed && (
        <img
          src={image.url}
          alt={alt}
          referrerPolicy='no-referrer'
          onError={() => setFailed(true)}
          className='h-40 w-full rounded border border-border bg-card object-contain'
        />
      )}
      <figcaption className='break-words text-xs text-muted-foreground'>
        {image.author && <span>{image.author} · </span>}
        <a href={image.source_url} target='_blank' rel='noreferrer' className='underline'>
          画像の出典
        </a>
        {image.license && (
          <>
            {' · '}
            {image.license_url ? (
              <a href={image.license_url} target='_blank' rel='noreferrer' className='underline'>
                {image.license}
              </a>
            ) : (
              image.license
            )}
          </>
        )}
      </figcaption>
    </figure>
  )
}

export function CatalogProfile({ person }: { person: CatalogPerson }) {
  const path = catalogPersonPath(person.id, person.kind) + '/profile'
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

  if (!profile) {
    return unavailable ? (
      <p role='status' className='text-sm text-muted-foreground'>
        プロフィールを取得できませんでした
      </p>
    ) : null
  }

  const links = profileLinkKeys.filter(key => profile.links[key])
  return (
    <section className='space-y-3' aria-label='プロフィール'>
      {(profile.image || links.length > 0) && (
        <div className='flex flex-wrap items-start gap-4'>
          {profile.image && (
            <ProfilePicture
              key={profile.image.url}
              image={profile.image}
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
      <details className='rounded border border-border p-3 text-sm'>
        <summary className='cursor-pointer'>プロフィール・外部リンクを編集</summary>
        <CatalogProfileEditor
          person={person}
          profile={profile}
          path={path}
          mutate={mutate}
          busy={busy}
        />
        {(message || unavailable) && (
          <p role='status' className='mt-2 text-muted-foreground'>
            {message || '最新のプロフィールを確認できませんでした'}
          </p>
        )}
      </details>
    </section>
  )
}
