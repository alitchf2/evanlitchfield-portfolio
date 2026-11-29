export interface PartialDate {
  year: number
  /** 1-12 */
  month: number
  day?: number
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

export function isRealDate({ year, month, day }: PartialDate): boolean {
  if (month < 1 || month > 12) return false
  return day === undefined || (day >= 1 && day <= new Date(Date.UTC(year, month, 0)).getUTCDate())
}

/** Dates without a day sort at the start of their month. */
export function compareDates(a: PartialDate, b: PartialDate): number {
  return a.year - b.year || a.month - b.month || (a.day ?? 0) - (b.day ?? 0)
}

/** Oldest first. Does not modify the input; ties keep their order. */
export function sortTimeline<T extends { date: PartialDate }>(entries: readonly T[]): T[] {
  return [...entries].sort((a, b) => compareDates(a.date, b.date))
}

export function formatDate({ year, month, day }: PartialDate): string {
  const name = MONTHS[month - 1]
  return day === undefined ? `${name} ${year}` : `${name} ${day}, ${year}`
}

/** A month without a day counts as upcoming only while the whole month is ahead. */
export function isUpcoming(date: PartialDate, today: Date): boolean {
  const now = { year: today.getFullYear(), month: today.getMonth() + 1, day: today.getDate() }
  if (date.day === undefined) {
    return date.year > now.year || (date.year === now.year && date.month > now.month)
  }
  return compareDates(date, now) > 0
}
