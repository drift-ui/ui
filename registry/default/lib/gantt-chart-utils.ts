export type GanttZoom = "day" | "week" | "month" | "quarter"

export type GanttDependencyType =
  "finish-to-start" | "start-to-start" | "finish-to-finish" | "start-to-finish"

export interface GanttTask {
  id: string
  name: string
  start: string
  end: string
  progress?: number
  parent?: string
}

export interface GanttDependency {
  from: string
  to: string
  type: GanttDependencyType
  lag?: number
}

export interface GanttCalendar {
  workingDays?: number[]
  holidays?: string[]
}

export interface GanttVisibleRow {
  task: GanttTask
  depth: number
  isSummary: boolean
  isExpanded: boolean
  hasChildren: boolean
  effectiveStart: string
  effectiveEnd: string
  effectiveProgress: number
}

export interface GanttChange {
  type: "move" | "resize-start" | "resize-end" | "progress" | "dependency-add"
  taskId?: string
  dependency?: GanttDependency
  affectedIds: string[]
}

export interface GanttBarRect {
  x: number
  y: number
  width: number
  height: number
}

export interface GanttTick {
  iso: string
  label: string
  x: number
  width: number
}

export const DEFAULT_WORKING_DAYS = [1, 2, 3, 4, 5]

export const ZOOM_PX_PER_DAY: Record<GanttZoom, number> = {
  day: 36,
  week: 18,
  month: 6,
  quarter: 2.5,
}

export const ZOOM_SNAP_DAYS: Record<GanttZoom, number> = {
  day: 1,
  week: 7,
  month: 30,
  quarter: 91,
}

const DAY_MS = 24 * 60 * 60 * 1000
const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MAX_CALENDAR_ITERATIONS = 4000

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
]

function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
}

function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28
  if (month === 4 || month === 6 || month === 9 || month === 11) return 30
  return 31
}

export function parseIsoDate(iso: string): Date | null {
  const match = ISO_DATE_RE.exec(iso.trim())
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12) return null
  if (day < 1 || day > daysInMonth(year, month)) return null
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return date
}

