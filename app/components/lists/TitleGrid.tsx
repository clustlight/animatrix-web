import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

type TitleGridItem = {
  id: string
  to: string
  title: string
  thumbnailUrl: string
  detail?: ReactNode
}

function TitleCard({ item, lazyImages }: { item: TitleGridItem; lazyImages: boolean }) {
  const [imgError, setImgError] = useState(false)

  return (
    <Link to={item.to} className='flex flex-col items-center' title={item.title}>
      {!item.thumbnailUrl || imgError ? (
        <div className='w-full max-w-75 aspect-video bg-muted rounded shadow mb-2 flex items-center justify-center'>
          <span className='text-muted-foreground text-xs'>No Image</span>
        </div>
      ) : (
        <img
          src={item.thumbnailUrl}
          alt=''
          className='w-full max-w-75 aspect-video object-cover rounded shadow mb-2 transition-all'
          loading={lazyImages ? 'lazy' : 'eager'}
          onError={() => setImgError(true)}
        />
      )}
      <span className='text-sm text-foreground text-center wrap-break-word line-clamp-2 max-w-75 w-full whitespace-normal'>
        {item.title}
      </span>
      {item.detail && <span className='mt-1 text-xs text-muted-foreground'>{item.detail}</span>}
    </Link>
  )
}

export function TitleGrid({
  items,
  lazyImages = false,
  layout = 'grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3 md:gap-8 lg:grid-cols-4 lg:gap-10'
}: {
  items: TitleGridItem[]
  lazyImages?: boolean
  layout?: string
}) {
  return (
    <div className={`grid ${layout}`}>
      {items.map(item => (
        <TitleCard key={item.id} item={item} lazyImages={lazyImages} />
      ))}
    </div>
  )
}
