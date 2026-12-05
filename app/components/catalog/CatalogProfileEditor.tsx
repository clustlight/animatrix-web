import { useId, useState } from 'react'
import { requestCatalog } from '../../lib/catalog'
import type { CatalogPerson } from '../../lib/catalog'
import { profileLinkKeys, profileLinkLabels } from '../../lib/catalogProfile'
import type {
  CatalogProfileData,
  ProfileLink,
  ProfileMutation,
  WikidataCandidates
} from '../../lib/catalogProfile'

const input = 'w-full rounded border border-border bg-background px-2 py-1.5'
const button = 'rounded border border-border px-3 py-1.5 hover:bg-accent disabled:opacity-50'
const primary = 'rounded bg-primary px-3 py-1.5 text-primary-foreground disabled:opacity-50'

type EditorProps = {
  profile: CatalogProfileData
  mutate: ProfileMutation
  busy: boolean
}

export function CatalogProfileEditor({
  person,
  profile,
  path,
  mutate,
  busy
}: EditorProps & { person: CatalogPerson; path: string }) {
  return (
    <div className='mt-3 space-y-5'>
      <WikidataEditor person={person} profile={profile} path={path} mutate={mutate} busy={busy} />
      <ProfileLinksEditor profile={profile} mutate={mutate} busy={busy} />
      {typeof profile.image_url === 'string' && (
        <ProfileImageEditor profile={profile} mutate={mutate} busy={busy} />
      )}
    </div>
  )
}

