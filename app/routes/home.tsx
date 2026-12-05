import { Link, useRevalidator } from 'react-router'
import { MdArrowForward, MdCalendarToday, MdGroups, MdVideoLibrary } from 'react-icons/md'
import { TitleGrid } from '../components/lists/TitleGrid'
import { getApiBaseUrl } from '../lib/config'
import type { CatalogFacets, CatalogLabel } from '../lib/catalog'
import { broadcastQuarters, getBroadcastPath, getBroadcastTitle } from '../lib/broadcastPeriod'
import type { Route } from './+types/home'

type HomeShelf = {
  year: number
  quarter: number
  seasons: {
    series_id: string
    season_id: string
    title: string
    thumbnail_url: string
    first_month: number
  }[]
}

type HomeData = {
  year: number
  quarter: number
  current: HomeShelf | null
  archive: HomeShelf | null
  latest: {
    episode_id: string
    title: string
    season_title: string
    thumbnail_url: string
    timestamp?: string
  }[]
}

async function loadJSON<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

export async function clientLoader({ request }: Route.ClientLoaderArgs) {
  try {
    const api = (await getApiBaseUrl()).replace(/\/$/u, '')
    const [home, facets] = await Promise.allSettled([
      loadJSON<HomeData>(`${api}/v1/home`, request.signal),
      loadJSON<CatalogFacets>(`${api}/v1/catalog/facets`, request.signal)
    ])
    return {
      home: home.status === 'fulfilled' ? home.value : null,
      genres: facets.status === 'fulfilled' ? facets.value.genres.slice(0, 8) : []
    }
  } catch {
    return { home: null, genres: [] }
  }
}

const shelfLayout = 'grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6'
const linkClass =
  'inline-flex items-center gap-1 text-sm font-medium hover:underline underline-offset-4'
const episodeDate = new Intl.DateTimeFormat('ja-JP', {
  timeZone: 'Asia/Tokyo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
})

export function HydrateFallback() {
  return (
    <main className='mx-auto max-w-7xl px-4 py-8 sm:px-8'>
      <p className='text-sm text-muted-foreground' role='status'>
        ホームを読み込み中…
      </p>
    </main>
  )
}

export default function Home({ loaderData }: Route.ComponentProps) {
  const { home, genres } = loaderData
  const revalidator = useRevalidator()
  const current = home?.current
  const isCurrent = current?.year === home?.year && current?.quarter === home?.quarter

  return (
    <main className='mx-auto max-w-7xl space-y-9 px-4 pb-12 pt-4 sm:space-y-12 sm:px-8 sm:pt-7'>
      <title>animatrix</title>
      <section
        className='rounded-2xl border border-border bg-card p-4 sm:p-6'
        aria-labelledby='home-current'
      >
        <div className='mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3'>
          <div>
            <h1 id='home-current' className='text-2xl font-bold tracking-tight sm:text-3xl'>
              {current && !isCurrent ? '直近の放送クール' : '今期のアニメ'}
            </h1>
            {home && (
              <p className='mt-1 text-sm text-muted-foreground'>
                {getBroadcastTitle(
                  current?.year ?? home.year,
                  broadcastQuarters[(current?.quarter ?? home.quarter) - 1]
                )}
              </p>
            )}
          </div>
          <Link
            className={linkClass}
            to={
              current
                ? getBroadcastPath(current.year, broadcastQuarters[current.quarter - 1])
                : '/anime'
            }
          >
            {current ? 'このクールをすべて見る' : '放送時期から探す'}
            <MdArrowForward aria-hidden='true' />
          </Link>
        </div>
        {current && current.seasons.length > 0 ? (
          <SeasonCards shelf={current} />
        ) : home ? (
          <p className='text-sm text-muted-foreground'>
            放送時期の登録がある作品はまだありません。
          </p>
        ) : (
          <div className='flex flex-wrap items-center gap-3 text-sm'>
            <p role='alert'>ホームの作品を取得できませんでした。</p>
            <button
              type='button'
              onClick={() => void revalidator.revalidate()}
              className='rounded-md border border-border px-3 py-1.5 hover:bg-accent disabled:opacity-60'
              disabled={revalidator.state !== 'idle'}
            >
              {revalidator.state === 'idle' ? '再読み込み' : '読み込み中…'}
            </button>
          </div>
        )}
      </section>

      {home && (
        <section aria-labelledby='home-latest'>
          <h2 id='home-latest' className='mb-4 text-xl font-bold'>
            最新エピソード
          </h2>
          {home.latest.length > 0 ? (
            <TitleGrid
              layout={shelfLayout}
              lazyImages
              items={home.latest.map(episode => {
                const date = new Date(episode.timestamp ?? '')
                return {
                  id: episode.episode_id,
                  to: `/episode/${encodeURIComponent(episode.episode_id)}`,
                  title: episode.title,
                  detail: (
                    <span className='block text-center'>
                      {episode.season_title}
                      {!Number.isNaN(date.getTime()) && (
                        <time className='mt-0.5 block tabular-nums' dateTime={episode.timestamp}>
                          {episodeDate.format(date)}
                        </time>
                      )}
                    </span>
                  ),
                  thumbnailUrl: episode.thumbnail_url
                }
              })}
            />
          ) : (
            <p className='text-sm text-muted-foreground'>登録済みのエピソードはまだありません。</p>
          )}
        </section>
      )}

      <Explore genres={genres} />

      {home?.archive && home.archive.seasons.length > 0 && (
        <section aria-labelledby='home-archive'>
          <div className='mb-4 flex flex-wrap items-end justify-between gap-3'>
            <div>
              <h2 id='home-archive' className='text-xl font-bold'>
                過去の同じ季節
              </h2>
              <p className='mt-1 text-sm text-muted-foreground'>
                {getBroadcastTitle(home.archive.year, broadcastQuarters[home.archive.quarter - 1])}
              </p>
            </div>
            <Link
              className={linkClass}
              to={getBroadcastPath(home.archive.year, broadcastQuarters[home.archive.quarter - 1])}
            >
              このクールをすべて見る <MdArrowForward aria-hidden='true' />
            </Link>
          </div>
          <SeasonCards shelf={home.archive} archive />
        </section>
      )}
    </main>
  )
}

