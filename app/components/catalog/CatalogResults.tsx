import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { catalogFilterKeys, hasMissingTIDFilter, requestCatalog } from '../../lib/catalog'
import type { CatalogMatch, CatalogPage } from '../../lib/catalog'
import { TitleGrid } from '../lists/TitleGrid'

export function CatalogResults({
  view = 'series',
  year,
  quarter,
  keyword,
  person,
  descending
}: {
  view?: 'series' | 'season'
  year?: number
  quarter?: string
  keyword?: string
  person?: number
  descending?: boolean
}) {
  const [params] = useSearchParams()
  const resultView = hasMissingTIDFilter(params) ? 'season' : view
  const query = new URLSearchParams()
  for (const key of catalogFilterKeys) {
    for (const value of params.getAll(key)) if (value) query.append(key, value)
  }
  if (year) query.set('year', String(year))
  if (quarter) query.set('quarter', quarter)
  if (keyword) query.set('q', keyword)
  if (person) query.set('person', String(person))
  if (descending) query.set('sort', 'title_desc')
  query.set('view', resultView)
  return (
    <ResultPages
      key={query.toString()}
      query={query.toString()}
      view={resultView}
      groupAppearances={Boolean(person)}
    />
  )
}

const matchPath = (item: CatalogMatch) =>
  `/series/${encodeURIComponent(item.series_id)}?${new URLSearchParams({ season: item.season_id })}`

function Appearances({ items }: { items: CatalogMatch[] }) {
  const groups = new Map<string, CatalogMatch[]>()
  for (const item of items) {
    const matches = groups.get(item.series_id) ?? []
    matches.push(item)
    groups.set(item.series_id, matches)
  }
  return (
    <div className='grid gap-3 sm:grid-cols-2'>
      {[...groups.entries()].map(([id, matches]) => (
        <section key={id} className='space-y-2 rounded border border-border p-3'>
          <h2 className='font-medium'>{matches[0].series_title}</h2>
          <ul className='space-y-1 text-sm'>
            {matches.map(item => (
              <li key={item.season_id}>
                <Link className='underline underline-offset-4' to={matchPath(item)}>
                  {item.season_title || item.series_title}
                </Link>
                {item.credits?.length ? (
                  <span className='ml-2 text-xs text-muted-foreground'>
                    {item.credits.map(credit => credit.character || credit.role).join('・')}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ResultPages({
  query,
  view,
  groupAppearances
}: {
  query: string
  view: 'series' | 'season'
  groupAppearances: boolean
}) {
  const [items, setItems] = useState<CatalogMatch[]>([])
  const [next, setNext] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const running = useRef<AbortController | null>(null)

  async function load(offset: number) {
    running.current?.abort()
    const request = new AbortController()
    running.current = request
    setLoading(true)
    setError(false)
    try {
      const result = await requestCatalog<CatalogPage>(`?${query}&offset=${offset}`, {
        signal: request.signal
      })
      if (request.signal.aborted) return
      setItems(previous => (offset === 0 ? result.items : [...previous, ...result.items]))
      setNext(result.next_offset)
    } catch {
      if (!request.signal.aborted) setError(true)
    } finally {
      if (!request.signal.aborted) setLoading(false)
    }
  }

  useEffect(() => {
    void load(0)
    return () => running.current?.abort()
  }, [query])

  return (
    <section className='w-full space-y-4'>
      {items.length > 0 &&
        (groupAppearances ? (
          <Appearances items={items} />
        ) : (
          <TitleGrid
            lazyImages
            items={items.map(item => ({
              id: item.season_id,
              title: view === 'series' ? item.series_title : item.season_title || item.series_title,
              to: matchPath(item),
              thumbnailUrl: item.thumbnail_url,
              detail: [
                view === 'series' && item.season_title && item.season_title !== item.series_title
                  ? item.season_title
                  : '',
                item.year ? `${item.year}年${item.month ? `${item.month}月` : ''}` : '',
                ...(item.credits ?? []).map(credit => credit.character || credit.role)
              ]
                .filter(Boolean)
                .join(' · ')
            }))}
          />
        ))}
      {loading && (
        <p role='status' className='text-center text-sm text-muted-foreground'>
          読み込み中…
        </p>
      )}
      {!loading && !error && items.length === 0 && (
        <p role='status' className='text-center text-sm text-muted-foreground'>
          条件に一致する作品がありません
        </p>
      )}
      {error && (
        <div className='flex flex-wrap items-center justify-center gap-2 text-sm'>
          <p role='alert' className='text-red-500'>
            絞り込み結果を取得できませんでした
          </p>
          <button type='button' className='underline' onClick={() => void load(next ?? 0)}>
            再試行
          </button>
        </div>
      )}
      {!loading && !error && next !== null && (
        <button
          type='button'
          className='mx-auto block rounded border border-border px-3 py-2 text-sm'
          onClick={() => void load(next)}
        >
          さらに表示
        </button>
      )}
    </section>
  )
}
