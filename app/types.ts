export interface Episode {
  episode_id: string
  title: string
  description: string
  episode_number: number
  duration: number
  duration_string: string
  timestamp: string
  format_id: string
  width: number
  height: number
  dynamic_range: string
  video_url: string
  thumbnail_url: string
}

export interface Season {
  series_id: string
  season_id: string
  season_title: string
  season_title_yomi: string
  season_title_en: string
  season_short_title: string
  season_number: number
  shoboi_tid: number
  description: string
  first_year: number
  first_month: number
  first_end_year: number
  first_end_month: number
  thumbnail_url: string
  episodes?: Episode[]
}

export interface Series {
  series_id: string
  title: string
  title_yomi: string
  title_en: string
  aliases?: string[]
  description: string
  thumbnail_url: string
  portrait_url: string
  seasons?: Season[]
}

export type SeriesTitles = Pick<Series, 'title' | 'title_yomi' | 'title_en' | 'aliases'>

export type SeasonMetadata = Pick<
  Season,
  | 'season_title'
  | 'season_title_yomi'
  | 'season_title_en'
  | 'season_short_title'
  | 'season_number'
  | 'shoboi_tid'
  | 'description'
  | 'first_year'
  | 'first_month'
  | 'first_end_year'
  | 'first_end_month'
>
