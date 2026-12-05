import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import {
  catalogFilterKeys,
  hasCatalogFilters,
  hasMissingTIDFilter,
  mediaFormats,
  requestCatalog,
  sourceTypes
} from '../../lib/catalog'
import type { CatalogFacets, CatalogPerson } from '../../lib/catalog'
import { PersonLookup } from './PersonLookup'

export function CatalogFilters({ pinnedPerson = false }: { pinnedPerson?: boolean }) {
  const [params, setParams] = useSearchParams()
  const [facets, setFacets] = useState<CatalogFacets>()
  const [error, setError] = useState(false)
  const [person, setPerson] = useState<CatalogPerson>()
  const selectedPerson = params.get('person')

  useEffect(() => {
    const request = new AbortController()
    requestCatalog<CatalogFacets>('/facets', { signal: request.signal })
      .then(setFacets)
      .catch(() => {
        if (!request.signal.aborted) setError(true)
      })
    return () => request.abort()
  }, [])

  useEffect(() => {
    if (!selectedPerson || pinnedPerson) return
    const request = new AbortController()
    requestCatalog<CatalogPerson>(`/people/${encodeURIComponent(selectedPerson)}`, {
      signal: request.signal
    })
      .then(setPerson)
      .catch(() => {})
    return () => request.abort()
  }, [selectedPerson, pinnedPerson])

  function update(key: (typeof catalogFilterKeys)[number], values: string[]) {
    const next = new URLSearchParams(params)
    next.delete(key)
    values.filter(Boolean).forEach(value => next.append(key, value))
    setParams(next, { preventScrollReset: true })
  }

  const selectClass = 'rounded border border-border bg-background px-2 py-1.5'

  return (
    <details
      className='w-full rounded-lg border border-border p-3'
      open={hasCatalogFilters(params) || undefined}
    >
      <summary className='cursor-pointer font-medium'>ジャンル・タグ・クレジットで絞り込む</summary>
      <div className='mt-3 space-y-3'>
        <div className='flex flex-wrap items-end gap-3'>
          {(
            [
              ['format', '作品形式', mediaFormats],
              ['source', '原作種別', sourceTypes],
              ['role', '役割', Object.fromEntries((facets?.roles ?? []).map(role => [role, role]))]
            ] as const
          ).map(([key, label, options]) => (
            <label key={key} className='flex flex-col gap-1 text-sm'>
              <span>{label}</span>
              <select
                value={params.get(key) ?? ''}
                onChange={event => update(key, [event.target.value])}
                className={selectClass}
              >
                <option value=''>すべて</option>
                {Object.entries(options).map(([value, title]) => (
                  <option key={value} value={value}>
                    {title}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className='flex items-center gap-1.5 rounded border border-border px-2 py-1.5 text-sm'>
            <input
              type='checkbox'
              checked={hasMissingTIDFilter(params)}
              onChange={event => update('tid', event.target.checked ? ['missing'] : [])}
            />
            しょぼいカレンダーのTID未設定
          </label>
          {hasCatalogFilters(params) && (
            <button
              type='button'
              className='rounded border border-border px-3 py-1.5 text-sm'
              onClick={() => {
                const next = new URLSearchParams(params)
                catalogFilterKeys.forEach(key => next.delete(key))
                setParams(next, { preventScrollReset: true })
              }}
            >
              条件をクリア
            </button>
          )}
        </div>
        {error && (
          <p role='alert' className='text-sm text-red-500'>
            絞り込み項目を取得できませんでした
          </p>
        )}
        {(
          [
            ['genre', 'ジャンル', facets?.genres],
            ['tag', 'タグ', facets?.tags]
          ] as const
        ).map(([key, title, choices]) => (
          <fieldset key={key} className='space-y-1'>
            <legend className='text-sm font-medium'>{title}</legend>
            <div className='flex max-h-36 flex-wrap gap-2 overflow-y-auto'>
              {choices?.length
                ? choices.map(item => {
                    const id = String(item.id)
                    const selected = params.getAll(key)
                    return (
                      <label
                        key={id}
                        className='flex items-center gap-1.5 rounded border border-border px-2 py-1 text-sm'
                      >
                        <input
                          type='checkbox'
                          checked={selected.includes(id)}
                          onChange={event =>
                            update(
                              key,
                              event.target.checked
                                ? [...selected, id]
                                : selected.filter(value => value !== id)
                            )
                          }
                        />
                        {item.name}
                      </label>
                    )
                  })
                : !error && (
                    <span className='text-sm text-muted-foreground'>
                      {facets ? '登録された項目がありません' : '読み込み中…'}
                    </span>
                  )}
            </div>
          </fieldset>
        ))}
        {!pinnedPerson && (
          <details open={selectedPerson ? true : undefined}>
            <summary className='cursor-pointer text-sm'>
              人物・制作会社
              {selectedPerson && person?.id === Number(selectedPerson) ? `：${person.name}` : ''}
            </summary>
            <div className='mt-2 max-w-md space-y-2'>
              {selectedPerson && (
                <button
                  type='button'
                  className='text-sm underline'
                  onClick={() => update('person', [])}
                >
                  人物の条件を解除
                </button>
              )}
              <PersonLookup
                onSelect={item => {
                  setPerson(item)
                  update('person', [String(item.id)])
                }}
              />
              <Link to='/people' className='block text-sm underline'>
                人物・制作会社の一覧
              </Link>
            </div>
          </details>
        )}
      </div>
    </details>
  )
}
