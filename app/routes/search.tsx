import { useLocation } from 'react-router'
import { useEffect, useState } from 'react'
import { SeriesGrid } from '../components/lists/SeriesGrid'
import type { Series } from '../types'
import { getApiBaseUrl } from '../lib/config'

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

export default function Search() {
  const location = useLocation()
  const queryParams = new URLSearchParams(location.search)
  const keyword = queryParams.get('q')?.trim() ?? ''
  const { seriesList, loading, error } = useSeriesSearch(keyword)

  const pageTitle = keyword ? `検索結果: ${keyword} | animatrix` : '検索 | animatrix'

  return (
    <main className='flex items-center justify-center'>
      <title>{pageTitle}</title>
      <div className='flex-1 flex flex-col items-center gap-6 min-h-0 mb-10'>
        <div className='flex items-center w-full max-w-7xl mt-6 px-4'></div>
        <SeriesGrid
          seriesList={seriesList}
          loading={loading}
          title={`検索結果 (${seriesList.length}件表示)`}
        />
        {error && (
          <p role='alert' className='text-red-500'>
            {error}
          </p>
        )}
        {keyword && !loading && !error && seriesList.length === 0 && (
          <p role='status'>一致する作品がありません</p>
        )}
      </div>
    </main>
  )
}
