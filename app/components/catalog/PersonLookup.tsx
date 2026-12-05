import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { requestCatalog } from '../../lib/catalog'
import type { CatalogPerson } from '../../lib/catalog'

export function PersonLookup({
  onSelect,
  kind
}: {
  onSelect?: (person: CatalogPerson) => void
  kind?: CatalogPerson['kind']
}) {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<{
    query: string
    people: CatalogPerson[]
    error?: boolean
  }>()
  const keyword = query.trim()
  const current = result?.query === keyword ? result : undefined
  const people = current?.people.filter(person => !kind || person.kind === kind) ?? []

  useEffect(() => {
    const request = new AbortController()
    const timer = window.setTimeout(() => {
      requestCatalog<CatalogPerson[]>(`/people?${new URLSearchParams({ q: keyword })}`, {
        signal: request.signal
      })
        .then(people => {
          if (!request.signal.aborted) setResult({ query: keyword, people })
        })
        .catch(() => {
          if (!request.signal.aborted) setResult({ query: keyword, people: [], error: true })
        })
    }, 200)
    return () => {
      window.clearTimeout(timer)
      request.abort()
    }
  }, [keyword])

  return (
    <div className='space-y-2'>
      <label className='block space-y-1 text-sm'>
        <span>人物・制作会社名</span>
        <input
          type='search'
          value={query}
          onChange={event => setQuery(event.target.value)}
          className='block w-full rounded border border-border bg-background px-3 py-2'
        />
      </label>
      {current?.error && (
        <p role='alert' className='text-sm text-red-500'>
          検索できませんでした
        </p>
      )}
      {current && !current.error && !people.length && (
        <p role='status' className='text-sm text-muted-foreground'>
          該当する人物・制作会社がありません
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
                  <Link className={style} to={`/people/${person.id}`}>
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
