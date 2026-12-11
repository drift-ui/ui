import { describe, expect, it } from "vitest"

import {
  addDaysInZone,
  addMonthsInZone,
  buildMonthGrid,
  buildWeekDays,
  formatDayAccessibleLabel,
  formatDayKey,
  formatEventTimeLabel,
  formatHourLabel,
  formatPeriodLabel,
  formatSlotAccessibleLabel,
  formatWeekdayLabel,
  layoutOverlappingEvents,
  layoutWeekEvents,
  layoutWeekSpanEvents,
  normalizeMaxEventsPerDay,
  normalizeWeekStartsOn,
  parseDayKey,
  startOfWeekInZone,
  toCalendarDayParts,
  type CalendarEvent,
} from "@/registry/default/lib/event-calendar-utils"

describe("event-calendar-utils date and normalization helpers", () => {
  it("normalizes weekStartsOn and maxEventsPerDay", () => {
    expect(normalizeWeekStartsOn()).toBe(0)
    expect(normalizeWeekStartsOn(1)).toBe(1)
    expect(normalizeWeekStartsOn(-1)).toBe(6)
    expect(normalizeWeekStartsOn(8)).toBe(1)
    expect(normalizeWeekStartsOn(Number.NaN)).toBe(0)

    expect(normalizeMaxEventsPerDay()).toBe(3)
    expect(normalizeMaxEventsPerDay(5.8)).toBe(5)
    expect(normalizeMaxEventsPerDay(0)).toBe(3)
    expect(normalizeMaxEventsPerDay(Number.NaN)).toBe(3)
  })

  it("formats and parses day keys safely", () => {
    expect(formatDayKey(2026, 0, 5)).toBe("2026-01-05")
    expect(parseDayKey("2026-11-12")).toEqual({
      year: 2026,
      month: 10,
      day: 12,
    })
    expect(parseDayKey("bad")).toBeNull()
    expect(parseDayKey("2026-13-01")).toBeNull()
    expect(parseDayKey("2026-00-10")).toBeNull()
    expect(parseDayKey("2026-01-00")).toBeNull()
    expect(parseDayKey("2026-01-32")).toBeNull()
    expect(parseDayKey("2026-02-31")).toBeNull()
    expect(parseDayKey("2026-04-31")).toBeNull()
    expect(parseDayKey("2026-02-29")).toBeNull()
    expect(parseDayKey("2024-02-29")).toEqual({
      year: 2024,
      month: 1,
      day: 29,
    })
  })

  it("computes calendar parts across time zones and falls back on invalid zones", () => {
    const instant = new Date("2026-11-12T03:00:00Z")
    expect(toCalendarDayParts(instant, "UTC").key).toBe("2026-11-12")
    expect(toCalendarDayParts(instant, "America/New_York").key).toBe(
      "2026-11-11"
    )
    expect(toCalendarDayParts(instant, "Invalid/Zone").year).toBe(
      instant.getFullYear()
    )
  })

  it("adds days and months without overflowing short months", () => {
    const jan31 = new Date("2026-01-31T12:00:00Z")
    const feb28 = addMonthsInZone(jan31, 1, "UTC")
    expect(toCalendarDayParts(feb28, "UTC").key).toBe("2026-02-28")

    const leapFeb29 = addMonthsInZone(
      new Date("2024-01-31T12:00:00Z"),
      1,
      "UTC"
    )
    expect(toCalendarDayParts(leapFeb29, "UTC").key).toBe("2024-02-29")

    const nextWeek = addDaysInZone(jan31, 7, "UTC")
    expect(toCalendarDayParts(nextWeek, "UTC").key).toBe("2026-02-07")

    const weekStartSun = startOfWeekInZone(
      new Date("2026-11-12T12:00:00Z"),
      0,
      "UTC"
    )
    const weekStartMon = startOfWeekInZone(
      new Date("2026-11-12T12:00:00Z"),
      1,
      "UTC"
    )
    expect(toCalendarDayParts(weekStartSun, "UTC").key).toBe("2026-11-08")
    expect(toCalendarDayParts(weekStartMon, "UTC").key).toBe("2026-11-09")
  })
})

