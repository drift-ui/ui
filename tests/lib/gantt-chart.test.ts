import { describe, expect, it } from "vitest"

import {
  addCalendarDays,
  addWorkingDays,
  buildDependencyPath,
  buildTimelineGroups,
  buildTimelineTicks,
  buildVisibleRows,
  computeCriticalPath,
  countWorkingDays,
  dateToX,
  diffCalendarDays,
  formatDateRange,
  formatIsoDate,
  getTimelineBounds,
  isWorkingDay,
  parseIsoDate,
  rescheduleCascade,
  resolveDragDates,
  scrollLeftForZoomAnchor,
  snapDeltaDays,
  snapToNextWorkingDay,
  snapToPrevWorkingDay,
  topologicalSortTasks,
  wouldCreateCycle,
  xToDate,
  type GanttCalendar,
  type GanttDependency,
  type GanttTask,
} from "@/registry/default/lib/gantt-chart-utils"

const CALENDAR: GanttCalendar = {
  workingDays: [1, 2, 3, 4, 5],
  holidays: ["2027-01-18"],
}

describe("gantt-chart-utils", () => {
  it("parses/validates ISO dates including leap and historical years", () => {
    const leap = parseIsoDate("2024-02-29")!
    expect(formatIsoDate(leap)).toBe("2024-02-29")
    expect(parseIsoDate("2026-02-29")).toBeNull()
    expect(parseIsoDate("2026-13-01")).toBeNull()
    expect(parseIsoDate("not-a-date")).toBeNull()

    const ancient = parseIsoDate("0050-01-31")!
    expect(formatIsoDate(ancient)).toBe("0050-01-31")
    expect(addCalendarDays("0050-01-31", 1)).toBe("0050-02-01")
    expect(addCalendarDays("bad", 5)).toBe("bad")
    expect(diffCalendarDays("bad", "2027-01-01")).toBe(0)
  })

  it("performs working-day arithmetic skipping weekends and holidays", () => {
    expect(isWorkingDay("2027-01-15", CALENDAR)).toBe(true) // Fri
    expect(isWorkingDay("2027-01-16", CALENDAR)).toBe(false) // Sat
    expect(isWorkingDay("2027-01-17", CALENDAR)).toBe(false) // Sun
    expect(isWorkingDay("2027-01-18", CALENDAR)).toBe(false) // Holiday Mon
    expect(isWorkingDay("2027-01-19", CALENDAR)).toBe(true) // Tue
    expect(isWorkingDay("bad", CALENDAR)).toBe(false)

    // Friday + 1 working day skips Sat, Sun, and Monday holiday -> Tuesday
    expect(addWorkingDays("2027-01-15", 1, CALENDAR)).toBe("2027-01-19")
    expect(addWorkingDays("2027-01-19", -1, CALENDAR)).toBe("2027-01-15")
    expect(addWorkingDays("2027-01-15", 0, CALENDAR)).toBe("2027-01-15")
    expect(snapToNextWorkingDay("2027-01-16", CALENDAR)).toBe("2027-01-19")
    expect(snapToPrevWorkingDay("2027-01-18", CALENDAR)).toBe("2027-01-15")
    expect(countWorkingDays("2027-01-15", "2027-01-19", CALENDAR)).toBe(2)
    expect(countWorkingDays("2027-01-19", "2027-01-15", CALENDAR)).toBe(0)

    // Long schedules (> 4,000 calendar days) are not silently truncated
    expect(
      countWorkingDays("2020-01-01", "2032-12-31", {
        workingDays: [1, 2, 3, 4, 5],
      })
    ).toBeGreaterThan(3000)
    expect(
      addWorkingDays("2020-01-01", 3000, { workingDays: [1, 2, 3, 4, 5] })
    ).toBe("2031-07-02")
  })

  it("builds visible hierarchy with summary rollups and collapse state", () => {
    const tasks: GanttTask[] = [
      { id: "p1", name: "Phase 1", start: "2027-01-01", end: "2027-01-02" },
      {
        id: "c1",
        name: "Task A",
        start: "2027-01-04",
        end: "2027-01-08",
        progress: 1,
        parent: "p1",
      },
      {
        id: "c2",
        name: "Task B",
        start: "2027-01-09",
        end: "2027-01-13",
        progress: 0,
        parent: "p1",
      },
    ]

    const expanded = buildVisibleRows(tasks)
    expect(expanded).toHaveLength(3)
    expect(expanded[0]!.isSummary).toBe(true)
    expect(expanded[0]!.effectiveStart).toBe("2027-01-04")
    expect(expanded[0]!.effectiveEnd).toBe("2027-01-13")
    expect(expanded[0]!.effectiveProgress).toBeCloseTo(0.5, 5)
    expect(expanded[1]!.depth).toBe(1)

    const collapsed = buildVisibleRows(tasks, new Set(["p1"]))
    expect(collapsed).toHaveLength(1)
    expect(collapsed[0]!.isExpanded).toBe(false)
  })

  it("detects cycles and sorts DAG topologically", () => {
    const deps: GanttDependency[] = [
      { from: "a", to: "b", type: "finish-to-start" },
      { from: "b", to: "c", type: "finish-to-start" },
    ]
    expect(
      wouldCreateCycle(deps, { from: "a", to: "a", type: "finish-to-start" })
    ).toBe(true)
    expect(
      wouldCreateCycle(deps, { from: "c", to: "a", type: "finish-to-start" })
    ).toBe(true)
    expect(
      wouldCreateCycle(deps, { from: "a", to: "c", type: "finish-to-start" })
    ).toBe(false)
    expect(topologicalSortTasks(["a", "b", "c"], deps)).toEqual(["a", "b", "c"])
    expect(
      topologicalSortTasks(
        ["a", "b"],
        [
          { from: "a", to: "b", type: "finish-to-start" },
          { from: "b", to: "a", type: "finish-to-start" },
        ]
      )
    ).toBeNull()
  })

  it("cascades all four dependency types with lag and refuses cycles", () => {
    const base: GanttTask[] = [
      { id: "a", name: "A", start: "2027-01-11", end: "2027-01-15" },
      { id: "b", name: "B", start: "2027-01-12", end: "2027-01-14" },
      { id: "c", name: "C", start: "2027-01-11", end: "2027-01-12" },
      { id: "d", name: "D", start: "2027-01-11", end: "2027-01-12" },
      { id: "e", name: "E", start: "2027-01-04", end: "2027-01-05" },
    ]
    const deps: GanttDependency[] = [
      { from: "a", to: "b", type: "finish-to-start", lag: 1 },
      { from: "a", to: "c", type: "start-to-start", lag: 1 },
      { from: "a", to: "d", type: "finish-to-finish", lag: 2 },
      { from: "a", to: "e", type: "start-to-finish", lag: 1 },
    ]

    const { tasks: res, affectedIds } = rescheduleCascade(
      base,
      deps,
      "a",
      CALENDAR
    )
    const byId = new Map(res.map((t) => [t.id, t]))
    // A ends Fri Jan 15 + 1 (FS) + 1 (lag), skipping Sat/Sun & Mon Jan 18 holiday -> Wed Jan 20
    expect(byId.get("b")!.start).toBe("2027-01-20")
    expect(byId.get("c")!.start).toBe("2027-01-12")
    // FF lag=2 from Fri Jan 15 skips Sat/Sun & Mon Jan 18 holiday -> Wed Jan 20
    expect(byId.get("d")!.end).toBe("2027-01-20")
    // SF lag=1 from Mon Jan 11 -> Tue Jan 12
    expect(byId.get("e")!.end).toBe("2027-01-12")
    expect(affectedIds).toEqual(
      expect.arrayContaining(["a", "b", "c", "d", "e"])
    )

    // Zero-lag default branches for SS, FF, and SF
    const zeroLagRes = rescheduleCascade(
      base,
      [
        { from: "a", to: "c", type: "start-to-start" },
        { from: "a", to: "d", type: "finish-to-finish" },
        { from: "a", to: "e", type: "start-to-finish" },
      ],
      "a",
      CALENDAR
    )
    const zeroById = new Map(zeroLagRes.tasks.map((t) => [t.id, t]))
    expect(zeroById.get("c")!.start).toBe("2027-01-11")
    expect(zeroById.get("d")!.end).toBe("2027-01-15")
    expect(zeroById.get("e")!.end).toBe("2027-01-11")

    // Moving dependent task earlier than its predecessor is clamped to predecessor constraint
    const movedEarly = res.map((t) =>
      t.id === "b" ? { ...t, start: "2027-01-04", end: "2027-01-06" } : t
    )
    const clamped = rescheduleCascade(movedEarly, deps, "b", CALENDAR)
    expect(clamped.tasks.find((t) => t.id === "b")!.start).toBe("2027-01-20")

    // Cyclic graph refuses cascade
    const cyclic = rescheduleCascade(
      base.slice(0, 2),
      [
        { from: "a", to: "b", type: "finish-to-start" },
        { from: "b", to: "a", type: "finish-to-start" },
      ],
      "a",
      CALENDAR
    )
    expect(cyclic.affectedIds).toEqual([])
  })

  it("computes the critical path accurately across all four dependency types", () => {
    const tasks: GanttTask[] = [
      { id: "p", name: "Phase", start: "2027-01-04", end: "2027-01-22" },
      {
        id: "a",
        name: "A",
        start: "2027-01-04",
        end: "2027-01-08",
        parent: "p",
      }, // 5d
      {
        id: "b",
        name: "B",
        start: "2027-01-11",
        end: "2027-01-15",
        parent: "p",
      }, // 5d
      {
        id: "c",
        name: "C",
        start: "2027-01-11",
        end: "2027-01-12",
        parent: "p",
      }, // 2d slack branch
      {
        id: "d",
        name: "D",
        start: "2027-01-18",
        end: "2027-01-22",
        parent: "p",
      }, // 5d
    ]
    const deps: GanttDependency[] = [
      { from: "a", to: "b", type: "finish-to-start" },
      { from: "a", to: "c", type: "finish-to-start" },
      { from: "b", to: "d", type: "finish-to-start" },
      { from: "c", to: "d", type: "finish-to-start" },
    ]
    const crit = computeCriticalPath(tasks, deps, CALENDAR)
    expect(Array.from(crit).sort()).toEqual(["a", "b", "d"])
    expect(computeCriticalPath([], [], CALENDAR).size).toBe(0)

    // SS, FF, and SF dependencies distinguish critical vs slack tasks
    const ssCrit = computeCriticalPath(
      [
        { id: "s1", name: "S1", start: "2027-01-04", end: "2027-01-08" }, // 5d
        { id: "s2", name: "S2", start: "2027-01-06", end: "2027-01-13" }, // 6d, SS lag 2 -> ends 8
        { id: "s3", name: "S3", start: "2027-01-04", end: "2027-01-05" }, // 2d slack
      ],
      [{ from: "s1", to: "s2", type: "start-to-start", lag: 2 }],
      CALENDAR
    )
    expect(Array.from(ssCrit).sort()).toEqual(["s1", "s2"])

    const ffCrit = computeCriticalPath(
      [
        { id: "f1", name: "F1", start: "2027-01-04", end: "2027-01-08" }, // 5d
        { id: "f2", name: "F2", start: "2027-01-08", end: "2027-01-12" }, // 3d, FF lag 1 -> ends 6
      ],
      [{ from: "f1", to: "f2", type: "finish-to-finish", lag: 1 }],
      CALENDAR
    )
    expect(Array.from(ffCrit).sort()).toEqual(["f1", "f2"])

    const sfCrit = computeCriticalPath(
      [
        { id: "sf1", name: "SF1", start: "2027-01-04", end: "2027-01-05" }, // 2d
        { id: "sf2", name: "SF2", start: "2027-01-04", end: "2027-01-08" }, // 5d, SF lag 6 -> ends 6
      ],
      [{ from: "sf1", to: "sf2", type: "start-to-finish", lag: 6 }],
      CALENDAR
    )
    expect(Array.from(sfCrit).sort()).toEqual(["sf1", "sf2"])

    // Cyclic graph returns empty critical path
    expect(
      computeCriticalPath(
        tasks.slice(1, 3),
        [
          { from: "a", to: "b", type: "finish-to-start" },
          { from: "b", to: "a", type: "finish-to-start" },
        ],
        CALENDAR
      ).size
    ).toBe(0)
  })

  it("computes bounds, ticks, coordinate math, zoom anchor, and SVG arrow paths", () => {
    const rows = buildVisibleRows([
      { id: "a", name: "A", start: "2027-01-04", end: "2027-01-20" },
    ])
    expect(getTimelineBounds([], "week").totalDays).toBeGreaterThan(0)
    const bounds = getTimelineBounds(rows, "week")
    expect(
      buildTimelineTicks(bounds.start, bounds.end, "day").length
    ).toBeGreaterThan(10)
    expect(
      buildTimelineTicks(bounds.start, bounds.end, "week").length
    ).toBeGreaterThan(1)
    expect(
      buildTimelineTicks(bounds.start, bounds.end, "month").length
    ).toBeGreaterThan(0)
    expect(
      buildTimelineTicks(bounds.start, bounds.end, "quarter").length
    ).toBeGreaterThan(0)

    expect(dateToX("2027-01-10", "2027-01-01", 10)).toBe(90)
    expect(xToDate(90, "2027-01-01", 10)).toBe("2027-01-10")
    expect(snapDeltaDays(2.6, "day")).toBe(3)
    expect(snapDeltaDays(10, "week")).toBe(7)
    expect(scrollLeftForZoomAnchor(100, 200, 10, 20)).toBe(400)
    expect(scrollLeftForZoomAnchor(100, 200, 0, 20)).toBe(0)

    const straight = buildDependencyPath(
      { x: 0, y: 10, width: 50, height: 24 },
      { x: 100, y: 50, width: 50, height: 24 },
      "finish-to-start"
    )
    expect(straight.startsWith("M 50 22")).toBe(true)
    expect(straight.endsWith("L 100 62")).toBe(true)

    const routed = buildDependencyPath(
      { x: 100, y: 10, width: 50, height: 24 },
      { x: 20, y: 50, width: 50, height: 24 },
      "finish-to-start"
    )
    expect(routed.startsWith("M 150 22")).toBe(true)
    expect(routed.endsWith("L 20 62")).toBe(true)
    expect(routed.split("L").length).toBeGreaterThan(4)

    const ssPath = buildDependencyPath(
      { x: 20, y: 10, width: 50, height: 24 },
      { x: 80, y: 50, width: 50, height: 24 },
      "start-to-start"
    )
    expect(ssPath.startsWith("M 20 22")).toBe(true)
    expect(ssPath.endsWith("L 80 62")).toBe(true)

    const ffPath = buildDependencyPath(
      { x: 20, y: 10, width: 50, height: 24 },
      { x: 80, y: 50, width: 50, height: 24 },
      "finish-to-finish"
    )
    expect(ffPath.startsWith("M 70 22")).toBe(true)
    expect(ffPath.endsWith("L 130 62")).toBe(true)

    const sfPath = buildDependencyPath(
      { x: 100, y: 10, width: 50, height: 24 },
      { x: 20, y: 50, width: 50, height: 24 },
      "start-to-finish"
    )
    expect(sfPath.startsWith("M 100 22")).toBe(true)
    expect(sfPath.endsWith("L 70 62")).toBe(true)
    expect(buildTimelineTicks("bad", "2027-01-10", "month")).toEqual([])
    expect(buildTimelineTicks("bad", "2027-01-10", "quarter")).toEqual([])
  })

  it("labels ticks beneath their month or year group", () => {
    const labels = (ticks: { label: string }[]) => ticks.map((t) => t.label)
    const range = ["2026-12-28", "2027-02-07"] as const
    expect(labels(buildTimelineTicks(...range, "week"))).toEqual([
      "28",
      "4",
      "11",
      "18",
      "25",
      "1",
    ])
    expect(labels(buildTimelineTicks(...range, "day"))[0]).toBe("M 28")
    expect(labels(buildTimelineTicks(...range, "month"))).toEqual([
      "Dec",
      "Jan",
      "Feb",
    ])
    expect(labels(buildTimelineTicks(...range, "quarter"))).toEqual([
      "Q4",
      "Q1",
    ])
    expect(labels(buildTimelineGroups(...range, "week"))).toEqual([
      "Dec 2026",
      "Jan 2027",
      "Feb 2027",
    ])
    expect(labels(buildTimelineGroups(...range, "month"))).toEqual([
      "2026",
      "2027",
    ])
  })

  it("starts the week timeline on a Monday", () => {
    const rows = buildVisibleRows([
      { id: "a", name: "A", start: "2027-01-07", end: "2027-01-08" },
    ])
    expect(getTimelineBounds(rows, "week").start).toBe("2026-12-28")
  })

  it("resolves dragged dates and clamps resizes to one day", () => {
    const task = { start: "2027-01-11", end: "2027-01-15" }
    expect(resolveDragDates(task, "move", 7, CALENDAR)).toEqual({
      start: "2027-01-19",
      end: "2027-01-25",
    })
    expect(resolveDragDates(task, "move", -1, CALENDAR)).toEqual({
      start: "2027-01-08",
      end: "2027-01-14",
    })
    expect(resolveDragDates(task, "resize-start", 30, CALENDAR)).toEqual({
      start: "2027-01-15",
      end: "2027-01-15",
    })
    expect(resolveDragDates(task, "resize-end", -30, CALENDAR)).toEqual({
      start: "2027-01-11",
      end: "2027-01-11",
    })
    expect(formatDateRange("2027-01-11", "2027-01-15")).toBe("Jan 11 to Jan 15")
    expect(formatDateRange("2027-01-11", "2027-01-11")).toBe("Jan 11")
    expect(formatDateRange("bad", "2027-01-11")).toBe("bad to Jan 11")
  })

  it("drops a link into the next bar when there is no gap between them", () => {
    const from = { x: 0, y: 10, width: 50, height: 24 }
    const below = { x: 50, y: 50, width: 50, height: 24 }
    const above = { ...below, y: -40 }
    expect(
      buildDependencyPath(from, below, "finish-to-start").endsWith("L 60 50")
    ).toBe(true)
    expect(
      buildDependencyPath(from, above, "finish-to-start").endsWith("L 60 -16")
    ).toBe(true)
  })
})
