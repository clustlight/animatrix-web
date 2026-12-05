import { requestCatalog } from './catalog'

export const profileLinkLabels = {
  website: '公式サイト',
  agency: '所属事務所プロフィール',
  x: 'X',
  instagram: 'Instagram',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  bluesky: 'Bluesky'
} as const

export type ProfileLink = keyof typeof profileLinkLabels
export const profileLinkKeys = Object.keys(profileLinkLabels) as ProfileLink[]
type ProfileLinks = Partial<Record<ProfileLink, string>>

export type ProfileImage = {
  key?: string
  provider: 'commons' | 'manual'
  url: string
  source_url: string
  author?: string
  license: string
  license_url?: string
  restrictions?: string
  can_publish: boolean
}

export type CatalogProfileData = {
  wikidata_id: string
  links: ProfileLinks
  manual_links: ProfileLinks
  wikidata_links: ProfileLinks
  image?: ProfileImage
  image_candidate?: ProfileImage
  refresh_at?: string
  last_synced_at?: string
  sync_error?: 'entity_mismatch' | 'rate_limited' | 'unavailable'
}

export type WikidataCandidates = {
  candidates: { id: string; label: string; description: string }[]
  works: string[]
}

export type ProfileMutation = (
  path: string,
  method: 'PATCH' | 'POST' | 'DELETE',
  body: object | undefined,
  success: string
) => Promise<boolean>

export function changeProfile(path: string, method: 'PATCH' | 'POST' | 'DELETE', body?: object) {
  return requestCatalog<CatalogProfileData>(
    path,
    body === undefined
      ? { method }
      : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
  )
}
