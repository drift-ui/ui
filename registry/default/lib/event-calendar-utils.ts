import {
  getZonedDateTimeParts,
  isValidTimeZone,
  makeZonedDate,
} from "@/registry/default/lib/snooze-picker-utils"

export type EventCalendarView = "month" | "week"

export type EventCalendarColor =
  | "default"
  | "primary"
  | "chart-1"
  | "chart-2"
  | "chart-3"
  | "chart-4"
  | "chart-5"
  | "destructive"
  | "warning"

export interface CalendarEvent {
  id: string
  title: string
  start: Date
  end: Date
  allDay?: boolean
  color?: EventCalendarColor
  description?: string
}

export interface EventCalendarSlot {
  start: Date
  end: Date
  allDay?: boolean
}

export interface CalendarDayParts {
  year: number
  month: number
  day: number
  weekday: number
  key: string
}

export interface CalendarGridDay extends CalendarDayParts {
  date: Date
  inCurrentMonth: boolean
  isToday: boolean
}

export interface SpanningEventSegment {
  event: CalendarEvent
  startCol: number
  span: number
  lane: number
  continuesBefore: boolean
  continuesAfter: boolean
}

export interface MonthWeekLayout {
  visibleSegments: SpanningEventSegment[]
  eventsByDay: CalendarEvent[][]
  hiddenCountByDay: number[]
}

export interface TimedEventSegmentInput {
  event: CalendarEvent
  startMinute: number
  endMinute: number
}

export interface PositionedTimedEvent {
  event: CalendarEvent
  startMinute: number
  endMinute: number
  column: number
  columns: number
  colSpan: number
  topPercent: number
  heightPercent: number
  leftPercent: number
  widthPercent: number
}

export interface WeekLayout {
  days: CalendarGridDay[]
  allDaySegments: SpanningEventSegment[]
  timedByDay: PositionedTimedEvent[][]
}

const MINUTES_PER_DAY = 24 * 60
const MIN_VISUAL_MINUTES = 24

// 2026-11-01 is a Sunday; adding 0..6 days yields Sun..Sat safely in UTC.
const SUNDAY_ANCHOR_UTC_MS = Date.UTC(2026, 10, 1, 12, 0, 0)

export function normalizeWeekStartsOn(
  weekStartsOn = 0
): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  if (!Number.isFinite(weekStartsOn)) return 0
  return (((Math.trunc(weekStartsOn) % 7) + 7) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6
}

export function normalizeMaxEventsPerDay(maxEventsPerDay = 3): number {
  if (!Number.isFinite(maxEventsPerDay) || maxEventsPerDay < 1) return 3
  return Math.floor(maxEventsPerDay)
}

export function formatDayKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, "0")}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
}

export function getDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
}

export function parseDayKey(
  key: string
): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2]) - 1
  const day = Number(match[3])
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  if (day > getDaysInMonth(year, month)) return null
  return { year, month, day }
}

export function toCalendarDayParts(
  date: Date,
  timeZone?: string
): CalendarDayParts {
  const parts = getZonedDateTimeParts(date, timeZone)
  return {
    year: parts.year,
    month: parts.month,
    day: parts.day,
    weekday: parts.weekday,
    key: formatDayKey(parts.year, parts.month, parts.day),
  }
}

export function addCalendarDaysToParts(
  parts: { year: number; month: number; day: number },
  delta: number
): CalendarDayParts {
  const utc = new Date(Date.UTC(parts.year, parts.month, parts.day + delta))
  const year = utc.getUTCFullYear()
  const month = utc.getUTCMonth()
  const day = utc.getUTCDate()
  return {
    year,
    month,
    day,
    weekday: utc.getUTCDay(),
    key: formatDayKey(year, month, day),
  }
}

export function addDaysInZone(
  date: Date,
  delta: number,
  timeZone?: string
): Date {
  const parts = toCalendarDayParts(date, timeZone)
  const next = addCalendarDaysToParts(parts, delta)
  return makeZonedDate(next.year, next.month, next.day, 0, 0, 0, timeZone)
}