export function formatIsoDate(date: Date): string {
  const year = String(date.getUTCFullYear()).padStart(4, "0")
  const month = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function diffCalendarDays(startIso: string, endIso: string): number {
  const start = parseIsoDate(startIso)
  const end = parseIsoDate(endIso)
  if (!start || !end) return 0
  return Math.round((end.getTime() - start.getTime()) / DAY_MS)
}

export function addCalendarDays(iso: string, days: number): string {
  const date = parseIsoDate(iso)
  if (!date) return iso
  return formatIsoDate(new Date(date.getTime() + days * DAY_MS))
}

function normalizeCalendar(calendar?: GanttCalendar): {
  workingSet: Set<number>
  holidaySet: Set<string>
} {
  const days =
    calendar?.workingDays && calendar.workingDays.length > 0
      ? calendar.workingDays
      : DEFAULT_WORKING_DAYS
  return {
    workingSet: new Set(days),
    holidaySet: new Set(calendar?.holidays ?? []),
  }
}

export function isWorkingDay(iso: string, calendar?: GanttCalendar): boolean {
  const date = parseIsoDate(iso)
  if (!date) return false
  const { workingSet, holidaySet } = normalizeCalendar(calendar)
  if (holidaySet.has(iso)) return false
  return workingSet.has(date.getUTCDay())
}

export function snapToNextWorkingDay(
  iso: string,
  calendar?: GanttCalendar
): string {
  let cursor = iso
  for (let i = 0; i < MAX_CALENDAR_ITERATIONS; i++) {
    if (isWorkingDay(cursor, calendar)) return cursor
    cursor = addCalendarDays(cursor, 1)
  }
  return iso
}

export function snapToPrevWorkingDay(
  iso: string,
  calendar?: GanttCalendar
): string {
  let cursor = iso
  for (let i = 0; i < MAX_CALENDAR_ITERATIONS; i++) {
    if (isWorkingDay(cursor, calendar)) return cursor
    cursor = addCalendarDays(cursor, -1)
  }
  return iso
}

export function addWorkingDays(
  iso: string,
  delta: number,
  calendar?: GanttCalendar
): string {
  if (delta === 0) return iso
  const step = delta > 0 ? 1 : -1
  let remaining = Math.abs(Math.trunc(delta))
  let cursor = iso
  let idleStreak = 0
  while (remaining > 0) {
    cursor = addCalendarDays(cursor, step)
    if (isWorkingDay(cursor, calendar)) {
      remaining--
      idleStreak = 0
    } else if (++idleStreak > MAX_CALENDAR_ITERATIONS) {
      throw new RangeError(
        "Unable to advance working days: no working day found in calendar window"
      )
    }
  }
  return cursor
}

export function countWorkingDays(
  startIso: string,
  endIso: string,
  calendar?: GanttCalendar
): number {
  const diff = diffCalendarDays(startIso, endIso)
  if (diff < 0) return 0
  let count = 0
  let cursor = startIso
  for (let i = 0; i <= diff; i++) {
    if (isWorkingDay(cursor, calendar)) count++
    cursor = addCalendarDays(cursor, 1)
  }
  return Math.max(1, count)
}

export function buildVisibleRows(
  tasks: GanttTask[],
  collapsedIds: ReadonlySet<string> = new Set()
): GanttVisibleRow[] {
  const byId = new Map<string, GanttTask>()
  const childrenMap = new Map<string, GanttTask[]>()
  for (const task of tasks) {
    byId.set(task.id, task)
  }
  for (const task of tasks) {
    if (task.parent && task.parent !== task.id && byId.has(task.parent)) {
      const list = childrenMap.get(task.parent)
      if (list) list.push(task)
      else childrenMap.set(task.parent, [task])
    }
  }

  const rollupCache = new Map<
    string,
    { start: string; end: string; progress: number }
  >()
  const rolling = new Set<string>()

  const getRollup = (
    task: GanttTask
  ): { start: string; end: string; progress: number } => {
    const cached = rollupCache.get(task.id)
    if (cached) return cached
    const children = childrenMap.get(task.id)
    if (!children || children.length === 0 || rolling.has(task.id)) {
      const own = {
        start: task.start,
        end: task.end,
        progress: Math.max(0, Math.min(1, task.progress ?? 0)),
      }
      rollupCache.set(task.id, own)
      return own
    }

    rolling.add(task.id)
    let minStart = ""
    let maxEnd = ""
    let weightSum = 0
    let weightedProgress = 0
    for (const child of children) {
      const r = getRollup(child)
      if (!minStart || r.start < minStart) minStart = r.start
      if (!maxEnd || r.end > maxEnd) maxEnd = r.end
      const weight = Math.max(1, diffCalendarDays(r.start, r.end) + 1)
      weightSum += weight
      weightedProgress += r.progress * weight
    }
    rolling.delete(task.id)

    const result = {
      start: minStart || task.start,
      end: maxEnd || task.end,
      progress: weightSum > 0 ? weightedProgress / weightSum : 0,
    }
    rollupCache.set(task.id, result)
    return result
  }

  const result: GanttVisibleRow[] = []
  const visited = new Set<string>()

  const visit = (task: GanttTask, depth: number) => {
    if (visited.has(task.id)) return
    visited.add(task.id)
    const children = childrenMap.get(task.id) ?? []
    const hasChildren = children.length > 0
    const isExpanded = !collapsedIds.has(task.id)
    const rollup = getRollup(task)

    result.push({
      task,
      depth,
      isSummary: hasChildren,
      isExpanded,
      hasChildren,
      effectiveStart: rollup.start,
      effectiveEnd: rollup.end,
      effectiveProgress: rollup.progress,
    })

    if (hasChildren && isExpanded) {
      for (const child of children) {
        visit(child, depth + 1)
      }
    }
  }

  const roots = tasks.filter(
    (t) => !t.parent || t.parent === t.id || !byId.has(t.parent)
  )
  for (const root of roots) {
    visit(root, 0)
  }
  return result
}

export function wouldCreateCycle(
  dependencies: GanttDependency[],
  candidate: GanttDependency
): boolean {
  if (candidate.from === candidate.to) return true
  const adj = new Map<string, string[]>()
  for (const dep of dependencies) {
    const list = adj.get(dep.from)
    if (list) list.push(dep.to)
    else adj.set(dep.from, [dep.to])
  }

  // Check if candidate.from is reachable from candidate.to
  const stack = [candidate.to]
  const seen = new Set<string>()
  while (stack.length > 0) {
    const node = stack.pop()!
    if (node === candidate.from) return true
    if (seen.has(node)) continue
    seen.add(node)
    const nexts = adj.get(node)
    if (nexts) {
      for (const n of nexts) stack.push(n)
    }
  }
  return false
}

export function topologicalSortTasks(
  taskIds: string[],
  dependencies: GanttDependency[]
): string[] | null {
  const idSet = new Set(taskIds)
  const inDegree = new Map<string, number>()
  const adj = new Map<string, string[]>()

  for (const id of taskIds) {
    inDegree.set(id, 0)
  }

  for (const dep of dependencies) {
    if (!idSet.has(dep.from) || !idSet.has(dep.to)) continue
    if (dep.from === dep.to) return null
    const list = adj.get(dep.from)
    if (list) list.push(dep.to)
    else adj.set(dep.from, [dep.to])
    inDegree.set(dep.to, (inDegree.get(dep.to) ?? 0) + 1)
  }

  const queue: string[] = []
  for (const [id, deg] of inDegree) {
    if (deg === 0) queue.push(id)
  }

  const order: string[] = []
  while (queue.length > 0) {
    const id = queue.shift()!
    order.push(id)
    const nexts = adj.get(id)
    if (!nexts) continue
    for (const nextId of nexts) {
      const nextDeg = (inDegree.get(nextId) ?? 0) - 1
      inDegree.set(nextId, nextDeg)
      if (nextDeg === 0) queue.push(nextId)
    }
  }

  return order.length === taskIds.length ? order : null
}

function requiredStartForDependency(
  dep: GanttDependency,
  fromTask: GanttTask,
  toWorkingDuration: number,
  calendar?: GanttCalendar
): string {
  const lag = dep.lag ?? 0
  switch (dep.type) {
    case "finish-to-start":
      return snapToNextWorkingDay(
        addWorkingDays(fromTask.end, 1 + lag, calendar),
        calendar
      )
    case "start-to-start":
      return snapToNextWorkingDay(
        lag === 0
          ? fromTask.start
          : addWorkingDays(fromTask.start, lag, calendar),
        calendar
      )
    case "finish-to-finish": {
      const minEnd =
        lag === 0 ? fromTask.end : addWorkingDays(fromTask.end, lag, calendar)
      const snappedEnd = snapToNextWorkingDay(minEnd, calendar)
      return toWorkingDuration <= 1
        ? snappedEnd
        : addWorkingDays(snappedEnd, -(toWorkingDuration - 1), calendar)
    }
    case "start-to-finish": {
      const minEnd =
        lag === 0
          ? fromTask.start
          : addWorkingDays(fromTask.start, lag, calendar)
      const snappedEnd = snapToNextWorkingDay(minEnd, calendar)
      return toWorkingDuration <= 1
        ? snappedEnd
        : addWorkingDays(snappedEnd, -(toWorkingDuration - 1), calendar)
    }
  }
}

export function rescheduleCascade(
  tasks: GanttTask[],
  dependencies: GanttDependency[],
  changedTaskId: string,
  calendar?: GanttCalendar
): { tasks: GanttTask[]; affectedIds: string[] } {
  const taskIds = tasks.map((t) => t.id)
  if (topologicalSortTasks(taskIds, dependencies) === null) {
    return { tasks, affectedIds: [] }
  }

  const map = new Map(tasks.map((t) => [t.id, { ...t }]))
  const outgoing = new Map<string, GanttDependency[]>()
  const incoming = new Map<string, GanttDependency[]>()
  for (const dep of dependencies) {
    const outList = outgoing.get(dep.from)
    if (outList) outList.push(dep)
    else outgoing.set(dep.from, [dep])
    const inList = incoming.get(dep.to)
    if (inList) inList.push(dep)
    else incoming.set(dep.to, [dep])
  }

  // Enforce incoming constraints on changedTaskId so moving earlier cannot violate predecessors
  const changedTask = map.get(changedTaskId)
  if (changedTask) {
    const duration = countWorkingDays(
      changedTask.start,
      changedTask.end,
      calendar
    )
    let clampedStart = changedTask.start
    for (const dep of incoming.get(changedTaskId) ?? []) {
      const fromTask = map.get(dep.from)
      if (!fromTask) continue
      const minStart = requiredStartForDependency(
        dep,
        fromTask,
        duration,
        calendar
      )
      if (minStart > clampedStart) clampedStart = minStart
    }
    if (clampedStart > changedTask.start) {
      changedTask.start = clampedStart
      changedTask.end =
        duration <= 1
          ? clampedStart
          : addWorkingDays(clampedStart, duration - 1, calendar)
    }
  }

  const affected = new Set<string>([changedTaskId])
  const queue: string[] = [changedTaskId]

  while (queue.length > 0) {
    const fromId = queue.shift()!
    const fromTask = map.get(fromId)
    if (!fromTask) continue
    const deps = outgoing.get(fromId)
    if (!deps) continue

    for (const dep of deps) {
      const toTask = map.get(dep.to)
      if (!toTask) continue
      const duration = countWorkingDays(toTask.start, toTask.end, calendar)
      const minStart = requiredStartForDependency(
        dep,
        fromTask,
        duration,
        calendar
      )
      if (toTask.start < minStart) {
        toTask.start = minStart
        toTask.end =
          duration <= 1
            ? minStart
            : addWorkingDays(minStart, duration - 1, calendar)
        affected.add(toTask.id)
        queue.push(toTask.id)
      }
    }
  }

  return {
    tasks: tasks.map((t) => map.get(t.id)!),
    affectedIds: Array.from(affected),
  }
}

export function computeCriticalPath(
  tasks: GanttTask[],
  dependencies: GanttDependency[],
  calendar?: GanttCalendar
): Set<string> {
  if (tasks.length === 0) return new Set()
  const parentIds = new Set(
    tasks.map((t) => t.parent).filter((p): p is string => Boolean(p))
  )
  const leafTasks = tasks.filter((t) => !parentIds.has(t.id))
  const leafIds = leafTasks.map((t) => t.id)
  const order = topologicalSortTasks(leafIds, dependencies)
  if (!order) return new Set()

  const leafSet = new Set(leafIds)
  const byId = new Map(leafTasks.map((t) => [t.id, t]))
  const durations = new Map<string, number>()
  for (const t of leafTasks) {
    durations.set(t.id, countWorkingDays(t.start, t.end, calendar))
  }

  const incoming = new Map<string, GanttDependency[]>()
  const outgoing = new Map<string, GanttDependency[]>()
  for (const dep of dependencies) {
    if (!leafSet.has(dep.from) || !leafSet.has(dep.to)) continue
    const inList = incoming.get(dep.to)
    if (inList) inList.push(dep)
    else incoming.set(dep.to, [dep])
    const outList = outgoing.get(dep.from)
    if (outList) outList.push(dep)
    else outgoing.set(dep.from, [dep])
  }

  // Forward pass (in working-day offset units)
  const es = new Map<string, number>()
  const ef = new Map<string, number>()
  for (const id of order) {
    const dur = durations.get(id) ?? 1
    let earlyStart = 0
    for (const dep of incoming.get(id) ?? []) {
      const fromEs = es.get(dep.from) ?? 0
      const fromEf = ef.get(dep.from) ?? 0
      const lag = dep.lag ?? 0
      let req = 0
      if (dep.type === "finish-to-start") req = fromEf + lag
      else if (dep.type === "start-to-start") req = fromEs + lag
      else if (dep.type === "finish-to-finish") req = fromEf + lag - dur
      else req = fromEs + lag - dur
      if (req > earlyStart) earlyStart = req
    }
    es.set(id, earlyStart)
    ef.set(id, earlyStart + dur)
  }

  let projectEnd = 0
  for (const val of ef.values()) {
    if (val > projectEnd) projectEnd = val
  }

  // Backward pass
  const ls = new Map<string, number>()
  const lf = new Map<string, number>()
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i]!
    const dur = durations.get(id) ?? 1
    let lateFinish = projectEnd
    for (const dep of outgoing.get(id) ?? []) {
      const toLs = ls.get(dep.to) ?? projectEnd
      const toLf = lf.get(dep.to) ?? projectEnd
      const lag = dep.lag ?? 0
      let allowedFinish = projectEnd
      if (dep.type === "finish-to-start") allowedFinish = toLs - lag
      else if (dep.type === "start-to-start") allowedFinish = toLs - lag + dur
      else if (dep.type === "finish-to-finish") allowedFinish = toLf - lag
      else allowedFinish = toLf - lag + dur
      if (allowedFinish < lateFinish) lateFinish = allowedFinish
    }
    lf.set(id, lateFinish)
    ls.set(id, lateFinish - dur)
  }

  const critical = new Set<string>()
  for (const id of order) {
    if (!byId.has(id)) continue
    const slack = (ls.get(id) ?? 0) - (es.get(id) ?? 0)
    if (slack <= 0) critical.add(id)
  }
  return critical
}

