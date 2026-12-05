import type { Series } from '../../types'
import { TitleGrid } from './TitleGrid'

export function SeriesGrid({
  seriesList,
  title,
  loading = false
}: {
  seriesList: Series[]
  title?: string
  loading?: boolean
}) {
  const showTitle = !loading && !!title && seriesList.length > 0

  return (
    <section className='mt-8 px-2 md:px-4 lg:px-10 min-h-80 flex flex-col'>
      {loading ? (
        <div className='flex justify-center items-center flex-1 min-h-60'>
          <span className='animate-spin rounded-full border-4 border-muted-foreground/40 border-t-transparent w-10 h-10 inline-block' />
        </div>
      ) : (
        <>
          {showTitle && (
            <div className='flex items-center mb-3 min-h-10'>
              <h2 className='text-lg font-bold mr-4 text-left w-full'>{title}</h2>
            </div>
          )}
          <TitleGrid
            items={seriesList.map(series => ({
              id: series.series_id,
              to: `/series/${series.series_id}`,
              title: series.title,
              thumbnailUrl: series.thumbnail_url
            }))}
          />
        </>
      )}
    </section>
  )
}
