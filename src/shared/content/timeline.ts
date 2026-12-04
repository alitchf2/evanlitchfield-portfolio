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

const monthOf = ({ year, month }: PartialDate) => year * 12 + month

/**
 * Oldest first, keeping the saved order wherever the dates allow it. Within a
 * month, entries with a day stay in day order, entries without a day can sit
 * anywhere, and entries with the same date keep their order. Does not modify
 * the input.
 */
export function orderTimeline<T extends { date: PartialDate }>(entries: readonly T[]): T[] {
  const months = new Map<number, T[]>()
  for (const entry of entries) {
    const key = monthOf(entry.date)
    months.set(key, [...(months.get(key) ?? []), entry])
  }
  return [...months.keys()]
    .sort((a, b) => a - b)
    .flatMap((key) => {
      const group = months.get(key)!
      // Entries with a day are sorted among the places they already hold.
      const dated = group
        .filter((entry) => entry.date.day !== undefined)
        .sort((a, b) => a.date.day! - b.date.day!)
      let next = 0
      return group.map((entry) => (entry.date.day === undefined ? entry : dated[next++]))
    })
}

/**
 * Whether an entry may be moved past another. Only entries without a day can be
 * moved, and only within their own month.
 */
export function canMovePast(moving: PartialDate, other: PartialDate): boolean {
  return moving.day === undefined && monthOf(moving) === monthOf(other)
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