export function addMonthsInZone(
  date: Date,
  delta: number,
  timeZone?: string
): Date {
  const parts = toCalendarDayParts(date, timeZone)
  const targetFirst = new Date(Date.UTC(parts.year, parts.month + delta, 1))
  const targetYear = targetFirst.getUTCFullYear()
  const targetMonth = targetFirst.getUTCMonth()
  const daysInTargetMonth = getDaysInMonth(targetYear, targetMonth)
  const clampedDay = Math.min(parts.day, daysInTargetMonth)
  return makeZonedDate(targetYear, targetMonth, clampedDay, 0, 0, 0, timeZone)
}

export function startOfWeekInZone(
  date: Date,
  weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0,
  timeZone?: string
): Date {
  const parts = toCalendarDayParts(date, timeZone)
  const startDay = normalizeWeekStartsOn(weekStartsOn)
  const diff = (parts.weekday - startDay + 7) % 7
  const next = addCalendarDaysToParts(parts, -diff)
  return makeZonedDate(next.year, next.month, next.day, 0, 0, 0, timeZone)
}

function daysBetweenParts(
  a: { year: number; month: number; day: number },
  b: { year: number; month: number; day: number }
): number {
  const utcA = Date.UTC(a.year, a.month, a.day)
  const utcB = Date.UTC(b.year, b.month, b.day)
  return Math.round((utcB - utcA) / 86_400_000)
}

function getEventDayBounds(
  event: CalendarEvent,
  timeZone?: string
): {
  startKey: string
  endKey: string
  origEndKey: string
  effectiveEnd: Date
} {
  const startTime = event.start.getTime()
  const effectiveEnd = event.end.getTime() > startTime ? event.end : event.start
  const inclusiveMoment =
    effectiveEnd.getTime() > startTime
      ? new Date(effectiveEnd.getTime() - 1)
      : event.start
  return {
    startKey: toCalendarDayParts(event.start, timeZone).key,
    endKey: toCalendarDayParts(inclusiveMoment, timeZone).key,
    origEndKey: toCalendarDayParts(effectiveEnd, timeZone).key,
    effectiveEnd,
  }
}

export function buildMonthGrid(
  anchorDate: Date,
  weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0,
  timeZone?: string,
  today: Date = new Date()
): CalendarGridDay[][] {
  const anchor = toCalendarDayParts(anchorDate, timeZone)
  const todayKey = toCalendarDayParts(today, timeZone).key
  const firstOfMonth = makeZonedDate(
    anchor.year,
    anchor.month,
    1,
    0,
    0,
    0,
    timeZone
  )
  const daysInMonth = new Date(
    Date.UTC(anchor.year, anchor.month + 1, 0)
  ).getUTCDate()
  const lastOfMonthParts = {
    year: anchor.year,
    month: anchor.month,
    day: daysInMonth,
  }
  const gridStartParts = toCalendarDayParts(
    startOfWeekInZone(firstOfMonth, weekStartsOn, timeZone),
    timeZone
  )
  const lastStartDiff = daysBetweenParts(gridStartParts, lastOfMonthParts)
  const totalWeeks = Math.floor(lastStartDiff / 7) + 1

  const weeks: CalendarGridDay[][] = []
  for (let weekIndex = 0; weekIndex < totalWeeks; weekIndex++) {
    const row: CalendarGridDay[] = []
    for (let col = 0; col < 7; col++) {
      const parts = addCalendarDaysToParts(gridStartParts, weekIndex * 7 + col)
      const date = makeZonedDate(
        parts.year,
        parts.month,
        parts.day,
        0,
        0,
        0,
        timeZone
      )
      row.push({
        ...parts,
        date,
        inCurrentMonth:
          parts.year === anchor.year && parts.month === anchor.month,
        isToday: parts.key === todayKey,
      })
    }
    weeks.push(row)
  }
  return weeks
}

export function buildWeekDays(
  anchorDate: Date,
  weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0,
  timeZone?: string,
  today: Date = new Date()
): CalendarGridDay[] {
  const weekStartParts = toCalendarDayParts(
    startOfWeekInZone(anchorDate, weekStartsOn, timeZone),
    timeZone
  )
  const anchor = toCalendarDayParts(anchorDate, timeZone)
  const todayKey = toCalendarDayParts(today, timeZone).key

  const days: CalendarGridDay[] = []
  for (let col = 0; col < 7; col++) {
    const parts = addCalendarDaysToParts(weekStartParts, col)
    days.push({
      ...parts,
      date: makeZonedDate(
        parts.year,
        parts.month,
        parts.day,
        0,
        0,
        0,
        timeZone
      ),
      inCurrentMonth:
        parts.month === anchor.month && parts.year === anchor.year,
      isToday: parts.key === todayKey,
    })
  }
  return days
}

