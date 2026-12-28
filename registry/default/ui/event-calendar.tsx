"use client"

import * as React from "react"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import {
  addCalendarDaysToParts,
  addDaysInZone,
  addMonthsInZone,
  buildMonthGrid,
  formatDayAccessibleLabel,
  formatEventTimeLabel,
  formatHourLabel,
  formatPeriodLabel,
  formatSlotAccessibleLabel,
  formatWeekdayLabel,
  layoutWeekEvents,
  layoutWeekSpanEvents,
  normalizeMaxEventsPerDay,
  normalizeWeekStartsOn,
  startOfWeekInZone,
  toCalendarDayParts,
  type CalendarEvent,
  type CalendarGridDay,
  type EventCalendarColor,
  type EventCalendarSlot,
  type EventCalendarView,
} from "@/registry/default/lib/event-calendar-utils"
import { makeZonedDate } from "@/registry/default/lib/snooze-picker-utils"
import { cn } from "@/registry/default/lib/utils"
import { Button } from "@/registry/default/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/registry/default/ui/popover"

export type {
  CalendarEvent,
  EventCalendarColor,
  EventCalendarSlot,
  EventCalendarView,
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour)
const HOUR_HEIGHT_PX = 48
const DEFAULT_WEEK_SCROLL_HOUR = 8

const EVENT_COLOR_CLASSES: Record<EventCalendarColor, string> = {
  default:
    "border-border bg-secondary text-secondary-foreground hover:bg-secondary/80",
  primary:
    "border-primary/30 bg-primary/15 text-foreground hover:bg-primary/25",
  "chart-1":
    "border-chart-1/40 bg-chart-1/15 text-foreground hover:bg-chart-1/25",
  "chart-2":
    "border-chart-2/40 bg-chart-2/15 text-foreground hover:bg-chart-2/25",
  "chart-3":
    "border-chart-3/40 bg-chart-3/15 text-foreground hover:bg-chart-3/25",
  "chart-4":
    "border-chart-4/40 bg-chart-4/15 text-foreground hover:bg-chart-4/25",
  "chart-5":
    "border-chart-5/40 bg-chart-5/15 text-foreground hover:bg-chart-5/25",
  destructive:
    "border-destructive/40 bg-destructive/15 text-foreground hover:bg-destructive/25",
  warning:
    "border-warning/40 bg-warning/15 text-foreground hover:bg-warning/25",
}

function getEventColorClass(color?: EventCalendarColor): string {
  if (color && Object.hasOwn(EVENT_COLOR_CLASSES, color)) {
    return EVENT_COLOR_CLASSES[color]
  }
  return EVENT_COLOR_CLASSES.primary
}

function subscribeToMidnight(callback: () => void) {
  let timerId: ReturnType<typeof setTimeout> | undefined
  function scheduleMidnightUpdate() {
    const now = new Date()
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      50
    )
    const msUntilMidnight = Math.max(
      1000,
      nextMidnight.getTime() - now.getTime()
    )
    timerId = setTimeout(() => {
      callback()
      scheduleMidnightUpdate()
    }, msUntilMidnight)
  }
  scheduleMidnightUpdate()
  return () => {
    if (timerId) clearTimeout(timerId)
  }
}