export function getTimelineBounds(
  rows: GanttVisibleRow[],
  zoom: GanttZoom
): { start: string; end: string; totalDays: number } {
  if (rows.length === 0) {
    const start = "2027-01-01"
    const end = "2027-02-01"
    return { start, end, totalDays: diffCalendarDays(start, end) + 1 }
  }
  let minStart = rows[0]!.effectiveStart
  let maxEnd = rows[0]!.effectiveEnd
  for (const row of rows) {
    if (row.effectiveStart < minStart) minStart = row.effectiveStart
    if (row.effectiveEnd > maxEnd) maxEnd = row.effectiveEnd
  }
  const pad = zoom === "day" ? 3 : zoom === "week" ? 7 : 14
  const start = addCalendarDays(minStart, -pad)
  const end = addCalendarDays(maxEnd, pad)
  return {
    start,
    end,
    totalDays: Math.max(1, diffCalendarDays(start, end) + 1),
  }
}

export function dateToX(
  iso: string,
  originIso: string,
  pxPerDay: number
): number {
  return diffCalendarDays(originIso, iso) * pxPerDay
}

export function xToDate(
  x: number,
  originIso: string,
  pxPerDay: number
): string {
  const days = Math.round(x / pxPerDay)
  return addCalendarDays(originIso, days)
}