describe("month grid and multi-day spanning layout", () => {
  it("builds exact month week rows with leading/trailing days and today flag", () => {
    // Feb 2026 starts on Sunday Feb 1 and ends on Saturday Feb 28 -> 4 exact weeks
    const febWeeks = buildMonthGrid(
      new Date("2026-02-15T12:00:00Z"),
      0,
      "UTC",
      new Date("2026-02-10T08:00:00Z")
    )
    expect(febWeeks).toHaveLength(4)
    expect(febWeeks[0][0].key).toBe("2026-02-01")
    expect(febWeeks[3][6].key).toBe("2026-02-28")
    expect(febWeeks[1][2].isToday).toBe(true)
    expect(febWeeks[1][1].isToday).toBe(false)

    // Nov 2026 starts Sunday Nov 1 and ends Monday Nov 30; with Monday start the grid begins Oct 26 -> 6 weeks
    const novWeeks = buildMonthGrid(new Date("2026-11-12T12:00:00Z"), 1, "UTC")
    expect(novWeeks).toHaveLength(6)
    expect(novWeeks[0][0].inCurrentMonth).toBe(false)
    expect(novWeeks[0][6].key).toBe("2026-11-01")
  })

  it("handles spanning bars, midnight boundaries, and +N overflow", () => {
    const weekDays = buildWeekDays(new Date("2026-11-12T12:00:00Z"), 0, "UTC")
    const events: CalendarEvent[] = [
      {
        id: "before-and-after",
        title: "Cross-week",
        start: new Date("2026-11-06T00:00:00Z"),
        end: new Date("2026-11-16T00:00:00Z"),
        allDay: true,
      },
      {
        id: "mon-only",
        title: "Midnight exclusive",
        start: new Date("2026-11-09T00:00:00Z"),
        end: new Date("2026-11-10T00:00:00Z"),
        allDay: true,
      },
      {
        id: "mon-1",
        title: "A1",
        start: new Date("2026-11-09T09:00:00Z"),
        end: new Date("2026-11-09T10:00:00Z"),
      },
      {
        id: "mon-2",
        title: "A2",
        start: new Date("2026-11-09T11:00:00Z"),
        end: new Date("2026-11-09T12:00:00Z"),
      },
      {
        id: "mon-3",
        title: "A3",
        start: new Date("2026-11-09T13:00:00Z"),
        end: new Date("2026-11-09T14:00:00Z"),
      },
      {
        id: "reversed",
        title: "Reversed",
        start: new Date("2026-11-12T15:00:00Z"),
        end: new Date("2026-11-12T14:00:00Z"),
      },
      {
        id: "outside",
        title: "Next month",
        start: new Date("2026-12-01T09:00:00Z"),
        end: new Date("2026-12-01T10:00:00Z"),
      },
    ]

    const layout = layoutWeekSpanEvents(weekDays, events, 2, "UTC")
    const crossWeek = layout.visibleSegments.find(
      (s) => s.event.id === "before-and-after"
    )
    expect(crossWeek).toMatchObject({
      startCol: 0,
      span: 7,
      lane: 0,
      continuesBefore: true,
      continuesAfter: true,
    })

    // Monday has Cross-week + mon-only + A1 + A2 + A3 = 5 events, 2 lanes visible -> 3 hidden
    expect(layout.eventsByDay[1]).toHaveLength(5)
    expect(layout.hiddenCountByDay[1]).toBe(3)
    // Tuesday should NOT include mon-only (midnight-exclusive Mon 00:00 -> Tue 00:00)
    expect(layout.eventsByDay[2].map((e) => e.id)).toEqual(["before-and-after"])
    // Empty/bad weekDays guard
    expect(layoutWeekSpanEvents([], events, 3, "UTC").visibleSegments).toEqual(
      []
    )
  })
})