function getTodaySnapshot(): string {
  const now = new Date()
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`
}

function getServerTodaySnapshot(): string {
  return ""
}

export interface EventCalendarProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  events?: CalendarEvent[]
  view?: EventCalendarView
  defaultView?: EventCalendarView
  onViewChange?: (view: EventCalendarView) => void
  date?: Date
  defaultDate?: Date
  onDateChange?: (date: Date) => void
  today?: Date
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6
  timeZone?: string
  locale?: string
  hourCycle?: 12 | 24
  maxEventsPerDay?: number
  onEventClick?: (event: CalendarEvent) => void
  onSlotSelect?: (slot: EventCalendarSlot) => void
  "aria-label"?: string
}

function EventCalendar({
  events = [],
  view: controlledView,
  defaultView = "month",
  onViewChange,
  date: controlledDate,
  defaultDate,
  onDateChange,
  today,
  weekStartsOn = 0,
  timeZone,
  locale = "en-US",
  hourCycle,
  maxEventsPerDay = 3,
  onEventClick,
  onSlotSelect,
  "aria-label": ariaLabel = "Event calendar",
  className,
  ...props
}: EventCalendarProps) {
  const midnightKey = React.useSyncExternalStore(
    subscribeToMidnight,
    getTodaySnapshot,
    getServerTodaySnapshot
  )

  const activeToday = React.useMemo(() => {
    if (today) return today
    if (midnightKey) return new Date()
    return defaultDate ?? new Date()
  }, [today, midnightKey, defaultDate])
  const normalizedWeekStart = normalizeWeekStartsOn(weekStartsOn)
  const normalizedMaxEvents = normalizeMaxEventsPerDay(maxEventsPerDay)

  const { value: currentView, setValue: setCurrentView } =
    useControllableState<EventCalendarView>({
      value: controlledView,
      defaultValue: defaultView,
      onChange: onViewChange,
    })

  const { value: anchorDate, setValue: setAnchorDate } =
    useControllableState<Date>({
      value: controlledDate,
      defaultValue: defaultDate ?? activeToday,
      onChange: onDateChange,
    })

  const anchorTime = anchorDate.getTime()
  const anchorDayParts = React.useMemo(
    () => toCalendarDayParts(new Date(anchorTime), timeZone),
    [anchorTime, timeZone]
  )

  const [focusedDayKey, setFocusedDayKey] = React.useState<string>(
    () => anchorDayParts.key
  )
  const [focusedHour, setFocusedHour] = React.useState<number>(
    DEFAULT_WEEK_SCROLL_HOUR
  )
  const [openMoreKey, setOpenMoreKey] = React.useState<string | null>(null)

  const gridRef = React.useRef<HTMLDivElement>(null)
  const weekScrollRef = React.useRef<HTMLDivElement>(null)
  const pendingFocusSelectorRef = React.useRef<string | null>(null)
  const didInitialWeekScrollRef = React.useRef(false)

  const monthWeeks = React.useMemo(
    () =>
      buildMonthGrid(
        new Date(anchorTime),
        normalizedWeekStart,
        timeZone,
        activeToday
      ),
    [anchorTime, normalizedWeekStart, timeZone, activeToday]
  )

  const monthLayouts = React.useMemo(
    () =>
      monthWeeks.map((weekDays) =>
        layoutWeekSpanEvents(weekDays, events, normalizedMaxEvents, timeZone)
      ),
    [monthWeeks, events, normalizedMaxEvents, timeZone]
  )

  const weekLayout = React.useMemo(
    () =>
      layoutWeekEvents(
        new Date(anchorTime),
        events,
        normalizedWeekStart,
        timeZone,
        activeToday
      ),
    [anchorTime, events, normalizedWeekStart, timeZone, activeToday]
  )

  const weekdayHeaders = React.useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const weekdayIndex = (normalizedWeekStart + i) % 7
        return {
          index: weekdayIndex,
          label: formatWeekdayLabel(weekdayIndex, locale),
        }
      }),
    [normalizedWeekStart, locale]
  )

  const periodLabel = React.useMemo(
    () =>
      formatPeriodLabel(
        new Date(anchorTime),
        currentView,
        weekLayout.days,
        locale,
        timeZone
      ),
    [anchorTime, currentView, weekLayout.days, locale, timeZone]
  )

  const visibleMonthKeys = React.useMemo(() => {
    const keys = new Set<string>()
    for (const week of monthWeeks) {
      for (const day of week) keys.add(day.key)
    }
    return keys
  }, [monthWeeks])

  const activeMonthFocusKey = visibleMonthKeys.has(focusedDayKey)
    ? focusedDayKey
    : anchorDayParts.key

  const visibleWeekKeys = React.useMemo(
    () => new Set(weekLayout.days.map((d) => d.key)),
    [weekLayout.days]
  )
  const activeWeekFocusKey = visibleWeekKeys.has(focusedDayKey)
    ? focusedDayKey
    : weekLayout.days[0]!.key

  React.useEffect(() => {
    const selector = pendingFocusSelectorRef.current
    if (!selector) return
    pendingFocusSelectorRef.current = null
    const target = gridRef.current?.querySelector<HTMLElement>(selector)
    target?.focus()
  }, [anchorTime, currentView, focusedDayKey, focusedHour])

  React.useEffect(() => {
    if (currentView !== "week" || didInitialWeekScrollRef.current) return
    didInitialWeekScrollRef.current = true
    const container = weekScrollRef.current
    if (container && typeof container.scrollTop === "number") {
      container.scrollTop = DEFAULT_WEEK_SCROLL_HOUR * HOUR_HEIGHT_PX
    }
  }, [currentView])

  function focusGridCell(selector: string) {
    const target = gridRef.current?.querySelector<HTMLElement>(selector)
    if (target) {
      target.focus()
    } else {
      pendingFocusSelectorRef.current = selector
    }
  }

  function navigatePeriod(direction: -1 | 1) {
    setOpenMoreKey(null)
    const current = new Date(anchorTime)
    const next =
      currentView === "month"
        ? addMonthsInZone(current, direction, timeZone)
        : addDaysInZone(current, direction * 7, timeZone)
    setAnchorDate(next)
    setFocusedDayKey(toCalendarDayParts(next, timeZone).key)
  }

  function jumpToToday() {
    setOpenMoreKey(null)
    const now = today ?? new Date()
    setAnchorDate(now)
    setFocusedDayKey(toCalendarDayParts(now, timeZone).key)
  }

  function selectDaySlot(day: CalendarGridDay) {
    const nextDay = addCalendarDaysToParts(day, 1)
    onSlotSelect?.({
      start: day.date,
      end: makeZonedDate(
        nextDay.year,
        nextDay.month,
        nextDay.day,
        0,
        0,
        0,
        timeZone
      ),
      allDay: true,
    })
  }

  function selectHourSlot(day: CalendarGridDay, hour: number) {
    const start = makeZonedDate(
      day.year,
      day.month,
      day.day,
      hour,
      0,
      0,
      timeZone
    )
    const end =
      hour < 23
        ? makeZonedDate(day.year, day.month, day.day, hour + 1, 0, 0, timeZone)
        : addDaysInZone(day.date, 1, timeZone)
    onSlotSelect?.({ start, end })
  }

  function handleMonthCellKeyDown(
    event: React.KeyboardEvent<HTMLDivElement>,
    day: CalendarGridDay
  ) {
    if (event.target !== event.currentTarget) return

    let nextDay: CalendarDayPartsLike | null = null

    switch (event.key) {
      case "ArrowLeft":
        nextDay = addCalendarDaysToParts(day, -1)
        break
      case "ArrowRight":
        nextDay = addCalendarDaysToParts(day, 1)
        break
      case "ArrowUp":
        nextDay = addCalendarDaysToParts(day, -7)
        break
      case "ArrowDown":
        nextDay = addCalendarDaysToParts(day, 7)
        break
      case "Home": {
        const weekStart = toCalendarDayParts(
          startOfWeekInZone(day.date, normalizedWeekStart, timeZone),
          timeZone
        )
        nextDay = weekStart
        break
      }
      case "End": {
        const weekStart = toCalendarDayParts(
          startOfWeekInZone(day.date, normalizedWeekStart, timeZone),
          timeZone
        )
        nextDay = addCalendarDaysToParts(weekStart, 6)
        break
      }
      case "PageUp": {
        const prevMonth = addMonthsInZone(day.date, -1, timeZone)
        nextDay = toCalendarDayParts(prevMonth, timeZone)
        break
      }
      case "PageDown": {
        const nextMonth = addMonthsInZone(day.date, 1, timeZone)
        nextDay = toCalendarDayParts(nextMonth, timeZone)
        break
      }
      case "Enter":
      case " ":
        event.preventDefault()
        setFocusedDayKey(day.key)
        selectDaySlot(day)
        return
      default:
        return
    }

    event.preventDefault()
    setFocusedDayKey(nextDay.key)
    if (
      !visibleMonthKeys.has(nextDay.key) ||
      event.key === "PageUp" ||
      event.key === "PageDown"
    ) {
      setAnchorDate(
        makeZonedDate(
          nextDay.year,
          nextDay.month,
          nextDay.day,
          0,
          0,
          0,
          timeZone
        )
      )
      pendingFocusSelectorRef.current = `[data-day-key="${nextDay.key}"]`
    } else {
      focusGridCell(`[data-day-key="${nextDay.key}"]`)
    }
  }

  function handleWeekSlotKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    day: CalendarGridDay,
    hour: number
  ) {
    let nextDayParts: CalendarDayPartsLike = day
    let nextHour = hour

    switch (event.key) {
      case "ArrowLeft":
        nextDayParts = addCalendarDaysToParts(day, -1)
        break
      case "ArrowRight":
        nextDayParts = addCalendarDaysToParts(day, 1)
        break
      case "ArrowUp":
        nextHour = Math.max(0, hour - 1)
        break
      case "ArrowDown":
        nextHour = Math.min(23, hour + 1)
        break
      case "Home":
        nextDayParts = weekLayout.days[0]!
        break
      case "End":
        nextDayParts = weekLayout.days[6]!
        break
      case "PageUp":
        nextDayParts = toCalendarDayParts(
          addDaysInZone(day.date, -7, timeZone),
          timeZone
        )
        break
      case "PageDown":
        nextDayParts = toCalendarDayParts(
          addDaysInZone(day.date, 7, timeZone),
          timeZone
        )
        break
      case "Enter":
      case " ":
        event.preventDefault()
        setFocusedDayKey(day.key)
        setFocusedHour(hour)
        selectHourSlot(day, hour)
        return
      default:
        return
    }

    event.preventDefault()
    setFocusedDayKey(nextDayParts.key)
    setFocusedHour(nextHour)
    const selector = `[data-week-slot="${nextDayParts.key}-${nextHour}"]`

    if (!visibleWeekKeys.has(nextDayParts.key)) {
      setAnchorDate(
        makeZonedDate(
          nextDayParts.year,
          nextDayParts.month,
          nextDayParts.day,
          0,
          0,
          0,
          timeZone
        )
      )
      pendingFocusSelectorRef.current = selector
    } else {
      focusGridCell(selector)
    }
  }

  const allDayRowCount = Math.max(
    1,
    weekLayout.allDaySegments.reduce(
      (maxLane, seg) => Math.max(maxLane, seg.lane + 1),
      0
    )
  )

  return (
    <div
      {...props}
      data-slot="event-calendar"
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-box border bg-card text-card-foreground shadow-card",
        className
      )}
    >
      <div
        data-slot="event-calendar-header"
        className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/30 px-3.5 py-2.5"
      >
        <div className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={
              currentView === "month" ? "Previous month" : "Previous week"
            }
            onClick={() => navigatePeriod(-1)}
            className="size-control-sm"
          >
            <ChevronLeftIcon className="size-4" />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={jumpToToday}
          >
            Today
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={currentView === "month" ? "Next month" : "Next week"}
            onClick={() => navigatePeriod(1)}
            className="size-control-sm"
          >
            <ChevronRightIcon className="size-4" />
          </Button>
          <span
            aria-live="polite"
            className="ml-2 text-sm font-semibold tracking-tight text-foreground sm:text-base"
          >
            {periodLabel}
          </span>
        </div>

        <div
          role="group"
          aria-label="Calendar view"
          className="inline-flex items-center rounded-control border bg-background p-0.5 shadow-control"
        >
          <Button
            type="button"
            variant={currentView === "month" ? "default" : "ghost"}
            size="sm"
            aria-pressed={currentView === "month"}
            onClick={() => {
              setOpenMoreKey(null)
              setCurrentView("month")
            }}
            className="h-7 px-2.5 text-xs"
          >
            Month
          </Button>
          <Button
            type="button"
            variant={currentView === "week" ? "default" : "ghost"}
            size="sm"
            aria-pressed={currentView === "week"}
            onClick={() => {
              setOpenMoreKey(null)
              setCurrentView("week")
            }}
            className="h-7 px-2.5 text-xs"
          >
            Week
          </Button>
        </div>
      </div>

      {currentView === "month" ? (
        <div
          ref={gridRef}
          role="grid"
          aria-label={ariaLabel}
          className="@container w-full"
        >
          <div
            role="row"
            className="grid grid-cols-7 border-b bg-muted/20 text-center text-xs font-medium text-muted-foreground"
          >
            {weekdayHeaders.map((dayHeader) => (
              <div
                key={dayHeader.index}
                role="columnheader"
                className="border-r px-2 py-2 last:border-r-0"
              >
                {dayHeader.label}
              </div>
            ))}
          </div>

          <div className="divide-y">
            {monthWeeks.map((weekDays, weekIdx) => {
              const layout = monthLayouts[weekIdx]!
              const weekMaxLanes = layout.visibleSegments.reduce(
                (maxLane, seg) => Math.max(maxLane, seg.lane + 1),
                0
              )
              const weekHasOverflow = layout.hiddenCountByDay.some(
                (count) => count > 0
              )
              const cellMinHeight = Math.max(
                112,
                32 + weekMaxLanes * 28 + (weekHasOverflow ? 32 : 8)
              )

              return (
                <div
                  key={weekDays[0]!.key}
                  role="rowgroup"
                  className="relative"
                >
                  <div role="row" className="grid grid-cols-7">
                    {weekDays.map((day, dayIdx) => {
                      const dayEvents = layout.eventsByDay[dayIdx]!
                      const hiddenCount = layout.hiddenCountByDay[dayIdx]!
                      const isFocused = day.key === activeMonthFocusKey

                      return (
                        <div
                          key={day.key}
                          role="gridcell"
                          data-day-key={day.key}
                          tabIndex={isFocused ? 0 : -1}
                          aria-current={day.isToday ? "date" : undefined}
                          aria-label={formatDayAccessibleLabel(
                            day,
                            dayEvents.length,
                            locale,
                            timeZone
                          )}
                          style={{ minHeight: `${cellMinHeight}px` }}
                          onClick={() => {
                            setFocusedDayKey(day.key)
                            selectDaySlot(day)
                          }}
                          onKeyDown={(e) => handleMonthCellKeyDown(e, day)}
                          className={cn(
                            "relative flex cursor-pointer flex-col justify-between border-r p-1.5 text-left transition-colors outline-none last:border-r-0 hover:bg-muted/30 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                            !day.inCurrentMonth &&
                              "bg-muted/20 text-muted-foreground"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={cn(
                                "inline-flex size-6 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                                day.isToday &&
                                  "bg-primary font-semibold text-primary-foreground"
                              )}
                            >
                              {day.day}
                            </span>
                          </div>

                          {hiddenCount > 0 && (
                            <div
                              className="relative z-20 mt-auto pt-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <Popover
                                open={openMoreKey === day.key}
                                onOpenChange={(open) =>
                                  setOpenMoreKey(open ? day.key : null)
                                }
                              >
                                <PopoverTrigger
                                  type="button"
                                  aria-label={`Show ${hiddenCount} more ${hiddenCount === 1 ? "event" : "events"} for ${day.key}`}
                                  className="block h-6 w-full truncate rounded-sm px-1 text-left text-xs leading-6 font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring"
                                >
                                  +{hiddenCount}
                                  <span className="hidden @lg:inline">
                                    {" "}
                                    more
                                  </span>
                                </PopoverTrigger>
                                <PopoverContent
                                  align="start"
                                  className="w-64 p-2.5"
                                >
                                  <div className="mb-2 border-b pb-1.5 text-xs font-semibold text-foreground">
                                    {new Intl.DateTimeFormat(locale, {
                                      weekday: "short",
                                      month: "short",
                                      day: "numeric",
                                      timeZone: "UTC",
                                    }).format(
                                      new Date(
                                        Date.UTC(
                                          day.year,
                                          day.month,
                                          day.day,
                                          12,
                                          0,
                                          0
                                        )
                                      )
                                    )}
                                  </div>
                                  <div className="flex max-h-56 flex-col gap-1 overflow-y-auto">
                                    {dayEvents.map((ev) => (
                                      <button
                                        key={ev.id}
                                        type="button"
                                        onClick={() => {
                                          setOpenMoreKey(null)
                                          onEventClick?.(ev)
                                        }}
                                        className={cn(
                                          "flex w-full items-center justify-between gap-2 rounded-sm border px-2 py-1 text-left text-xs transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                                          getEventColorClass(ev.color)
                                        )}
                                      >
                                        <span className="truncate font-medium">
                                          {ev.title}
                                        </span>
                                        <span className="shrink-0 text-xs tabular-nums">
                                          {formatEventTimeLabel(
                                            ev,
                                            locale,
                                            hourCycle,
                                            timeZone
                                          )}
                                        </span>
                                      </button>
                                    ))}
                                  </div>
                                </PopoverContent>
                              </Popover>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>

                  {layout.visibleSegments.length > 0 && (
                    <div
                      role="row"
                      className="pointer-events-none absolute inset-x-0 top-8 grid grid-cols-7 gap-y-1"
                    >
                      {layout.visibleSegments.map((seg) => (
                        <div
                          key={`${seg.event.id}-${seg.startCol}-${seg.lane}`}
                          role="gridcell"
                          aria-colspan={seg.span}
                          className={cn(
                            "min-w-0",
                            !seg.continuesBefore && "pl-1",
                            !seg.continuesAfter && "pr-1.5"
                          )}
                          style={{
                            gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                            gridRow: seg.lane + 1,
                          }}
                        >
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              onEventClick?.(seg.event)
                            }}
                            className={cn(
                              "pointer-events-auto flex h-6 w-full items-center gap-1 truncate border px-1 text-left text-xs leading-none font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring @lg:px-1.5",
                              seg.continuesBefore
                                ? "rounded-l-none"
                                : "rounded-l-sm",
                              seg.continuesAfter
                                ? "rounded-r-none"
                                : "rounded-r-sm",
                              getEventColorClass(seg.event.color)
                            )}
                          >
                            {!seg.event.allDay && !seg.continuesBefore && (
                              <span className="sr-only shrink-0 tabular-nums @4xl:not-sr-only">
                                {formatEventTimeLabel(
                                  seg.event,
                                  locale,
                                  hourCycle,
                                  timeZone
                                )}
                              </span>
                            )}
                            <span className="truncate">{seg.event.title}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div ref={gridRef} className="w-full overflow-x-auto">
          <div role="grid" aria-label={ariaLabel} className="min-w-[640px]">
            <div
              role="row"
              className="grid grid-cols-[4rem_repeat(7,minmax(0,1fr))] border-b bg-muted/20"
            >
              <div
                role="columnheader"
                className="border-r px-2 py-2 text-xs font-medium text-muted-foreground"
              >
                <span className="sr-only">Time</span>
              </div>
              {weekLayout.days.map((day, idx) => (
                <div
                  key={day.key}
                  role="columnheader"
                  aria-current={day.isToday ? "date" : undefined}
                  className="flex flex-col items-center justify-center gap-0.5 border-r px-2 py-2 text-center last:border-r-0"
                >
                  <span className="text-xs font-medium text-muted-foreground">
                    {weekdayHeaders[idx]!.label}
                  </span>
                  <span
                    className={cn(
                      "inline-flex size-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                      day.isToday
                        ? "bg-primary text-primary-foreground"
                        : "text-foreground"
                    )}
                  >
                    {day.day}
                  </span>
                </div>
              ))}
            </div>

            {weekLayout.allDaySegments.length > 0 && (
              <div
                role="row"
                className="grid grid-cols-[4rem_repeat(7,minmax(0,1fr))] border-b bg-muted/10"
              >
                <div
                  role="rowheader"
                  className="flex items-center border-r px-2 py-1.5 text-xs font-medium text-muted-foreground"
                >
                  All day
                </div>
                <div
                  role="gridcell"
                  aria-colspan={7}
                  className="relative col-span-7 grid grid-cols-7 gap-y-1 p-1"
                  style={{
                    minHeight: `${allDayRowCount * 28 + 8}px`,
                  }}
                >
                  {weekLayout.allDaySegments.map((seg) => (
                    <button
                      key={`allday-${seg.event.id}-${seg.startCol}`}
                      type="button"
                      onClick={() => onEventClick?.(seg.event)}
                      style={{
                        gridColumn: `${seg.startCol + 1} / span ${seg.span}`,
                        gridRow: seg.lane + 1,
                      }}
                      className={cn(
                        "flex h-6 items-center truncate border px-1.5 text-left text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        seg.continuesBefore ? "rounded-l-none" : "rounded-l-sm",
                        seg.continuesAfter ? "rounded-r-none" : "rounded-r-sm",
                        getEventColorClass(seg.event.color)
                      )}
                    >
                      <span className="truncate">{seg.event.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              ref={weekScrollRef}
              role="rowgroup"
              className="relative max-h-[540px] overflow-y-auto"
            >
              <div
                className="relative grid grid-cols-[4rem_repeat(7,minmax(0,1fr))]"
                style={{ height: `${HOURS.length * HOUR_HEIGHT_PX}px` }}
              >
                <div className="col-span-full grid divide-y">
                  {HOURS.map((hour) => (
                    <div
                      key={hour}
                      role="row"
                      style={{ height: `${HOUR_HEIGHT_PX}px` }}
                      className="grid grid-cols-[4rem_repeat(7,minmax(0,1fr))]"
                    >
                      <div
                        role="rowheader"
                        className="border-r px-2 pt-1 text-right text-xs text-muted-foreground tabular-nums"
                      >
                        {formatHourLabel(hour, locale, hourCycle)}
                      </div>
                      {weekLayout.days.map((day) => {
                        const isFocused =
                          day.key === activeWeekFocusKey && hour === focusedHour
                        return (
                          <button
                            key={`${day.key}-${hour}`}
                            type="button"
                            role="gridcell"
                            data-week-slot={`${day.key}-${hour}`}
                            tabIndex={isFocused ? 0 : -1}
                            aria-label={formatSlotAccessibleLabel(
                              day,
                              hour,
                              locale,
                              hourCycle,
                              timeZone
                            )}
                            onClick={() => {
                              setFocusedDayKey(day.key)
                              setFocusedHour(hour)
                              selectHourSlot(day, hour)
                            }}
                            onKeyDown={(e) =>
                              handleWeekSlotKeyDown(e, day, hour)
                            }
                            className="h-full w-full border-r text-left transition-colors outline-none last:border-r-0 hover:bg-muted/30 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                          />
                        )
                      })}
                    </div>
                  ))}
                </div>

                {weekLayout.timedByDay.some(
                  (dayList) => dayList.length > 0
                ) && (
                  <div
                    role="row"
                    className="pointer-events-none absolute inset-0 grid grid-cols-[4rem_repeat(7,minmax(0,1fr))]"
                  >
                    <div role="rowheader" className="pointer-events-none">
                      <span className="sr-only">Scheduled events</span>
                    </div>
                    {weekLayout.days.map((day, colIdx) => (
                      <div
                        key={day.key}
                        role="gridcell"
                        className="relative h-full"
                      >
                        {weekLayout.timedByDay[colIdx]!.map((positioned) => (
                          <button
                            key={`${positioned.event.id}-${positioned.startMinute}`}
                            type="button"
                            data-event-id={positioned.event.id}
                            onClick={(e) => {
                              e.stopPropagation()
                              onEventClick?.(positioned.event)
                            }}
                            style={{
                              top: `${positioned.topPercent}%`,
                              height: `${positioned.heightPercent}%`,
                              left: `${positioned.leftPercent}%`,
                              width: `calc(${positioned.widthPercent}% - 2px)`,
                            }}
                            className={cn(
                              "pointer-events-auto absolute z-10 flex flex-col overflow-hidden rounded-sm border px-1.5 py-0.5 text-left text-xs leading-tight shadow-xs transition-colors outline-none focus-visible:z-20 focus-visible:ring-2 focus-visible:ring-ring",
                              getEventColorClass(positioned.event.color)
                            )}
                          >
                            <span className="truncate font-semibold">
                              {positioned.event.title}
                            </span>
                            <span className="truncate tabular-nums">
                              {formatEventTimeLabel(
                                positioned.event,
                                locale,
                                hourCycle,
                                timeZone
                              )}
                            </span>
                          </button>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

type CalendarDayPartsLike = {
  year: number
  month: number
  day: number
  key: string
}

export { EventCalendar }
