import { useState } from 'react'
import { MdBusiness, MdPerson } from 'react-icons/md'
import { Link } from 'react-router'
import { catalogPersonPath } from '../../lib/catalog'
import type { CatalogCredit } from '../../lib/catalog'
import { creditDisplayName } from '../../lib/seasonDescription'

export function SeasonCreditList({
  credits,
  images,
  kind
}: {
  credits: CatalogCredit[]
  images?: Record<number, string>
  kind: 'cast' | 'studio'
}) {
  const entries = new Map<string | number, { credit: CatalogCredit; roles: Set<string> }>()
  for (const credit of credits) {
    if (credit.kind !== kind) continue
    const key = credit.person_id || JSON.stringify([credit.name, credit.disambiguation])
    const entry = entries.get(key) ?? { credit, roles: new Set<string>() }
    const role = credit.character || credit.role
    if (role) entry.roles.add(role)
    entries.set(key, entry)
  }

  if (!entries.size) return null
  const studio = kind === 'studio'
  const title = studio ? '制作会社' : 'キャスト'

  return (
    <section className='mt-4' aria-label={title}>
      <h2 className='text-sm font-semibold'>{title}</h2>
      <ul className='mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2'>
        {[...entries].map(([key, { credit, roles }]) => {
          const url = credit.person_id ? images?.[credit.person_id] : undefined
          const info = (
            <>
              <CreditIcon key={url} url={url} studio={studio} />
              <div className='min-w-0'>
                <p className='wrap-anywhere font-medium'>
                  {creditDisplayName(credit.name)}
                  {credit.disambiguation && `（${credit.disambiguation}）`}
                </p>
                {roles.size > 0 && (
                  <p className='wrap-anywhere text-xs text-muted-foreground'>
                    {[...roles].join('、')}
                  </p>
                )}
              </div>
            </>
          )
          const card = 'flex h-full items-center gap-2 rounded-md border border-border px-2 py-1.5'
          return (
            <li key={key} className='min-w-0'>
              {credit.person_id ? (
                <Link
                  to={catalogPersonPath(credit.person_id, studio ? 'studio' : 'person')}
                  className={`${card} hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring`}
                >
                  {info}
                </Link>
              ) : (
                <div className={card}>{info}</div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function CreditIcon({ url, studio }: { url?: string; studio: boolean }) {
  const [failed, setFailed] = useState(false)
  const Filler = studio ? MdBusiness : MdPerson

  return (
    <span
      aria-hidden='true'
      className={`grid size-10 shrink-0 place-items-center overflow-hidden border border-border bg-muted text-muted-foreground ${studio ? 'rounded-md' : 'rounded-full'}`}
    >
      {url && !failed ? (
        <img
          src={url}
          alt=''
          loading='lazy'
          decoding='async'
          referrerPolicy='no-referrer'
          onError={() => setFailed(true)}
          className={`size-full ${studio ? 'object-contain p-1' : 'object-cover'}`}
        />
      ) : (
        <Filler size={20} />
      )}
    </span>
  )
}