/**
 * Pack events for a 7-day row so multi-day events span horizontally in lanes
 * and excess events per day collapse into `hiddenCountByDay`.
 */
export function layoutWeekSpanEvents(
  weekDays: CalendarGridDay[],
  events: CalendarEvent[],
  maxVisibleRows = 3,
  timeZone?: string
): MonthWeekLayout {
  const eventsByDay: CalendarEvent[][] = Array.from({ length: 7 }, () => [])
  if (weekDays.length !== 7) {
    return {
      visibleSegments: [],
      eventsByDay,
      hiddenCountByDay: Array(7).fill(0),
    }
  }

  const weekStartKey = weekDays[0]!.key
  const weekEndKey = weekDays[6]!.key
  const dayIndexByKey = new Map(weekDays.map((d, index) => [d.key, index]))

  type PendingSegment = {
    event: CalendarEvent
    startCol: number
    endCol: number
    span: number
    continuesBefore: boolean
    continuesAfter: boolean
  }

  const overlapping: PendingSegment[] = []

  for (const event of events) {
    const bounds = getEventDayBounds(event, timeZone)
    if (bounds.endKey < weekStartKey || bounds.startKey > weekEndKey) continue

    const continuesBefore = bounds.startKey < weekStartKey
    const continuesAfter = bounds.endKey > weekEndKey
    const startCol = continuesBefore
      ? 0
      : (dayIndexByKey.get(bounds.startKey) ?? 0)
    const endCol = continuesAfter ? 6 : (dayIndexByKey.get(bounds.endKey) ?? 6)
    const clampedEnd = Math.max(startCol, endCol)

    overlapping.push({
      event,
      startCol,
      endCol: clampedEnd,
      span: clampedEnd - startCol + 1,
      continuesBefore,
      continuesAfter,
    })

    for (let col = startCol; col <= clampedEnd; col++) {
      eventsByDay[col]!.push(event)
    }
  }

  for (const dayList of eventsByDay) {
    dayList.sort(
      (a, b) =>
        a.start.getTime() - b.start.getTime() ||
        a.title.localeCompare(b.title) ||
        a.id.localeCompare(b.id)
    )
  }

  overlapping.sort(
    (a, b) =>
      a.startCol - b.startCol ||
      b.span - a.span ||
      a.event.start.getTime() - b.event.start.getTime() ||
      a.event.title.localeCompare(b.event.title) ||
      a.event.id.localeCompare(b.event.id)
  )

  const lanes: boolean[][] = []
  const visibleSegments: SpanningEventSegment[] = []
  const visibleCountByDay = Array(7).fill(0)

  for (const seg of overlapping) {
    let laneIndex = 0
    while (laneIndex < lanes.length) {
      let conflict = false
      for (let col = seg.startCol; col <= seg.endCol; col++) {
        if (lanes[laneIndex]![col]) {
          conflict = true
          break
        }
      }
      if (!conflict) break
      laneIndex++
    }

    if (laneIndex === lanes.length) {
      lanes.push(Array(7).fill(false))
    }
    for (let col = seg.startCol; col <= seg.endCol; col++) {
      lanes[laneIndex]![col] = true
    }

    if (laneIndex < maxVisibleRows) {
      visibleSegments.push({
        event: seg.event,
        startCol: seg.startCol,
        span: seg.span,
        lane: laneIndex,
        continuesBefore: seg.continuesBefore,
        continuesAfter: seg.continuesAfter,
      })
      for (let col = seg.startCol; col <= seg.endCol; col++) {
        visibleCountByDay[col]++
      }
    }
  }

  const hiddenCountByDay = eventsByDay.map((list, col) =>
    Math.max(0, list.length - visibleCountByDay[col])
  )

  return { visibleSegments, eventsByDay, hiddenCountByDay }
}

/**
 * Lay out same-day timed events into non-overlapping side-by-side columns.
 * Connected overlap clusters determine total columns; each event expands across
 * unoccupied adjacent columns to its right.
 */
