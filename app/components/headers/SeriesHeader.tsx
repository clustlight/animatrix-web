import { useState } from 'react'
import { MdEdit, MdCheck, MdClose, MdDelete, MdSwapHoriz } from 'react-icons/md'
import type { SeriesTitles } from '../../types'
import { PortraitImage } from '../images/PortraitImage'

type SeriesHeaderProps = {
  titles: SeriesTitles
  editLoading: boolean
  onTitleSave: (titles: Partial<SeriesTitles>) => Promise<boolean>
  totalSeasons: number
  totalEpisodes: number
  onDeleteClick: () => void
  deleteLoading: boolean
  onMoveClick: () => void
  moveLoading: boolean
  portraitUrl: string
}

export function SeriesHeader({
  titles,
  editLoading,
  onTitleSave,
  totalSeasons,
  totalEpisodes,
  onDeleteClick,
  deleteLoading,
  onMoveClick,
  moveLoading,
  portraitUrl
}: SeriesHeaderProps) {
  const [draft, setDraft] = useState<{
    title: string
    title_yomi: string
    title_en: string
    aliases: string
  } | null>(null)
  const { title } = titles
  const fieldClass = 'w-full rounded border border-border bg-background px-2 py-1 text-foreground'

  return (
    <div className='flex w-full flex-col items-center gap-3 sm:flex-row sm:justify-center sm:gap-4'>
      <div className='relative h-48 w-32 shrink-0 sm:h-52 sm:w-36 md:h-56 md:w-40'>
        <PortraitImage src={portraitUrl} alt={title} className='h-full w-full' />
      </div>
      <div className='w-full min-w-0 text-center sm:max-w-md sm:flex-1'>
        <h1
          className={`flex flex-wrap items-center justify-center gap-2 wrap-break-word font-bold ${title.length > 40 ? 'text-base' : title.length > 24 ? 'text-lg' : 'text-2xl'}`}
        >
          <span>{title}</span>
          {!draft && (
            <button
              type='button'
              onClick={() =>
                setDraft({
                  title,
                  title_yomi: titles.title_yomi ?? '',
                  title_en: titles.title_en ?? '',
                  aliases: titles.aliases?.join('\n') ?? ''
                })
              }
              className='ml-2 cursor-pointer text-primary'
              aria-label='編集'
            >
              <MdEdit size={22} />
            </button>
          )}
        </h1>
        {draft && (
          <form
            className='mt-3 space-y-2 text-left text-sm'
            onSubmit={async event => {
              event.preventDefault()
              if (!draft.title.trim() || editLoading) return
              const changes: Partial<SeriesTitles> = {}
              for (const key of ['title', 'title_yomi', 'title_en'] as const) {
                const value = draft[key].trim()
                if (value !== (titles[key] ?? '')) changes[key] = value
              }
              const aliases = draft.aliases
                .split(/\r?\n/)
                .map(alias => alias.trim())
                .filter(Boolean)
              if (aliases.join('\n') !== (titles.aliases ?? []).join('\n'))
                changes.aliases = aliases
              const saved = Object.keys(changes).length === 0 || (await onTitleSave(changes))
              if (saved) setDraft(null)
            }}
          >
            <fieldset disabled={editLoading} className='space-y-2'>
              {(
                [
                  ['title', '作品名'],
                  ['title_yomi', '読み'],
                  ['title_en', '英題']
                ] as const
              ).map(([key, label]) => (
                <label key={key} className='block'>
                  <span>{label}</span>
                  <input
                    type='text'
                    value={draft[key]}
                    onChange={event => setDraft({ ...draft, [key]: event.target.value })}
                    className={fieldClass}
                  />
                </label>
              ))}
              <label className='block'>
                <span>別名（1行に1件）</span>
                <textarea
                  rows={3}
                  value={draft.aliases}
                  onChange={event => setDraft({ ...draft, aliases: event.target.value })}
                  className={fieldClass}
                />
              </label>
              <div className='flex justify-end gap-3'>
                <button
                  type='submit'
                  disabled={!draft.title.trim()}
                  aria-label='保存'
                  className='cursor-pointer text-green-500 disabled:opacity-50'
                >
                  <MdCheck size={24} />
                </button>
                <button
                  type='button'
                  onClick={() => setDraft(null)}
                  aria-label='キャンセル'
                  className='cursor-pointer text-red-500'
                >
                  <MdClose size={24} />
                </button>
              </div>
            </fieldset>
          </form>
        )}
        <div className='mt-1 text-center text-sm text-muted-foreground'>
          {`シーズン数: ${totalSeasons}　全${totalEpisodes}話`}
        </div>
        <div className='mt-4 flex flex-wrap justify-center gap-2'>
          <button
            className='flex cursor-pointer items-center gap-2 rounded bg-blue-700 px-3 py-1 text-white transition-colors hover:bg-blue-800 disabled:opacity-60'
            onClick={onMoveClick}
            disabled={moveLoading}
            type='button'
          >
            <MdSwapHoriz size={20} />
          </button>
          <button
            className='flex cursor-pointer items-center gap-2 rounded bg-red-700 px-3 py-1 text-white transition-colors hover:bg-red-800 disabled:opacity-60'
            onClick={onDeleteClick}
            disabled={deleteLoading}
            type='button'
          >
            <MdDelete size={20} />
          </button>
        </div>
      </div>
    </div>
  )
}