export function snapDeltaDays(rawDays: number, zoom: GanttZoom): number {
  const unit = ZOOM_SNAP_DAYS[zoom]
  if (unit <= 1) return Math.round(rawDays)
  return Math.round(rawDays / unit) * unit
}

export function scrollLeftForZoomAnchor(
  oldScrollLeft: number,
  pointerOffsetX: number,
  oldPxPerDay: number,
  newPxPerDay: number
): number {
  if (oldPxPerDay <= 0) return 0
  const daysAtPointer = (oldScrollLeft + pointerOffsetX) / oldPxPerDay
  return Math.max(0, daysAtPointer * newPxPerDay - pointerOffsetX)
}

export function buildTimelineTicks(
  startIso: string,
  endIso: string,
  zoom: GanttZoom
): GanttTick[] {
  const pxPerDay = ZOOM_PX_PER_DAY[zoom]
  const totalDays = Math.max(1, diffCalendarDays(startIso, endIso) + 1)
  const ticks: GanttTick[] = []

  if (zoom === "day") {
    for (let d = 0; d < totalDays; d++) {
      const iso = addCalendarDays(startIso, d)
      const parsed = parseIsoDate(iso)
      const label = parsed
        ? `${MONTH_NAMES_SHORT[parsed.getUTCMonth()]} ${parsed.getUTCDate()}`
        : iso
      ticks.push({ iso, label, x: d * pxPerDay, width: pxPerDay })
    }
    return ticks
  }

  if (zoom === "week") {
    for (let d = 0; d < totalDays; d += 7) {
      const iso = addCalendarDays(startIso, d)
      const span = Math.min(7, totalDays - d)
      const parsed = parseIsoDate(iso)
      const label = parsed
        ? `${MONTH_NAMES_SHORT[parsed.getUTCMonth()]} ${parsed.getUTCDate()}`
        : iso
      ticks.push({ iso, label, x: d * pxPerDay, width: span * pxPerDay })
    }
    return ticks
  }

  if (zoom === "month") {
    let cursor = parseIsoDate(startIso)
    if (!cursor) return ticks
    let guard = 0
    while (guard++ < 240) {
      const y = cursor.getUTCFullYear()
      const m = cursor.getUTCMonth()
      const tickIso = formatIsoDate(cursor)
      const nextMonth = new Date(0)
      nextMonth.setUTCFullYear(y, m + 1, 1)
      const endMs = parseIsoDate(endIso)?.getTime() ?? cursor.getTime()
      const spanDays = Math.max(
        1,
        Math.round(
          (Math.min(nextMonth.getTime(), endMs + DAY_MS) - cursor.getTime()) /
            DAY_MS
        )
      )
      ticks.push({
        iso: tickIso,
        label: `${MONTH_NAMES_SHORT[m]} ${y}`,
        x: diffCalendarDays(startIso, tickIso) * pxPerDay,
        width: spanDays * pxPerDay,
      })
      if (nextMonth.getTime() > endMs) break
      cursor = nextMonth
    }
    return ticks
  }

  // Quarter zoom
  let cursor = parseIsoDate(startIso)
  if (!cursor) return ticks
  let guard = 0
  while (guard++ < 120) {
    const y = cursor.getUTCFullYear()
    const m = cursor.getUTCMonth()
    const q = Math.floor(m / 3)
    const tickIso = formatIsoDate(cursor)
    const nextQuarter = new Date(0)
    nextQuarter.setUTCFullYear(y, (q + 1) * 3, 1)
    const endMs = parseIsoDate(endIso)?.getTime() ?? cursor.getTime()
    const spanDays = Math.max(
      1,
      Math.round(
        (Math.min(nextQuarter.getTime(), endMs + DAY_MS) - cursor.getTime()) /
          DAY_MS
      )
    )
    ticks.push({
      iso: tickIso,
      label: `Q${q + 1} ${y}`,
      x: diffCalendarDays(startIso, tickIso) * pxPerDay,
      width: spanDays * pxPerDay,
    })
    if (nextQuarter.getTime() > endMs) break
    cursor = nextQuarter
  }
  return ticks
}