describe("week overlapping event column layout", () => {
  const mkEvent = (id: string, title = id): CalendarEvent => ({
    id,
    title,
    start: new Date("2026-11-12T09:00:00Z"),
    end: new Date("2026-11-12T10:00:00Z"),
  })

  it("returns empty array for no segments", () => {
    expect(layoutOverlappingEvents([])).toEqual([])
  })

  it("keeps back-to-back events in a single full-width column", () => {
    const positioned = layoutOverlappingEvents([
      { event: mkEvent("a"), startMinute: 540, endMinute: 600 },
      { event: mkEvent("b"), startMinute: 600, endMinute: 660 },
    ])
    expect(positioned).toHaveLength(2)
    expect(positioned[0]).toMatchObject({
      column: 0,
      columns: 1,
      leftPercent: 0,
      widthPercent: 100,
    })
    expect(positioned[1]).toMatchObject({
      column: 0,
      columns: 1,
      leftPercent: 0,
      widthPercent: 100,
    })
  })

  it("separates adjacent short events whose visual rendered heights overlap", () => {
    // Event A is 5 mins (600 to 605), event B starts at 610 (610 to 625).
    // Raw durations do not overlap, but both render at least 24 mins tall.
    const positioned = layoutOverlappingEvents([
      { event: mkEvent("short-a"), startMinute: 600, endMinute: 605 },
      { event: mkEvent("short-b"), startMinute: 610, endMinute: 625 },
    ])
    expect(positioned).toHaveLength(2)
    expect(positioned[0].column).toBe(0)
    expect(positioned[1].column).toBe(1)
    expect(positioned[0].columns).toBe(2)
    expect(positioned[1].columns).toBe(2)
  })

  it("places overlapping clusters side by side and expands into free columns", () => {
    const positioned = layoutOverlappingEvents([
      { event: mkEvent("long", "Long"), startMinute: 540, endMinute: 720 },
      { event: mkEvent("short1", "Short 1"), startMinute: 540, endMinute: 600 },
      { event: mkEvent("short2", "Short 2"), startMinute: 550, endMinute: 610 },
      { event: mkEvent("later", "Later"), startMinute: 660, endMinute: 720 },
      {
        event: mkEvent("separate", "Separate"),
        startMinute: 840,
        endMinute: 900,
      },
      { event: mkEvent("zero", "Zero"), startMinute: 960, endMinute: 960 },
    ])

    const byId = new Map(positioned.map((p) => [p.event.id, p]))
    expect(byId.get("long")).toMatchObject({
      column: 0,
      columns: 3,
      colSpan: 1,
    })
    expect(byId.get("short1")).toMatchObject({
      column: 1,
      columns: 3,
      colSpan: 1,
    })
    expect(byId.get("short2")).toMatchObject({
      column: 2,
      columns: 3,
      colSpan: 1,
    })
    // "later" (660..720) shares cluster with "long", slots into column 1 and expands across col 2!
    expect(byId.get("later")).toMatchObject({
      column: 1,
      columns: 3,
      colSpan: 2,
    })
    // Non-overlapping cluster gets full width
    expect(byId.get("separate")).toMatchObject({
      column: 0,
      columns: 1,
      widthPercent: 100,
    })
    // Zero-duration gets minimum visual height
    expect(byId.get("zero")!.heightPercent).toBeGreaterThan(0)
  })

  it("splits overnight timed events and all-day events in week layout", () => {
    const events: CalendarEvent[] = [
      {
        id: "allday",
        title: "Offsite",
        start: new Date("2026-11-09T00:00:00Z"),
        end: new Date("2026-11-11T00:00:00Z"),
        allDay: true,
      },
      {
        id: "overnight",
        title: "Night shift",
        start: new Date("2026-11-11T22:00:00Z"),
        end: new Date("2026-11-12T02:00:00Z"),
      },
      {
        id: "to-midnight",
        title: "Late deploy",
        start: new Date("2026-11-13T22:00:00Z"),
        end: new Date("2026-11-14T00:00:00Z"),
      },
    ]

    const layout = layoutWeekEvents(
      new Date("2026-11-12T12:00:00Z"),
      events,
      0,
      "UTC"
    )
    expect(layout.allDaySegments).toHaveLength(1)
    expect(layout.allDaySegments[0]).toMatchObject({ startCol: 1, span: 2 })

    // Nov 11 (idx 3): Night shift 22:00-24:00 (1320..1440)
    expect(layout.timedByDay[3][0]).toMatchObject({
      startMinute: 1320,
      endMinute: 1440,
    })
    // Nov 12 (idx 4): Night shift 00:00-02:00 (0..120)
    expect(layout.timedByDay[4][0]).toMatchObject({
      startMinute: 0,
      endMinute: 120,
    })
    // Nov 13 (idx 5): Late deploy ends at 24:00 without spilling to Nov 14 (idx 6)
    expect(layout.timedByDay[5][0]).toMatchObject({
      startMinute: 1320,
      endMinute: 1440,
    })
    expect(layout.timedByDay[6]).toEqual([])
  })
})

describe("event-calendar formatting helpers", () => {
  it("formats headers, periods, slots, and accessible labels", () => {
    expect(formatWeekdayLabel(0, "en-US")).toBe("Sun")
    expect(formatHourLabel(14, "en-US", 24)).toContain("14")
    expect(formatHourLabel(14, "en-US", 12)).toMatch(/2.*PM/i)

    const novWeekDays = buildWeekDays(
      new Date("2026-11-12T12:00:00Z"),
      0,
      "UTC"
    )
    expect(
      formatPeriodLabel(
        new Date("2026-11-12T12:00:00Z"),
        "week",
        novWeekDays,
        "en-US",
        "UTC"
      )
    ).toMatch(/Nov 8\s*–\s*14, 2026/)

    const weekDays = buildWeekDays(new Date("2026-12-30T12:00:00Z"), 0, "UTC")
    expect(
      formatPeriodLabel(
        new Date("2026-11-12T12:00:00Z"),
        "month",
        weekDays,
        "en-US",
        "UTC"
      )
    ).toBe("November 2026")
    const crossYear = formatPeriodLabel(
      new Date("2026-12-30T12:00:00Z"),
      "week",
      weekDays,
      "en-US",
      "UTC"
    )
    expect(crossYear).toContain("2026")
    expect(crossYear).toContain("2027")

    expect(formatDayAccessibleLabel(weekDays[0], 0, "en-US", "UTC")).toContain(
      "no events"
    )
    expect(formatDayAccessibleLabel(weekDays[0], 1, "en-US", "UTC")).toContain(
      "1 event"
    )
    expect(formatDayAccessibleLabel(weekDays[0], 3, "en-US", "UTC")).toContain(
      "3 events"
    )

    expect(
      formatSlotAccessibleLabel(weekDays[0], 9, "en-US", 12, "UTC")
    ).toMatch(/9:00\s*AM/i)
    expect(
      formatEventTimeLabel(
        {
          id: "1",
          title: "All day",
          start: new Date("2026-11-12T00:00:00Z"),
          end: new Date("2026-11-13T00:00:00Z"),
          allDay: true,
        },
        "en-US"
      )
    ).toBe("All day")
  })
})
