export const broadcastQuarters = [
  { slug: '1q', label: '1Q・冬' },
  { slug: '2q', label: '2Q・春' },
  { slug: '3q', label: '3Q・夏' },
  { slug: '4q', label: '4Q・秋' }
] as const

export type BroadcastQuarter = (typeof broadcastQuarters)[number]

export function getBroadcastQuarter(month: number): BroadcastQuarter | undefined {
  if (!Number.isInteger(month) || month < 1 || month > 12) return undefined
  return broadcastQuarters[Math.floor((month - 1) / 3)]
}

export function getBroadcastPath(year: number, quarter?: BroadcastQuarter) {
  return `/anime/${year}${quarter ? `/${quarter.slug}` : ''}`
}

export function getBroadcastTitle(year: number, quarter?: BroadcastQuarter) {
  return `${year}年${quarter ? ` ${quarter.label}` : ''}のアニメ`
}

export function getBroadcastSearchPeriod(keyword: string):
  | {
      year: number
      quarter?: BroadcastQuarter
    }
  | undefined {
  const query = keyword.normalize('NFKC').trim()
  const annual = /^([1-9]\d{3})\s*(?:年(?:\s*(?:の\s*)?アニメ)?|(?:の\s*)?アニメ)$/u.exec(query)
  if (annual) return { year: Number(annual[1]) }

  const quarterly =
    /^([1-9]\d{3})\s*(?:年\s*)?(?:の\s*)?(?:([1-4])\s*q|q\s*([1-4])|([冬春夏秋]))(?:\s*(?:の\s*)?アニメ)?$/iu.exec(
      query
    )
  if (!quarterly) return undefined

  const [, year, numberBeforeQ, numberAfterQ, seasonName] = quarterly
  const index = seasonName
    ? '冬春夏秋'.indexOf(seasonName)
    : Number(numberBeforeQ ?? numberAfterQ) - 1
  return { year: Number(year), quarter: broadcastQuarters[index] }
}

export function getBroadcastSearchPath(keyword: string) {
  const period = getBroadcastSearchPeriod(keyword)
  return period && getBroadcastPath(period.year, period.quarter)
}