export function buildDependencyPath(
  fromRect: GanttBarRect,
  toRect: GanttBarRect,
  type: GanttDependencyType
): string {
  const fromEnd = type === "finish-to-start" || type === "finish-to-finish"
  const toStart = type === "finish-to-start" || type === "start-to-start"

  const x1 = fromEnd ? fromRect.x + fromRect.width : fromRect.x
  const y1 = fromRect.y + fromRect.height / 2
  const x2 = toStart ? toRect.x : toRect.x + toRect.width
  const y2 = toRect.y + toRect.height / 2

  const outX = fromEnd ? x1 + 12 : x1 - 12
  const inX = toStart ? x2 - 12 : x2 + 12

  if (
    (fromEnd && toStart && outX <= inX) ||
    (!fromEnd && !toStart && outX >= inX)
  ) {
    const midX = (x1 + x2) / 2
    return `M ${x1} ${y1} L ${midX} ${y1} L ${midX} ${y2} L ${x2} ${y2}`
  }

  // Route around bars via a horizontal channel between rows
  const midY = y1 <= y2 ? fromRect.y + fromRect.height + 6 : fromRect.y - 6
  return `M ${x1} ${y1} L ${outX} ${y1} L ${outX} ${midY} L ${inX} ${midY} L ${inX} ${y2} L ${x2} ${y2}`
}
