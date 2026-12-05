import { Link, redirect } from 'react-router'
import { useState } from 'react'
import { CatalogFilters } from '../components/catalog/CatalogFilters'
import { CatalogResults } from '../components/catalog/CatalogResults'
import { CatalogProfile } from '../components/catalog/CatalogProfile'
import { catalogPersonPath, requestCatalog } from '../lib/catalog'
import type { CatalogPerson } from '../lib/catalog'
import type { Route } from './+types/person'

export async function clientLoader({ params, request }: Route.ClientLoaderArgs) {
  const url = new URL(request.url)
  const kind = url.pathname.startsWith('/studios/') ? 'studio' : 'person'
  try {
    const person = await requestCatalog<CatalogPerson>(catalogPersonPath(params.personId, kind), {
      signal: request.signal
    })
    if (kind === 'person' && person.kind === 'studio') {
      return redirect(catalogPersonPath(person.id, person.kind) + url.search)
    }
    return person
  } catch {
    return null
  }
}

export function HydrateFallback() {
  return (
    <main className='mx-auto max-w-7xl px-4 py-8' role='status'>
      読み込み中…
    </main>
  )
}

export default function Person({ loaderData: person }: Route.ComponentProps) {
  if (!person) {
    return (
      <main className='mx-auto max-w-7xl px-4 py-8' role='alert'>
        人物・制作会社の情報を取得できませんでした
      </main>
    )
  }

  return (
    <main className='mx-auto max-w-7xl space-y-5 px-4 py-8'>
      <title>{`${person.name} | animatrix`}</title>
      <Link to='/people' className='text-sm text-muted-foreground underline'>
        スタッフ・キャストから探す
      </Link>
      <h1 className='text-2xl font-bold'>
        {person.name}
        {person.disambiguation && `（${person.disambiguation}）`}
      </h1>
      <CatalogProfile key={person.id} person={person} />
      <PersonNamesForm key={person.id} person={person} />
      <CatalogFilters pinnedPerson />
      <CatalogResults view='season' person={person.id} />
    </main>
  )
}

function PersonNamesForm({ person }: { person: CatalogPerson }) {
  const [reading, setReading] = useState(person.reading ?? '')
  const [aliases, setAliases] = useState(person.aliases?.join('\n') ?? '')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const field = 'block w-full rounded border border-border bg-background px-2 py-1.5'

  async function save() {
    setSaving(true)
    setMessage('')
    try {
      const updated = await requestCatalog<CatalogPerson>(
        catalogPersonPath(person.id, person.kind),
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reading,
            aliases: aliases
              .split(/\r?\n/)
              .map(value => value.trim())
              .filter(Boolean)
          })
        }
      )
      setReading(updated.reading ?? '')
      setAliases(updated.aliases?.join('\n') ?? '')
      setMessage('読み・別名を保存しました')
    } catch {
      setMessage('読み・別名を保存できませんでした')
    } finally {
      setSaving(false)
    }
  }

  return (
    <details className='rounded border border-border p-3 text-sm'>
      <summary className='cursor-pointer'>人物・制作会社の読み／別名を編集</summary>
      <form
        className='mt-2 max-w-md'
        onSubmit={event => {
          event.preventDefault()
          if (!saving) void save()
        }}
      >
        <fieldset disabled={saving} className='space-y-2'>
          <label className='block space-y-1'>
            <span>読み</span>
            <input
              className={field}
              value={reading}
              onChange={event => setReading(event.target.value)}
            />
          </label>
          <label className='block space-y-1'>
            <span>別名（1行に1件）</span>
            <textarea
              className={field}
              value={aliases}
              onChange={event => setAliases(event.target.value)}
              rows={2}
            />
          </label>
          <button type='submit' className='rounded bg-primary px-3 py-1.5 text-primary-foreground'>
            読み・別名を保存
          </button>
        </fieldset>
        {message && (
          <p role='status' className='mt-2 text-muted-foreground'>
            {message}
          </p>
        )}
      </form>
    </details>
  )
}
