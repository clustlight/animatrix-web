import { useEffect, useId, useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  catalogPersonPath,
  catalogSeasonPath,
  mediaFormats,
  requestCatalog,
  sourceTypes
} from '../../lib/catalog'
import type { CatalogMetadata } from '../../lib/catalog'
import { creditDisplayName, parseDescription } from '../../lib/seasonDescription'
import { SeasonCreditList } from './SeasonCreditList'
import { SeasonDescriptionContent } from './SeasonDescriptionContent'

export function SeasonDescription({
  seasonId,
  title,
  description,
  period,
  shoboiTid,
  catalogRevision
}: {
  seasonId: string
  title: string
  description: string
  period: string
  shoboiTid: number
  catalogRevision: number
}) {
  const [open, setOpen] = useState(true)
  const detailsId = useId()
  const [catalog, setCatalog] = useState<{ seasonId: string; metadata: CatalogMetadata }>()
  const metadata = catalog?.seasonId === seasonId ? catalog.metadata : undefined
  const staffCredits =
    metadata?.credits.filter(
      credit => credit.kind === 'staff' || (credit.kind === 'studio' && credit.role === '製作')
    ) ?? []
  const parsed = useMemo(() => parseDescription(description), [description])
  const sections = parsed.flatMap(section => {
    if (!metadata?.credits.length || !['スタッフ', 'キャスト'].includes(section.title ?? '')) {
      return [section]
    }
    const cast = section.title === 'キャスト'
    const staff = section.staff.filter(
      entry =>
        !metadata.credits.some(
          credit =>
            (credit.kind === 'cast') === cast &&
            creditDisplayName(credit.name) === entry.name &&
            (cast ? credit.character : credit.role) === entry.role
        )
    )
    return staff.length || section.links.length || section.notes.length || section.text.length
      ? [{ ...section, staff }]
      : []
  })
  const hasDetails = sections.length > 0 || Boolean(metadata?.credits.length)
  const hasLinks = sections.some(section => section.links.length > 0)
  const mediaFormat = mediaFormats[metadata?.media_format as keyof typeof mediaFormats]
  const source = sourceTypes[metadata?.source_type as keyof typeof sourceTypes]

  useEffect(() => {
    const request = new AbortController()
    requestCatalog<CatalogMetadata>(catalogSeasonPath(seasonId), { signal: request.signal })
      .then(result => {
        if (!request.signal.aborted) setCatalog({ seasonId, metadata: result })
      })
      .catch(() => {})
    return () => request.abort()
  }, [seasonId, catalogRevision])

  useEffect(() => {
    const media = window.matchMedia?.('(orientation: portrait)')
    if (!media) {
      setOpen(window.innerHeight <= window.innerWidth)
      return
    }
    const apply = () => setOpen(!media.matches)
    apply()
    media.addEventListener?.('change', apply)
    return () => media.removeEventListener?.('change', apply)
  }, [seasonId])

  return (
    <div className='w-full rounded-lg border border-border bg-card/70 p-4 text-sm text-card-foreground'>
      <div className='flex items-start justify-between gap-3'>
        <div className='text-base font-semibold'>{title}</div>
        {hasDetails && (
          <button
            type='button'
            aria-controls={detailsId}
            aria-expanded={open}
            onClick={() => setOpen(value => !value)}
            className='text-xs text-muted-foreground hover:text-foreground border border-border rounded-full px-2 py-1 transition-colors'
          >
            {open ? '説明を隠す' : '説明を表示'}
          </button>
        )}
      </div>
      <div className='mt-2 flex flex-wrap gap-3 text-xs text-muted-foreground'>
        {period && <span>{`放送期間: ${period}`}</span>}
        {shoboiTid > 0 && <span>{`しょぼいカレンダーID: ${shoboiTid}`}</span>}
      </div>
      {metadata &&
        (mediaFormat || source || metadata.genres.length > 0 || metadata.tags.length > 0) && (
          <div className='mt-3 flex flex-wrap gap-2'>
            {mediaFormat && (
              <Link
                className='rounded bg-secondary px-2 py-1 text-xs'
                to={`/series?format=${metadata.media_format}`}
              >
                {mediaFormat}
              </Link>
            )}
            {source && (
              <Link
                className='rounded bg-secondary px-2 py-1 text-xs'
                to={`/series?source=${metadata.source_type}`}
              >
                {source}
              </Link>
            )}
            {metadata.genres.map(label => (
              <Link
                key={label.id}
                className='rounded bg-secondary px-2 py-1 text-xs'
                to={`/series?genre=${label.id}`}
              >
                {label.name}
              </Link>
            ))}
            {metadata.tags.map(label => (
              <Link
                key={label.id}
                className='rounded border border-border px-2 py-1 text-xs'
                to={`/series?tag=${label.id}`}
              >
                {label.name}
              </Link>
            ))}
          </div>
        )}
      <div id={detailsId} hidden={!open}>
        {metadata && (
          <>
            <SeasonCreditList
              credits={metadata.credits}
              images={metadata.credit_images}
              kind='cast'
            />
            <SeasonCreditList
              credits={metadata.credits.filter(credit => credit.role !== '製作')}
              images={metadata.credit_images}
              kind='studio'
            />
          </>
        )}
        {staffCredits.length > 0 && (
          <details className='mt-3'>
            <summary className='cursor-pointer text-sm font-medium'>スタッフ</summary>
            <ul className='mt-2 grid max-h-64 gap-x-4 gap-y-1 overflow-y-auto sm:grid-cols-2'>
              {staffCredits.map((credit, i) => (
                <li key={i} className='text-xs'>
                  <span className='mr-2 text-muted-foreground'>{credit.role}</span>
                  {credit.person_id ? (
                    <Link
                      className='underline underline-offset-2'
                      to={catalogPersonPath(
                        credit.person_id,
                        credit.kind === 'studio' ? 'studio' : 'person'
                      )}
                    >
                      {creditDisplayName(credit.name)}
                    </Link>
                  ) : (
                    creditDisplayName(credit.name)
                  )}
                  {credit.disambiguation && <span>（{credit.disambiguation}）</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
        {sections.length > 0 && (
          <div className='mt-3 text-muted-foreground'>
            <SeasonDescriptionContent description={description} sections={sections} />
          </div>
        )}
      </div>
      {!open && hasLinks && (
        <div className='mt-3'>
          <SeasonDescriptionContent description={description} sections={sections} compact />
        </div>
      )}
    </div>
  )
}