function SeasonCards({ shelf, archive = false }: { shelf: HomeShelf; archive?: boolean }) {
  return (
    <TitleGrid
      layout={archive ? 'grid-cols-2 gap-4 lg:grid-cols-4' : shelfLayout}
      lazyImages={archive}
      items={shelf.seasons.map(season => ({
        id: season.season_id,
        title: season.title || season.season_id,
        to: `/series/${encodeURIComponent(season.series_id)}?${new URLSearchParams({ season: season.season_id })}`,
        thumbnailUrl: season.thumbnail_url,
        detail: `${season.first_month}月開始`
      }))}
    />
  )
}

const exploreLinks = [
  { label: '放送時期から探す', to: '/anime', Icon: MdCalendarToday },
  { label: '作品一覧・絞り込み', to: '/series', Icon: MdVideoLibrary },
  { label: 'スタッフ・制作会社から探す', to: '/people', Icon: MdGroups }
]

function Explore({ genres }: { genres: CatalogLabel[] }) {
  const chip = 'rounded-full border border-border px-3 py-1.5 text-sm hover:bg-accent'
  return (
    <section className='border-y border-border py-5 sm:py-6' aria-labelledby='home-explore'>
      <h2 id='home-explore' className='text-xl font-bold'>
        作品を探す
      </h2>
      <nav aria-labelledby='home-explore' className='mt-4 space-y-4'>
        <div className='grid gap-2 sm:grid-cols-3'>
          {exploreLinks.map(({ label, to, Icon }) => (
            <Link
              key={to}
              to={to}
              className='flex items-center gap-2 rounded-lg border border-border px-3 py-2.5 text-sm font-medium hover:bg-accent'
            >
              <Icon className='shrink-0' size={18} aria-hidden='true' />
              {label}
              <MdArrowForward
                className='ml-auto shrink-0 text-muted-foreground'
                aria-hidden='true'
              />
            </Link>
          ))}
        </div>
        <div className='flex flex-wrap gap-2'>
          <Link className={chip} to='/series?format=movie'>
            劇場版
          </Link>
          <Link className={chip} to='/series?format=ova'>
            OVA
          </Link>
          {genres.map(genre => (
            <Link key={genre.id} className={chip} to={`/series?genre=${genre.id}`}>
              {genre.name}
            </Link>
          ))}
        </div>
      </nav>
    </section>
  )
}
