import { Link, redirect, useSearchParams } from 'react-router'
import { useEffect, useState } from 'react'
import { SeriesGrid } from '../components/lists/SeriesGrid'
import type { Series } from '../types'
import type { Route } from './+types/search'
import { getBroadcastSearchPath } from '../lib/broadcastPeriod'
import { getApiBaseUrl } from '../lib/config'
import { CatalogFilters } from '../components/catalog/CatalogFilters'
import { CatalogResults } from '../components/catalog/CatalogResults'
import { catalogFilterKeys, hasCatalogFilters } from '../lib/catalog'

function loadSearch(request: Request) {
  const { searchParams } = new URL(request.url)
  const keyword = searchParams.get('q')?.trim() ?? ''
  const path = getBroadcastSearchPath(keyword)
  if (!path) return { keyword }
  const filters = new URLSearchParams()
  for (const key of catalogFilterKeys) {
    for (const value of searchParams.getAll(key)) filters.append(key, value)
  }
  return redirect(filters.size ? `${path}?${filters}` : path)
}

export function loader({ request }: Route.LoaderArgs) {
  return loadSearch(request)
}

export function clientLoader({ request }: Route.ClientLoaderArgs) {
  return loadSearch(request)
}

async function fetchSeries(keyword: string, signal: AbortSignal): Promise<Series[]> {
  const baseUrl = await getApiBaseUrl()
  const res = await fetch(`${baseUrl}/v1/search?q=${encodeURIComponent(keyword)}`, {
    headers: { 'Content-Type': 'application/json' },
    signal
  })
  if (res.status === 503) throw new Error('検索を準備中か、一時的に利用できません')
  if (!res.ok) throw new Error('検索に失敗しました')
  return res.json()
}

function useSeriesSearch(keyword: string) {
  const [seriesList, setSeriesList] = useState<Series[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setSeriesList([])
    setError(null)
    if (!keyword) {
      setLoading(false)
      return
    }

    const request = new AbortController()
    setLoading(true)
    fetchSeries(keyword, request.signal)
      .then(results => {
        if (!request.signal.aborted) setSeriesList(results)
      })
      .catch(e => {
        if (!request.signal.aborted) {
          setError(e instanceof Error ? e.message : '検索に失敗しました')
        }
      })
      .finally(() => {
        if (!request.signal.aborted) setLoading(false)
      })

    return () => request.abort()
  }, [keyword])

  return { seriesList, loading, error }
}

export default function Search({ loaderData: { keyword } }: Route.ComponentProps) {
  const [params] = useSearchParams()
  const filtered = hasCatalogFilters(params)
  const { seriesList, loading, error } = useSeriesSearch(filtered ? '' : keyword)

  const pageTitle = keyword ? `検索結果: ${keyword} | animatrix` : '検索 | animatrix'

  return (
    <main className='flex items-center justify-center'>
      <title>{pageTitle}</title>
      <div className='flex-1 flex flex-col items-center gap-6 min-h-0 mb-10'>
        <div className='mt-6 flex w-full max-w-7xl flex-wrap items-center gap-4 px-4'>
          <Link to='/anime' className='text-sm text-muted-foreground underline underline-offset-4'>
            放送時期から探す
          </Link>
          <Link
            to='/search/status'
            className='text-sm text-muted-foreground underline underline-offset-4'
          >
            検索インデックスの状態
          </Link>
        </div>
        <div className='w-full max-w-7xl px-4'>
          <CatalogFilters />
        </div>
        {filtered ? (
          <div className='w-full max-w-7xl px-4'>
            <CatalogResults keyword={keyword} />
          </div>
        ) : (
          <SeriesGrid
            seriesList={seriesList}
            loading={loading}
            title={`検索結果 (${seriesList.length}件表示)`}
          />
        )}
        {!filtered && error && (
          <p role='alert' className='text-red-500'>
            {error}
          </p>
        )}
        {!filtered && keyword && !loading && !error && seriesList.length === 0 && (
          <p role='status'>一致する作品がありません</p>
        )}
      </div>
    </main>
  )
}
