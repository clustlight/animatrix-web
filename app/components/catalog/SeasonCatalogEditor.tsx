import { useEffect, useState } from 'react'
import { useToast } from '../providers/ToastProvider'
import { PersonLookup } from './PersonLookup'
import {
  catalogSeasonPath,
  importSeasonCatalog,
  mediaFormats,
  requestCatalog,
  sourceTypes
} from '../../lib/catalog'
import type { CatalogChanges, CatalogCredit, CatalogMetadata } from '../../lib/catalog'

const fieldClass = 'w-full rounded border border-border bg-background px-2 py-1.5 text-sm'
const newCredit: CatalogCredit = { kind: 'cast', name: '', role: '出演', character: '' }

function toDraft(data: CatalogMetadata) {
  return {
    media_format: data.media_format,
    source_type: data.source_type,
    genres: data.genres.map(label => label.name).join('\n'),
    tags: data.tags.map(label => label.name).join('\n'),
    credits: data.credits
  }
}

type Draft = ReturnType<typeof toDraft>

export function SeasonCatalogEditor({
  seasonId,
  onUpdated
}: {
  seasonId: string
  onUpdated: () => void
}) {
  const [original, setOriginal] = useState<Draft>()
  const [draft, setDraft] = useState<Draft>()
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [lookupIndex, setLookupIndex] = useState<number | null>(null)
  const { showToast } = useToast()
  const path = catalogSeasonPath(seasonId)

  useEffect(() => {
    const request = new AbortController()
    requestCatalog<CatalogMetadata>(path, { signal: request.signal })
      .then(data => {
        if (request.signal.aborted) return
        const next = toDraft(data)
        setOriginal(next)
        setDraft(next)
      })
      .catch(() => {
        if (!request.signal.aborted) setLoadError(true)
      })
    return () => request.abort()
  }, [path, retry])

  const dirty = JSON.stringify(draft) !== JSON.stringify(original)

  function changeCredit(index: number, patch: Partial<CatalogCredit>) {
    setDraft(
      previous =>
        previous && {
          ...previous,
          credits: previous.credits.map((credit, i) =>
            i === index ? { ...credit, ...patch } : credit
          )
        }
    )
  }

  async function update(importing: boolean) {
    if (!original || !draft || busy) return
    setBusy(true)
    try {
      const body: CatalogChanges = {}
      if (draft.media_format !== original.media_format) body.media_format = draft.media_format
      if (draft.source_type !== original.source_type) body.source_type = draft.source_type
      for (const key of ['genres', 'tags'] as const) {
        if (draft[key] !== original[key])
          body[key] = draft[key]
            .split(/\r?\n/)
            .map(value => value.trim())
            .filter(Boolean)
      }
      if (JSON.stringify(draft.credits) !== JSON.stringify(original.credits)) {
        body.credits = draft.credits
      }
      const data = importing
        ? await importSeasonCatalog(seasonId)
        : await requestCatalog<CatalogMetadata>(path, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          })
      const next = toDraft(data)
      setOriginal(next)
      setDraft(next)
      onUpdated()
      showToast(
        importing ? '説明文から分類・クレジットを補完しました' : '分類・クレジットを保存しました',
        'success'
      )
    } catch {
      showToast(
        importing ? '補完に失敗しました' : '名前・役割・キャラクター名を確認してください',
        'error'
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className='mt-4 space-y-3 border-b border-border pb-4'>
      <summary className='cursor-pointer text-sm font-semibold'>
        分類・スタッフ／キャストを編集
      </summary>
      {loadError && (
        <p role='alert' className='text-sm text-red-500'>
          分類・クレジットを取得できませんでした
          <button
            type='button'
            className='ml-2 underline'
            onClick={() => {
              setLoadError(false)
              setRetry(n => n + 1)
            }}
          >
            再試行
          </button>
        </p>
      )}
      {!draft && !loadError && (
        <p role='status' className='text-sm text-muted-foreground'>
          読み込み中…
        </p>
      )}
      {draft && (
        <fieldset disabled={busy} className='space-y-3'>
          <div className='grid gap-2 sm:grid-cols-2'>
            {(
              [
                ['media_format', '作品形式', mediaFormats],
                ['source_type', '原作種別', sourceTypes]
              ] as const
            ).map(([key, label, options]) => (
              <label key={key} className='space-y-1 text-sm'>
                <span>{label}</span>
                <select
                  className={fieldClass}
                  value={draft[key]}
                  onChange={event => setDraft({ ...draft, [key]: event.target.value })}
                >
                  <option value=''>未設定</option>
                  {Object.entries(options).map(([value, name]) => (
                    <option key={value} value={value}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {(
              [
                ['genres', 'ジャンル'],
                ['tags', 'タグ']
              ] as const
            ).map(([key, label]) => (
              <label key={key} className='space-y-1 text-sm'>
                <span>{label}（1行に1件）</span>
                <textarea
                  rows={3}
                  className={fieldClass}
                  value={draft[key]}
                  onChange={event => setDraft({ ...draft, [key]: event.target.value })}
                />
              </label>
            ))}
          </div>
          <h3 className='text-sm font-semibold'>クレジット</h3>
          {draft.credits.map((credit, index) => (
            <div key={index} className='space-y-2 rounded border border-border p-2'>
              <div className='flex gap-2'>
                <label className='w-1/3 space-y-1 text-sm'>
                  <span>種別</span>
                  <select
                    className={fieldClass}
                    value={credit.kind}
                    onChange={event => {
                      const kind = event.target.value as CatalogCredit['kind']
                      changeCredit(index, {
                        kind,
                        person_id: undefined,
                        role: kind === 'cast' ? '出演' : '',
                        character: ''
                      })
                    }}
                  >
                    <option value='cast'>キャスト</option>
                    <option value='staff'>スタッフ</option>
                    <option value='studio'>制作会社</option>
                  </select>
                </label>
                <label className='w-2/3 space-y-1 text-sm'>
                  <span>名前</span>
                  <input
                    className={fieldClass}
                    value={credit.name}
                    onChange={event =>
                      changeCredit(index, { name: event.target.value, person_id: undefined })
                    }
                  />
                </label>
              </div>
              {credit.kind === 'cast' ? (
                <label className='block space-y-1 text-sm'>
                  <span>キャラクター名</span>
                  <input
                    className={fieldClass}
                    value={credit.character}
                    onChange={event => changeCredit(index, { character: event.target.value })}
                  />
                </label>
              ) : (
                <label className='block space-y-1 text-sm'>
                  <span>役割</span>
                  <input
                    className={fieldClass}
                    value={credit.role}
                    onChange={event => changeCredit(index, { role: event.target.value })}
                  />
                </label>
              )}
              <details
                className='text-sm'
                onToggle={event => {
                  const isOpen = event.currentTarget.open
                  setLookupIndex(active => (isOpen ? index : active === index ? null : active))
                }}
              >
                <summary className='cursor-pointer'>同名の人物を区別する</summary>
                <label className='mt-1 block space-y-1'>
                  <span>識別名</span>
                  <input
                    className={fieldClass}
                    value={credit.disambiguation ?? ''}
                    onChange={event =>
                      changeCredit(index, {
                        disambiguation: event.target.value,
                        person_id: undefined
                      })
                    }
                  />
                </label>
                {lookupIndex === index && (
                  <PersonLookup
                    scope={credit.kind === 'studio' ? 'studios' : 'people'}
                    onSelect={person =>
                      changeCredit(index, {
                        name: person.name,
                        person_id: person.id,
                        disambiguation: person.disambiguation
                      })
                    }
                  />
                )}
              </details>
              <button
                type='button'
                className='text-sm text-red-500 underline'
                onClick={() => {
                  setLookupIndex(null)
                  setDraft({ ...draft, credits: draft.credits.filter((_, i) => index !== i) })
                }}
              >
                この行を削除
              </button>
            </div>
          ))}
          <div className='flex flex-wrap gap-2'>
            <button
              type='button'
              className='rounded border border-border px-3 py-1.5 text-sm'
              onClick={() => setDraft({ ...draft, credits: [...draft.credits, newCredit] })}
            >
              クレジットを追加
            </button>
            <button
              type='button'
              disabled={dirty}
              className='rounded border border-border px-3 py-1.5 text-sm disabled:opacity-50'
              onClick={() => void update(true)}
            >
              保存済みの説明文から補完
            </button>
            <button
              type='button'
              disabled={!dirty}
              className='rounded bg-primary px-3 py-1.5 text-sm text-primary-foreground disabled:opacity-50'
              onClick={() => void update(false)}
            >
              分類・クレジットを保存
            </button>
          </div>
        </fieldset>
      )}
    </details>
  )
}
