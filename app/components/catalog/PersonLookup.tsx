import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { catalogPersonPath, requestCatalog } from '../../lib/catalog'
import type { CatalogPerson } from '../../lib/catalog'

const searchScopes = {
  people: { label: '人物（スタッフ・キャスト）', field: '人物名' },
  staff: { label: 'スタッフ', field: 'スタッフ名' },
  studios: { label: '制作会社', field: '制作会社名' }
} as const

type SearchScope = keyof typeof searchScopes

export function PersonLookup({
  onSelect,
  scope
}: {
  onSelect?: (person: CatalogPerson) => void
  scope?: SearchScope
}) {
  const [query, setQuery] = useState('')
  const [selectedScope, setSelectedScope] = useState<SearchScope>('people')
  const endpoint = scope ?? selectedScope
  const [result, setResult] = useState<{
    endpoint: SearchScope
    query: string
    people: CatalogPerson[]
    error?: boolean
  }>()
  const keyword = query.trim()
  const current =
    keyword && result?.query === keyword && result.endpoint === endpoint ? result : undefined
  const people = current?.people ?? []

  useEffect(() => {
    if (!keyword) return
    const request = new AbortController()
    const timer = window.setTimeout(() => {
      requestCatalog<CatalogPerson[]>(`/${endpoint}?${new URLSearchParams({ q: keyword })}`, {
        signal: request.signal
      })
        .then(people => {
          if (!request.signal.aborted) setResult({ endpoint, query: keyword, people })
        })
        .catch(() => {
          if (!request.signal.aborted)
            setResult({ endpoint, query: keyword, people: [], error: true })
        })
    }, 200)
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [endpoint, keyword])

  return (
    <div className='space-y-2'>
      {!scope && (
        <label className='block space-y-1 text-sm'>
          <span>検索対象</span>
          <select
            value={endpoint}
            onChange={event => setSelectedScope(event.target.value as SearchScope)}
            className='block rounded border border-border bg-background px-3 py-2'
          >
            {Object.entries(searchScopes).map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
      )}
      <label className='block space-y-1 text-sm'>
        <span>{searchScopes[endpoint].field}</span>
        <input
          type='search'
          value={query}
          onChange={event => setQuery(event.target.value)}
          className='block w-full rounded border border-border bg-background px-3 py-2'
        />
      </label>
      {!keyword && <p className='text-sm text-muted-foreground'>名前・読み・別名で検索できます</p>}
      {current?.error && (
        <p role='alert' className='text-sm text-red-500'>
          検索できませんでした
        </p>
      )}
      {current && !current.error && !people.length && (
        <p role='status' className='text-sm text-muted-foreground'>
          検索条件に一致する候補がありません
        </p>
      )}
      {people.length ? (
        <ul className='max-h-64 space-y-1 overflow-y-auto'>
          {people.map(person => {
            const label = `${person.name}${person.disambiguation ? `（${person.disambiguation}）` : ''}`
            const style = 'block w-full rounded px-2 py-1 text-left text-sm hover:bg-accent'

            return (
              <li key={person.id}>
                {onSelect ? (
                  <button type='button' className={style} onClick={() => onSelect(person)}>
                    {label}
                  </button>
                ) : (
                  <Link className={style} to={catalogPersonPath(person.id, person.kind)}>
                    {label}
                  </Link>
                )}
              </li>
            )
          })}
        </ul>
      ) : null}
    </div>
  )
}