function WikidataEditor({
  person,
  profile,
  path,
  mutate,
  busy
}: EditorProps & { person: CatalogPerson; path: string }) {
  const [name, setName] = useState(person.name)
  const [qid, setQid] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState(false)
  const [results, setResults] = useState<WikidataCandidates>()
  const listID = useId()
  const canRetry =
    profile.wikidata_id &&
    !profile.sync_error &&
    profile.last_synced_at &&
    Date.now() - Date.parse(profile.last_synced_at) >= 10 * 60 * 1000 &&
    profile.refresh_at &&
    Date.parse(profile.refresh_at) > Date.now()

  async function search() {
    if (!name.trim() || searching) return
    setSearching(true)
    setSearchError(false)
    setResults(undefined)
    try {
      setResults(
        await requestCatalog<WikidataCandidates>(
          `${path}/candidates?${new URLSearchParams({ q: name })}`
        )
      )
    } catch {
      setSearchError(true)
    } finally {
      setSearching(false)
    }
  }

  function select(id: string) {
    setQid(id)
    setConfirmed(false)
  }

  return (
    <section className='space-y-2' aria-label='Wikidata'>
      <h2 className='font-medium'>Wikidata</h2>
      {profile.wikidata_id && (
        <p className='text-muted-foreground'>
          <a
            href={`https://www.wikidata.org/wiki/${profile.wikidata_id}`}
            target='_blank'
            rel='noreferrer'
            className='underline'
          >
            {profile.wikidata_id}
          </a>
          {profile.sync_error === 'entity_mismatch'
            ? ' · 種別を確認できません。別のIDを選んでください。'
            : profile.sync_error
              ? ' · 取得を一時停止しています'
              : profile.last_synced_at
                ? ` · 最終取得 ${new Date(profile.last_synced_at).toLocaleString('ja-JP')}`
                : ' · 取得待ち'}
          {profile.sync_error && profile.refresh_at && (
            <> · 次回 {new Date(profile.refresh_at).toLocaleString('ja-JP')}</>
          )}
        </p>
      )}
      <form
        className='flex flex-wrap items-end gap-2'
        onSubmit={event => {
          event.preventDefault()
          void search()
        }}
      >
        <label className='block space-y-1'>
          <span>名前・別名で候補を検索</span>
          <input
            className={input}
            value={name}
            onChange={event => setName(event.target.value)}
            list={listID}
            required
          />
        </label>
        <datalist id={listID}>
          {person.aliases?.map(alias => (
            <option key={alias} value={alias} />
          ))}
        </datalist>
        <button type='submit' className={button} disabled={searching || busy}>
          {searching ? '検索中' : '候補を検索'}
        </button>
      </form>
      {searchError && <p role='alert'>候補を取得できませんでした</p>}
      {results && (
        <div className='space-y-1'>
          {results.works.length > 0 && (
            <p className='text-muted-foreground'>登録済みの関連作品 {results.works.join('、')}</p>
          )}
          {results.candidates.length === 0 && <p>一致する候補がありません</p>}
          <ul className='space-y-1'>
            {results.candidates.map(item => (
              <li key={item.id} className='flex flex-wrap items-center gap-2'>
                <button
                  type='button'
                  className={button}
                  onClick={() => select(item.id)}
                  disabled={busy}
                >
                  {item.label}
                </button>
                <a
                  className='underline'
                  href={`https://www.wikidata.org/wiki/${item.id}`}
                  target='_blank'
                  rel='noreferrer'
                >
                  {item.id}
                </a>
                <span className='text-muted-foreground'>{item.description}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <form
        onSubmit={async event => {
          event.preventDefault()
          if (!confirmed) return
          if (await mutate('', 'PATCH', { wikidata_id: qid }, '紐付けを保存し、取得を予約しました'))
            select('')
        }}
      >
        <fieldset disabled={busy} className='flex flex-wrap items-end gap-2'>
          <label className='block space-y-1'>
            <span>紐付けるID</span>
            <input
              className={input}
              value={qid}
              pattern='Q[1-9][0-9]{0,15}'
              placeholder='Q12345'
              onChange={event => select(event.target.value.trim().toUpperCase())}
              required
            />
          </label>
          <label className='flex items-center gap-1 pb-1.5'>
            <input
              type='checkbox'
              checked={confirmed}
              onChange={event => setConfirmed(event.target.checked)}
            />
            同じ人物・制作会社であることを確認
          </label>
          <button
            type='submit'
            className={primary}
            disabled={!confirmed || qid === profile.wikidata_id}
          >
            紐付けて取得
          </button>
        </fieldset>
      </form>
      {profile.wikidata_id && (
        <div className='flex flex-wrap gap-2'>
          {canRetry && (
            <button
              type='button'
              className={button}
              disabled={busy}
              onClick={() => void mutate('/refresh', 'POST', undefined, '更新を予約しました')}
            >
              リンクを更新
            </button>
          )}
          <button
            type='button'
            className={button}
            disabled={busy}
            onClick={() => void mutate('', 'PATCH', { wikidata_id: '' }, '紐付けを解除しました')}
          >
            紐付けを解除
          </button>
        </div>
      )}
    </section>
  )
}

type LinkDraft = { mode: 'auto' | 'manual' | 'hidden'; value: string }

function ProfileLinksEditor({ profile, mutate, busy }: EditorProps) {
  const [edits, setEdits] = useState<Partial<Record<ProfileLink, LinkDraft>>>({})
  return (
    <form
      className='space-y-2'
      onSubmit={async event => {
        event.preventDefault()
        const manual_links = Object.fromEntries(
          Object.entries(edits).map(([key, { mode, value }]) => [
            key,
            mode === 'auto' ? null : mode === 'hidden' ? '' : value
          ])
        )
        if (await mutate('', 'PATCH', { manual_links }, 'リンクを保存しました')) setEdits({})
      }}
    >
      <fieldset disabled={busy} className='space-y-2'>
        <legend className='font-medium'>公式リンク</legend>
        {profileLinkKeys.map(key => {
          const manual = profile.manual_links[key]
          const automatic = profile.wikidata_links[key]
          const draft: LinkDraft = edits[key] ?? {
            mode: manual === undefined ? 'auto' : manual === '' ? 'hidden' : 'manual',
            value: manual ?? ''
          }
          const label = profileLinkLabels[key]
          return (
            <div key={key} className='grid items-center gap-1 sm:grid-cols-[10rem_6rem_1fr]'>
              <span>{label}</span>
              <select
                aria-label={`${label}の表示方法`}
                value={draft.mode}
                className='rounded border border-border bg-background px-2 py-1.5'
                onChange={event =>
                  setEdits(previous => ({
                    ...previous,
                    [key]: { ...draft, mode: event.target.value as LinkDraft['mode'] }
                  }))
                }
              >
                <option value='auto'>自動</option>
                <option value='manual'>手入力</option>
                <option value='hidden'>非表示</option>
              </select>
              {draft.mode === 'manual' && (
                <input
                  type='url'
                  aria-label={`${label}のURL`}
                  className={input}
                  value={draft.value}
                  required
                  onChange={event =>
                    setEdits(previous => ({
                      ...previous,
                      [key]: { ...draft, value: event.target.value }
                    }))
                  }
                />
              )}
              {draft.mode === 'auto' && automatic && (
                <a
                  href={automatic}
                  target='_blank'
                  rel='noreferrer'
                  className='break-all text-xs underline'
                >
                  {automatic}
                </a>
              )}
            </div>
          )
        })}
        <button type='submit' className={primary} disabled={Object.keys(edits).length === 0}>
          リンクを保存
        </button>
      </fieldset>
    </form>
  )
}

function ProfileImageEditor({ profile, mutate, busy }: EditorProps) {
  const [draft, setDraft] = useState<string>()
  const value = draft ?? profile.image_url
  const imageURL = value.trim()

  return (
    <form
      className='max-w-lg space-y-2'
      onSubmit={async event => {
        event.preventDefault()
        if (imageURL === profile.image_url) return
        if (
          await mutate(
            '',
            'PATCH',
            { image_url: imageURL },
            imageURL ? '画像URLを保存しました' : '画像を非表示にしました'
          )
        ) {
          setDraft(undefined)
        }
      }}
    >
      <label className='block space-y-1'>
        <span className='font-medium'>画像URL（HTTPS）</span>
        <input
          type='url'
          className={input}
          value={value}
          onChange={event => setDraft(event.target.value)}
          disabled={busy}
        />
      </label>
      <p className='text-xs text-muted-foreground'>空欄で保存すると画像を非表示にできます。</p>
      <button type='submit' className={primary} disabled={busy || imageURL === profile.image_url}>
        画像URLを保存
      </button>
    </form>
  )
}
