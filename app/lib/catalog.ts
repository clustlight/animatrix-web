import { getApiBaseUrl } from './config'

export const mediaFormats = {
  tv: 'TVアニメ',
  movie: '劇場版',
  ova: 'OVA',
  ona: '配信アニメ（ONA）',
  special: '特別編'
}

export const sourceTypes = {
  original: 'オリジナル',
  manga: '漫画',
  novel: '小説',
  game: 'ゲーム',
  other: 'その他'
}

export const catalogFilterKeys = [
  'genre',
  'tag',
  'format',
  'source',
  'person',
  'role',
  'tid'
] as const

export const hasMissingTIDFilter = (params: URLSearchParams) => params.get('tid') === 'missing'

export const hasCatalogFilters = (params: URLSearchParams) =>
  catalogFilterKeys.some(key => params.getAll(key).some(Boolean))

export type CatalogLabel = { id: number; name: string }
export type CatalogPerson = {
  id: number
  kind: 'person' | 'studio'
  name: string
  disambiguation: string
  reading?: string
  aliases?: string[]
}

export function catalogPersonPath(id: string | number, kind: CatalogPerson['kind']) {
  return `/${kind === 'studio' ? 'studios' : 'people'}/${encodeURIComponent(id)}`
}

export type CatalogCredit = {
  person_id?: number
  kind: 'staff' | 'cast' | 'studio'
  name: string
  role: string
  character: string
  disambiguation?: string
}

export type CatalogMetadata = {
  media_format: string
  source_type: string
  genres: CatalogLabel[]
  tags: CatalogLabel[]
  credits: CatalogCredit[]
  credit_images?: Record<number, string>
}

export type CatalogChanges = Partial<
  Pick<CatalogMetadata, 'media_format' | 'source_type' | 'credits'> & {
    genres: string[]
    tags: string[]
  }
>

export type CatalogFacets = {
  genres: CatalogLabel[]
  tags: CatalogLabel[]
  roles: string[]
}

export type CatalogMatch = {
  series_id: string
  series_title: string
  season_id: string
  season_title: string
  year: number
  month: number
  thumbnail_url: string
  credits?: CatalogCredit[]
}

export type CatalogPage = { items: CatalogMatch[]; next_offset: number | null }

export function catalogSeasonPath(seasonId: string) {
  return `/seasons/${encodeURIComponent(seasonId)}`
}

export async function requestCatalog<T>(path: string, options?: RequestInit): Promise<T> {
  const api = await getApiBaseUrl()
  const response = await fetch(`${api}/v1/catalog${path}`, options)
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

export function importSeasonCatalog(seasonId: string, tid = 0, category = 0) {
  return requestCatalog<CatalogMetadata>(`${catalogSeasonPath(seasonId)}/import`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tid, category })
  })
}
