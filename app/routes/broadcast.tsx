import { Link, useNavigate, useSearchParams } from 'react-router'
import type { ShouldRevalidateFunction } from 'react-router'
import { TitleGrid } from '../components/lists/TitleGrid'
import { CatalogFilters } from '../components/catalog/CatalogFilters'
import { CatalogResults } from '../components/catalog/CatalogResults'
import { catalogFilterKeys, hasCatalogFilters } from '../lib/catalog'
import {
  broadcastQuarters,
  getBroadcastPath,
  getBroadcastQuarter,
  getBroadcastTitle,
  type BroadcastQuarter
} from '../lib/broadcastPeriod'
import { getApiBaseUrl } from '../lib/config'
import type { Season } from '../types'
import type { Route } from './+types/broadcast'

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  try {
    const baseUrl = await getApiBaseUrl()
    const response = await fetch(`${baseUrl}/v1/season`, { signal: request.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data: Season[] = await response.json()
    const seasons = data.filter(
      season =>
        Number.isInteger(season.first_year) &&
        season.first_year >= 1000 &&
        season.first_year <= 9999
    )
    return { seasons }
  } catch {
    return { error: '放送時期の一覧を読み込めませんでした' }
  }
}

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentParams,
  nextParams,
  currentUrl,
  nextUrl,
  defaultShouldRevalidate
}) => {
  if (
    currentParams.year !== nextParams.year ||
    currentParams.quarter !== nextParams.quarter ||
    currentUrl.search !== nextUrl.search
  ) {
    return false
  }
  return defaultShouldRevalidate
}

export function HydrateFallback() {
  return (
    <main className='mx-auto max-w-7xl px-4 py-8'>
      <h1 className='text-2xl font-bold'>放送時期から探す</h1>
      <p className='mt-4 text-muted-foreground' role='status'>
        読み込み中…
      </p>
    </main>
  )
}

export default function Broadcast({ loaderData, params }: Route.ComponentProps) {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const filtered = hasCatalogFilters(searchParams)
  const periodParams = new URLSearchParams()
  for (const key of catalogFilterKeys) {
    for (const value of searchParams.getAll(key)) periodParams.append(key, value)
  }
  const periodLink = (year: number, option?: BroadcastQuarter) =>
    getBroadcastPath(year, option) + (periodParams.size ? `?${periodParams}` : '')
  const quarter = broadcastQuarters.find(item => item.slug === params.quarter?.toLowerCase())
  const invalidPeriod =
    (params.year && !/^[1-9]\d{3}$/u.test(params.year)) || (params.quarter && !quarter)
  const seasons = loaderData.seasons ?? []
  const years = [...new Set(seasons.map(season => season.first_year))]
  if (params.year && !invalidPeriod && !years.includes(Number(params.year))) {
    years.push(Number(params.year))
  }
  years.sort((a, b) => b - a)
  const year = params.year ? Number(params.year) : years[0]
  const yearSeasons = seasons.filter(season => season.first_year === year)
  const groups = new Map<BroadcastQuarter | undefined, Season[]>()

  for (const season of yearSeasons) {
    const startQuarter = getBroadcastQuarter(season.first_month)
    const group = groups.get(startQuarter) ?? []
    group.push(season)
    groups.set(startQuarter, group)
  }
  const displayedGroups = quarter ? [quarter] : [...broadcastQuarters, undefined]
  const count = quarter ? (groups.get(quarter)?.length ?? 0) : yearSeasons.length
  const title = year && !invalidPeriod ? getBroadcastTitle(year, quarter) : '放送時期から探す'

  return (
    <main className='mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-10'>
      <title>{`${title} | animatrix`}</title>
      <h1 className='text-2xl font-bold sm:text-3xl'>{title}</h1>
      {invalidPeriod ? (
        <div className='mt-4 space-y-3'>
          <p role='alert'>放送時期の指定が正しくありません</p>
          <Link className='underline underline-offset-4' to='/anime'>
            放送時期から探す
          </Link>
        </div>
      ) : loaderData.error ? (
        <div className='mt-4 space-y-3'>
          <p role='alert' className='text-red-500'>
            {loaderData.error}
          </p>
          <Link className='underline underline-offset-4' to='.'>
            再読み込み
          </Link>
        </div>
      ) : (
        <>
          {year && (
            <div className='mt-5 space-y-4 border-b border-border pb-5'>
              <div className='flex flex-wrap items-center gap-3'>
                <label htmlFor='broadcast-year' className='text-sm font-medium'>
                  放送開始年
                </label>
                <select
                  id='broadcast-year'
                  value={year}
                  onChange={event => navigate(periodLink(Number(event.target.value), quarter))}
                  className='rounded-md border border-border bg-background px-3 py-2 text-sm'
                >
                  {years.map(option => (
                    <option key={option} value={option}>
                      {option}年
                    </option>
                  ))}
                </select>
              </div>
              <nav aria-label='四半期で絞り込む' className='flex flex-wrap gap-2'>
                {[undefined, ...broadcastQuarters].map(option => (
                  <Link
                    key={option?.slug ?? 'year'}
                    to={periodLink(year, option)}
                    aria-current={option === quarter ? 'page' : undefined}
                    className='rounded-md border border-border px-3 py-2 text-sm hover:bg-accent aria-[current=page]:border-primary aria-[current=page]:bg-primary aria-[current=page]:text-primary-foreground'
                  >
                    {option?.label ?? '年間'}
                    {!filtered &&
                      ` (${option ? (groups.get(option)?.length ?? 0) : yearSeasons.length})`}
                  </Link>
                ))}
              </nav>
            </div>
          )}
          <div className='my-4'>
            <CatalogFilters />
          </div>
          {filtered && year ? (
            <CatalogResults view='season' year={year} quarter={quarter?.slug} />
          ) : (
            <>
              <p className='mt-4 text-sm text-muted-foreground' role='status'>
                {count === 0 ? '該当するシーズンがありません' : `放送開始シーズン ${count}件`}
              </p>
              {displayedGroups.map(group => {
                const matchingSeasons = groups.get(group)
                if (!matchingSeasons?.length) return null
                const sorted = matchingSeasons.sort(
                  (a, b) =>
                    (group ? a.first_month - b.first_month : 0) ||
                    a.season_title.localeCompare(b.season_title, 'ja')
                )

                return (
                  <section key={group?.slug ?? 'unknown'} className='mt-8'>
                    {!quarter && (
                      <h2 className='mb-4 text-lg font-bold'>{group?.label ?? '開始月不明'}</h2>
                    )}
                    <TitleGrid
                      lazyImages
                      items={sorted.map(season => ({
                        id: season.season_id,
                        to: `/series/${encodeURIComponent(season.series_id)}?${new URLSearchParams({ season: season.season_id })}`,
                        title: season.season_title || season.season_id,
                        thumbnailUrl: season.thumbnail_url,
                        detail: group ? `${season.first_month}月開始` : undefined
                      }))}
                    />
                  </section>
                )
              })}
            </>
          )}
        </>
      )}
    </main>
  )
}