export function layoutOverlappingEvents(
  segments: TimedEventSegmentInput[]
): PositionedTimedEvent[] {
  if (segments.length === 0) return []

  const normalized = segments
    .map((seg) => {
      const startMinute = Math.max(
        0,
        Math.min(MINUTES_PER_DAY - 1, Math.round(seg.startMinute))
      )
      const rawEnd = Math.max(
        startMinute,
        Math.min(MINUTES_PER_DAY, Math.round(seg.endMinute))
      )
      const collisionEnd = Math.min(
        MINUTES_PER_DAY,
        Math.max(rawEnd, startMinute + MIN_VISUAL_MINUTES)
      )
      return {
        event: seg.event,
        startMinute,
        endMinute: rawEnd,
        collisionEnd,
      }
    })
    .sort(
      (a, b) =>
        a.startMinute - b.startMinute ||
        b.collisionEnd - b.startMinute - (a.collisionEnd - a.startMinute) ||
        a.event.title.localeCompare(b.event.title) ||
        a.event.id.localeCompare(b.event.id)
    )

  type ClusterItem = (typeof normalized)[number] & { column: number }
  const clusters: ClusterItem[][] = []
  let currentCluster: (typeof normalized)[number][] = []
  let clusterEnd = -1

  for (const seg of normalized) {
    if (currentCluster.length === 0 || seg.startMinute < clusterEnd) {
      currentCluster.push(seg)
      clusterEnd = Math.max(clusterEnd, seg.collisionEnd)
    } else {
      clusters.push(packClusterColumns(currentCluster))
      currentCluster = [seg]
      clusterEnd = seg.collisionEnd
    }
  }
  if (currentCluster.length > 0) {
    clusters.push(packClusterColumns(currentCluster))
  }

  const results: PositionedTimedEvent[] = []
  for (const cluster of clusters) {
    const columns =
      cluster.reduce((maxCol, item) => Math.max(maxCol, item.column), 0) + 1

    for (const item of cluster) {
      let colSpan = 1
      for (let nextCol = item.column + 1; nextCol < columns; nextCol++) {
        const blocked = cluster.some(
          (other) =>
            other.column === nextCol &&
            other.startMinute < item.collisionEnd &&
            item.startMinute < other.collisionEnd
        )
        if (blocked) break
        colSpan++
      }

      const topPercent = (item.startMinute / MINUTES_PER_DAY) * 100
      const visualMinutes = Math.max(
        item.endMinute - item.startMinute,
        MIN_VISUAL_MINUTES
      )
      const heightPercent = Math.min(
        100 - topPercent,
        (visualMinutes / MINUTES_PER_DAY) * 100
      )

      results.push({
        event: item.event,
        startMinute: item.startMinute,
        endMinute: item.endMinute,
        column: item.column,
        columns,
        colSpan,
        topPercent,
        heightPercent,
        leftPercent: (item.column / columns) * 100,
        widthPercent: (colSpan / columns) * 100,
      })
    }
  }

  return results
}

function packClusterColumns<
  T extends { startMinute: number; collisionEnd: number },
>(cluster: T[]): (T & { column: number })[] {
  const columnEnds: number[] = []
  return cluster.map((item) => {
    let assigned = -1
    for (let col = 0; col < columnEnds.length; col++) {
      if (columnEnds[col]! <= item.startMinute) {
        assigned = col
        break
      }
    }
    if (assigned === -1) {
      assigned = columnEnds.length
      columnEnds.push(item.collisionEnd)
    } else {
      columnEnds[assigned] = item.collisionEnd
    }
    return { ...item, column: assigned }
  })
}

