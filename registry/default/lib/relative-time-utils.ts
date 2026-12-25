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

const OFFSETLESS_ISO_DATETIME_RE =
  /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?$/
const CALENDAR_DATE_PREFIX_RE = /^(\d{4})-(\d{2})-(\d{2})(?:$|[T ])/

function isValidCalendarDate(
  year: number,
  month: number,
  day: number
): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  let maxDay = 31
  if (month === 2) {
    maxDay = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  } else if (month === 4 || month === 6 || month === 9 || month === 11) {
    maxDay = 30
  }
  return day <= maxDay
}

function normalizeIntlSpaces(value: string): string {
  return value.replace(/[\u00a0\u2009\u202f]/g, " ")
}

export function toRelativeDate(value: RelativeTimeInput): Date | null {
  if (typeof value === "string") {
    const trimmed = value.trim()
    const calendarMatch = CALENDAR_DATE_PREFIX_RE.exec(trimmed)
    if (calendarMatch) {
      const year = Number(calendarMatch[1])
      const month = Number(calendarMatch[2])
      const day = Number(calendarMatch[3])
      if (!isValidCalendarDate(year, month, day)) return null
    }
    const normalized = OFFSETLESS_ISO_DATETIME_RE.test(trimmed)
      ? `${trimmed.replace(" ", "T")}Z`
      : trimmed
    const date = new Date(normalized)
    return Number.isNaN(date.getTime()) ? null : date
  }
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
  return formatter.format(
    numeric === "auto" ? 0 : Math.trunc(seconds),
    "second"
  )
}

export function formatAbsoluteTime(
  date: Date,
  locale?: string,
  timeZone?: string
): string {
  const baseOptions: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  }
  const attempts: [string | undefined, string | undefined][] = [
    [locale, timeZone],
    [locale, "UTC"],
    ["en-US", timeZone],
    ["en-US", "UTC"],
  ]

  for (const [loc, tz] of attempts) {
    try {
      return normalizeIntlSpaces(
        new Intl.DateTimeFormat(loc, { ...baseOptions, timeZone: tz }).format(
          date
        )
      )
    } catch {
      // Try next fallback preserving whichever option is valid.
    }
  }

  return date.toISOString()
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
