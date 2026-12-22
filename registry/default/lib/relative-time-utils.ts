export type RelativeTimeInput = Date | string | number

export const DEFAULT_UPDATE_INTERVAL_MS = 60_000
export const SLOW_UPDATE_INTERVAL_MS = 60 * 60 * 1000
const DAY_MS = 24 * 60 * 60 * 1000

const RELATIVE_UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 365 * 24 * 60 * 60],
  ["month", 30 * 24 * 60 * 60],
  ["week", 7 * 24 * 60 * 60],
  ["day", 24 * 60 * 60],
  ["hour", 60 * 60],
  ["minute", 60],
]

function normalizeIntlSpaces(value: string): string {
  return value.replace(/[\u00a0\u2009\u202f]/g, " ")
}

export function toRelativeDate(value: RelativeTimeInput): Date | null {
  const date =
    value instanceof Date ? new Date(value.getTime()) : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatRelativeTime(
  date: Date,
  now: Date,
  locale?: string,
  numeric: Intl.RelativeTimeFormatNumeric = "auto"
): string {
  const seconds = (date.getTime() - now.getTime()) / 1000
  let formatter: Intl.RelativeTimeFormat
  try {
    formatter = new Intl.RelativeTimeFormat(locale, { numeric })
  } catch {
    formatter = new Intl.RelativeTimeFormat("en-US", { numeric })
  }

  for (const [unit, size] of RELATIVE_UNITS) {
    if (Math.abs(seconds) >= size) {
      return formatter.format(Math.trunc(seconds / size), unit)
    }
  }
  return formatter.format(0, "second")
}

export function formatAbsoluteTime(
  date: Date,
  locale?: string,
  timeZone?: string
): string {
  try {
    return normalizeIntlSpaces(
      new Intl.DateTimeFormat(locale, {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone,
      }).format(date)
    )
  } catch {
    return normalizeIntlSpaces(
      new Intl.DateTimeFormat("en-US", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "UTC",
      }).format(date)
    )
  }
}

export function resolveUpdateInterval(
  date: Date,
  now: Date,
  updateInterval?: number
): number | null {
  if (updateInterval !== undefined) {
    if (!Number.isFinite(updateInterval) || updateInterval <= 0) return null
    return updateInterval
  }
  const ageMs = Math.abs(now.getTime() - date.getTime())
  return ageMs >= DAY_MS ? SLOW_UPDATE_INTERVAL_MS : DEFAULT_UPDATE_INTERVAL_MS
}