export function layoutWeekEvents(
  anchorDate: Date,
  events: CalendarEvent[],
  weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6 = 0,
  timeZone?: string,
  today: Date = new Date()
): WeekLayout {
  const days = buildWeekDays(anchorDate, weekStartsOn, timeZone, today)
  const allDayEvents: CalendarEvent[] = []
  const timedBuckets: TimedEventSegmentInput[][] = Array.from(
    { length: 7 },
    () => []
  )

  for (const event of events) {
    if (event.allDay) {
      allDayEvents.push(event)
      continue
    }

    const bounds = getEventDayBounds(event, timeZone)
    const startParts = getZonedDateTimeParts(event.start, timeZone)
    const endParts = getZonedDateTimeParts(bounds.effectiveEnd, timeZone)

    for (let dayIdx = 0; dayIdx < days.length; dayIdx++) {
      const day = days[dayIdx]!
      if (bounds.endKey < day.key || bounds.startKey > day.key) continue

      const startMinute =
        bounds.startKey === day.key
          ? startParts.hour * 60 + startParts.minute
          : 0
      const endMinute =
        bounds.origEndKey > day.key
          ? MINUTES_PER_DAY
          : bounds.origEndKey === day.key
            ? endParts.hour * 60 + endParts.minute
            : MINUTES_PER_DAY

      timedBuckets[dayIdx]!.push({ event, startMinute, endMinute })
    }
  }

  const { visibleSegments: allDaySegments } = layoutWeekSpanEvents(
    days,
    allDayEvents,
    Math.max(1, allDayEvents.length),
    timeZone
  )

  return {
    days,
    allDaySegments,
    timedByDay: timedBuckets.map((bucket) => layoutOverlappingEvents(bucket)),
  }
}

function getSafeTimeZone(timeZone?: string): string | undefined {
  return isValidTimeZone(timeZone) ? timeZone : undefined
}

function normalizeIntlSpaces(text: string): string {
  return text.replace(/[\u00A0\u2009\u202F]/g, " ")
}

export function formatWeekdayLabel(
  weekdayIndex: number,
  locale = "en-US"
): string {
  const date = new Date(SUNDAY_ANCHOR_UTC_MS + weekdayIndex * 86_400_000)
  return normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      weekday: "short",
      timeZone: "UTC",
    }).format(date)
  )
}

export function formatHourLabel(
  hour: number,
  locale = "en-US",
  hourCycle?: 12 | 24
): string {
  const date = new Date(Date.UTC(2026, 0, 1, hour, 0, 0))
  return normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      hour: hourCycle === 24 ? "2-digit" : "numeric",
      minute: hourCycle === 24 ? "2-digit" : undefined,
      hour12: hourCycle ? hourCycle === 12 : undefined,
      timeZone: "UTC",
    }).format(date)
  )
}

export function formatPeriodLabel(
  anchorDate: Date,
  view: EventCalendarView,
  weekDays: CalendarGridDay[],
  locale = "en-US",
  timeZone?: string
): string {
  const tz = getSafeTimeZone(timeZone)
  if (view === "month" || weekDays.length !== 7) {
    return normalizeIntlSpaces(
      new Intl.DateTimeFormat(locale, {
        month: "long",
        year: "numeric",
        timeZone: tz,
      }).format(anchorDate)
    )
  }

  return normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: tz,
    }).formatRange(weekDays[0]!.date, weekDays[6]!.date)
  )
}

export function formatDayAccessibleLabel(
  day: CalendarGridDay,
  eventCount: number,
  locale = "en-US",
  timeZone?: string
): string {
  const tz = getSafeTimeZone(timeZone)
  const dateText = normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
      timeZone: tz,
    }).format(day.date)
  )
  const eventSuffix =
    eventCount === 0
      ? "no events"
      : eventCount === 1
        ? "1 event"
        : `${eventCount} events`
  return `${dateText}, ${eventSuffix}`
}

export function formatSlotAccessibleLabel(
  day: CalendarGridDay,
  hour: number,
  locale = "en-US",
  hourCycle?: 12 | 24,
  timeZone?: string
): string {
  const tz = getSafeTimeZone(timeZone)
  const slotStart = makeZonedDate(day.year, day.month, day.day, hour, 0, 0, tz)
  const dayText = normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      weekday: "long",
      month: "short",
      day: "numeric",
      timeZone: tz,
    }).format(slotStart)
  )
  const timeText = normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      hour12: hourCycle ? hourCycle === 12 : undefined,
      timeZone: tz,
    }).format(slotStart)
  )
  return `${dayText}, ${timeText}`
}

export function formatEventTimeLabel(
  event: CalendarEvent,
  locale = "en-US",
  hourCycle?: 12 | 24,
  timeZone?: string
): string {
  if (event.allDay) return "All day"
  const tz = getSafeTimeZone(timeZone)
  return normalizeIntlSpaces(
    new Intl.DateTimeFormat(locale, {
      hour: "numeric",
      minute: "2-digit",
      hour12: hourCycle ? hourCycle === 12 : undefined,
      timeZone: tz,
    }).format(event.start)
  )
}
