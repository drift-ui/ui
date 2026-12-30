"use client"

import * as React from "react"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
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
  DEFAULT_WORKING_DAYS,
  diffCalendarDays,
  formatDateRange,
  getTimelineBounds,
  isWorkingDay,
  rescheduleCascade,
  resolveDragDates,
  scrollLeftForZoomAnchor,
  snapDeltaDays,
  wouldCreateCycle,
  ZOOM_PX_PER_DAY,
  ZOOM_SNAP_DAYS,
  type GanttBarRect,
  type GanttCalendar,
  type GanttChange,
  type GanttDateDragMode,
  type GanttDependency,
  type GanttTask,
  type GanttZoom,
} from "@/registry/default/lib/gantt-chart-utils"
import { cn } from "@/registry/default/lib/utils"
import {
  rowOffsets,
  scrollTopToReveal,
  visibleRange,
} from "@/registry/default/lib/virtual-list-utils"

export type {
  GanttCalendar,
  GanttChange,
  GanttDependency,
  GanttDependencyType,
  GanttTask,
  GanttVisibleRow,
  GanttZoom,
} from "@/registry/default/lib/gantt-chart-utils"

export interface GanttChartProps extends Omit<
  React.ComponentProps<"div">,
  "onChange"
> {
  tasks?: GanttTask[]
  defaultTasks?: GanttTask[]
  onTasksChange?: (tasks: GanttTask[], change?: GanttChange) => void
  dependencies?: GanttDependency[]
  defaultDependencies?: GanttDependency[]
  onDependenciesChange?: (
    dependencies: GanttDependency[],
    change?: GanttChange
  ) => void
  workingDays?: number[]
  holidays?: string[]
  zoom?: GanttZoom
  defaultZoom?: GanttZoom
  onZoomChange?: (zoom: GanttZoom) => void
  showCriticalPath?: boolean
  defaultShowCriticalPath?: boolean
  onShowCriticalPathChange?: (show: boolean) => void
  rowHeight?: number
  headerHeight?: number
  paneWidth?: number
  height?: number | string
  overscan?: number
}

const ZOOM_OPTIONS: { value: GanttZoom; label: string }[] = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "quarter", label: "Quarter" },
]

const BAR_HEIGHT = 24
const SUMMARY_BAR_HEIGHT = 8
const MIN_BAR_WIDTH = 8
const LABEL_CHAR_WIDTH = 6
const LABEL_PADDING = 20
const INITIAL_SCROLL_GAP = 24
const MAX_PANE_RATIO = 0.4

function estimateLabelWidth(label: string) {
  return label.length * LABEL_CHAR_WIDTH + LABEL_PADDING
}

interface GanttDragPreview {
  taskId: string
  mode: GanttDateDragMode | "progress"
  tasks: GanttTask[]
}

function GanttChart({
  tasks: tasksProp,
  defaultTasks = [],
  onTasksChange,
  dependencies: depsProp,
  defaultDependencies = [],
  onDependenciesChange,
  workingDays = DEFAULT_WORKING_DAYS,
  holidays = [],
  zoom: zoomProp,
  defaultZoom = "week",
  onZoomChange,
  showCriticalPath: showCriticalProp,
  defaultShowCriticalPath = false,
  onShowCriticalPathChange,
  rowHeight = 38,
  headerHeight = 48,
  paneWidth: maxPaneWidth = 200,
  height = 420,
  overscan = 6,
  className,
  ...props
}: GanttChartProps) {
  const { value: tasks, setValue: setTasks } = useControllableState<
    GanttTask[]
  >({
    value: tasksProp,
    defaultValue: defaultTasks,
  })
  const { value: dependencies, setValue: setDependencies } =
    useControllableState<GanttDependency[]>({
      value: depsProp,
      defaultValue: defaultDependencies,
    })
  const { value: zoom, setValue: setZoom } = useControllableState<GanttZoom>({
    value: zoomProp,
    defaultValue: defaultZoom,
    onChange: onZoomChange,
  })
  const { value: showCriticalPath, setValue: setShowCriticalPath } =
    useControllableState<boolean>({
      value: showCriticalProp,
      defaultValue: defaultShowCriticalPath,
      onChange: onShowCriticalPathChange,
    })

  const calendar = React.useMemo<GanttCalendar>(
    () => ({ workingDays, holidays }),
    [workingDays, holidays]
  )

  const [collapsedIds, setCollapsedIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [rawFocusedId, setFocusedId] = React.useState<string | null>(null)
  const [announcement, setAnnouncement] = React.useState("")
  const [linkingFromId, setLinkingFromId] = React.useState<string | null>(null)

  const [dragPreview, setDragPreview] = React.useState<GanttDragPreview | null>(
    null
  )

  const committedRows = React.useMemo(
    () => buildVisibleRows(tasks, collapsedIds),
    [tasks, collapsedIds]
  )
  const visibleRows = React.useMemo(
    () =>
      dragPreview
        ? buildVisibleRows(dragPreview.tasks, collapsedIds)
        : committedRows,
    [dragPreview, collapsedIds, committedRows]
  )

  const focusedId = React.useMemo(() => {
    if (visibleRows.length === 0) return null
    if (rawFocusedId && visibleRows.some((r) => r.task.id === rawFocusedId)) {
      return rawFocusedId
    }
    return visibleRows[0]!.task.id
  }, [rawFocusedId, visibleRows])

  const criticalIds = React.useMemo(
    () =>
      showCriticalPath
        ? computeCriticalPath(tasks, dependencies, calendar)
        : new Set<string>(),
    [showCriticalPath, tasks, dependencies, calendar]
  )

  const pxPerDay = ZOOM_PX_PER_DAY[zoom]
  const bounds = React.useMemo(
    () => getTimelineBounds(committedRows, zoom),
    [committedRows, zoom]
  )
  const ticks = React.useMemo(
    () => buildTimelineTicks(bounds.start, bounds.end, zoom),
    [bounds.start, bounds.end, zoom]
  )
  const tickGroups = React.useMemo(
    () => buildTimelineGroups(bounds.start, bounds.end, zoom),
    [bounds.start, bounds.end, zoom]
  )

  const rowOffsetsArr = React.useMemo(
    () => rowOffsets(visibleRows.length, () => rowHeight),
    [visibleRows.length, rowHeight]
  )
  const totalBodyHeight = rowOffsetsArr[visibleRows.length] ?? 0

  const scrollRef = React.useRef<HTMLDivElement>(null)
  const treeRef = React.useRef<HTMLDivElement>(null)
  const dragCleanupRef = React.useRef<(() => void) | null>(null)
  const markerId = React.useId().replace(/:/g, "")

  const [scrollState, setScrollState] = React.useState({
    top: 0,
    left: 0,
    height: typeof height === "number" ? height : 420,
    width: 800,
  })

  const paneWidth = Math.min(
    maxPaneWidth,
    Math.round(scrollState.width * MAX_PANE_RATIO)
  )
  const timelineWidth = Math.max(
    scrollState.width - paneWidth,
    bounds.totalDays * pxPerDay
  )
  const bodyHeight = Math.max(
    totalBodyHeight,
    scrollState.height - headerHeight
  )
  const firstTaskX =
    bounds.firstTaskStart === null
      ? null
      : dateToX(bounds.firstTaskStart, bounds.start, pxPerDay)

  const scaleRef = React.useRef<{ start: string; pxPerDay: number } | null>(
    null
  )
  React.useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    if (firstTaskX === null) {
      scaleRef.current = null
      return
    }
    const previous = scaleRef.current
    scaleRef.current = { start: bounds.start, pxPerDay }
    if (!previous) {
      el.scrollLeft = Math.max(0, firstTaskX - INITIAL_SCROLL_GAP)
      return
    }
    if (previous.start === bounds.start && previous.pxPerDay === pxPerDay) {
      return
    }
    const originShift =
      diffCalendarDays(bounds.start, previous.start) * previous.pxPerDay
    el.scrollLeft = scrollLeftForZoomAnchor(
      scrollState.left + originShift,
      Math.max(0, el.clientWidth - paneWidth) / 2,
      previous.pxPerDay,
      pxPerDay
    )
  }, [bounds.start, pxPerDay, firstTaskX, paneWidth, scrollState.left])

  React.useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
    }
  }, [])

  React.useEffect(() => {
    if (!linkingFromId) return
    const onCancel = () => setLinkingFromId(null)
    window.addEventListener("pointerup", onCancel)
    return () => window.removeEventListener("pointerup", onCancel)
  }, [linkingFromId])

  React.useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const updateSize = () => {
      setScrollState((prev) => ({
        ...prev,
        height: el.clientHeight || (typeof height === "number" ? height : 420),
        width: el.clientWidth || 800,
      }))
    }
    updateSize()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [height])

  const visRange = React.useMemo(() => {
    if (visibleRows.length === 0) return { first: 0, last: -1 }
    const range = visibleRange(
      rowOffsetsArr,
      scrollState.top,
      Math.max(rowHeight, scrollState.height - headerHeight)
    )
    return {
      first: Math.max(0, range.first - overscan),
      last: Math.min(visibleRows.length - 1, range.last + overscan),
    }
  }, [
    visibleRows.length,
    rowOffsetsArr,
    scrollState.top,
    scrollState.height,
    rowHeight,
    headerHeight,
    overscan,
  ])

  const rowIndexById = React.useMemo(() => {
    const map = new Map<string, number>()
    for (let i = 0; i < visibleRows.length; i++) {
      map.set(visibleRows[i]!.task.id, i)
    }
    return map
  }, [visibleRows])

  const barRectById = React.useMemo(() => {
    const map = new Map<string, GanttBarRect>()
    for (let i = 0; i < visibleRows.length; i++) {
      const row = visibleRows[i]!
      const x = dateToX(row.effectiveStart, bounds.start, pxPerDay)
      const days = Math.max(
        1,
        diffCalendarDays(row.effectiveStart, row.effectiveEnd) + 1
      )
      const barHeight = row.isSummary ? SUMMARY_BAR_HEIGHT : BAR_HEIGHT
      map.set(row.task.id, {
        x,
        y: rowOffsetsArr[i]! + Math.round((rowHeight - barHeight) / 2),
        width: Math.max(MIN_BAR_WIDTH, days * pxPerDay),
        height: barHeight,
      })
    }
    return map
  }, [visibleRows, bounds.start, pxPerDay, rowHeight, rowOffsetsArr])

  const rescheduleTask = React.useCallback(
    (taskId: string, dates: { start: string; end: string }) =>
      rescheduleCascade(
        tasks.map((t) => (t.id === taskId ? { ...t, ...dates } : t)),
        dependencies,
        taskId,
        calendar
      ),
    [tasks, dependencies, calendar]
  )

  const updateTaskDates = React.useCallback(
    (
      taskId: string,
      nextStart: string,
      nextEnd: string,
      changeType: GanttChange["type"]
    ) => {
      const { tasks: cascaded, affectedIds } = rescheduleTask(taskId, {
        start: nextStart,
        end: nextEnd,
      })
      const target = cascaded.find((t) => t.id === taskId)
      if (target) {
        setAnnouncement(
          `${target.name} scheduled ${target.start} to ${target.end}`
        )
      }
      setTasks(cascaded)
      onTasksChange?.(cascaded, {
        type: changeType,
        taskId,
        affectedIds,
      })
    },
    [rescheduleTask, setTasks, onTasksChange]
  )

  const updateTaskProgress = React.useCallback(
    (taskId: string, nextProgress: number) => {
      const clamped = Math.max(0, Math.min(1, nextProgress))
      const updated = tasks.map((t) =>
        t.id === taskId ? { ...t, progress: clamped } : t
      )
      setTasks(updated)
      onTasksChange?.(updated, {
        type: "progress",
        taskId,
        affectedIds: [taskId],
      })
      const target = updated.find((t) => t.id === taskId)
      if (target) {
        setAnnouncement(`${target.name} progress ${Math.round(clamped * 100)}%`)
      }
    },
    [tasks, setTasks, onTasksChange]
  )

  const addDependency = React.useCallback(
    (fromId: string, toId: string) => {
      const candidate: GanttDependency = {
        from: fromId,
        to: toId,
        type: "finish-to-start",
      }
      if (
        dependencies.some(
          (d) =>
            d.from === candidate.from &&
            d.to === candidate.to &&
            d.type === candidate.type
        )
      ) {
        return
      }
      if (wouldCreateCycle(dependencies, candidate)) {
        setAnnouncement("Cannot add dependency: would create a cycle")
        return
      }
      const nextDeps = [...dependencies, candidate]
      setDependencies(nextDeps)
      const { tasks: cascaded, affectedIds } = rescheduleCascade(
        tasks,
        nextDeps,
        fromId,
        calendar
      )
      setTasks(cascaded)
      const change: GanttChange = {
        type: "dependency-add",
        dependency: candidate,
        affectedIds,
      }
      onDependenciesChange?.(nextDeps, change)
      onTasksChange?.(cascaded, change)
      setAnnouncement(`Linked ${fromId} to ${toId}`)
    },
    [
      dependencies,
      setDependencies,
      tasks,
      calendar,
      setTasks,
      onDependenciesChange,
      onTasksChange,
    ]
  )

  const toggleCollapse = React.useCallback((taskId: string) => {
    setCollapsedIds((prev) => {
      const next = new Set(prev)
      if (next.has(taskId)) next.delete(taskId)
      else next.add(taskId)
      return next
    })
  }, [])

  const handleZoomSelect = React.useCallback(
    (nextZoom: GanttZoom) => {
      if (nextZoom === zoom) return
      setZoom(nextZoom)
      setAnnouncement(`Zoom set to ${nextZoom}`)
    },
    [zoom, setZoom]
  )

  const handleBarDragStart = (
    e: React.PointerEvent<HTMLElement>,
    task: GanttTask,
    mode: GanttDateDragMode | "progress"
  ) => {
    e.preventDefault()
    e.stopPropagation()
    dragCleanupRef.current?.()
    setFocusedId(task.id)

    const startX = e.clientX
    const origProgress = task.progress ?? 0
    const barWidth = barRectById.get(task.id)?.width ?? 40
    const progressAt = (dx: number) =>
      Math.max(0, Math.min(1, origProgress + dx / barWidth))
    let previewedDays = 0

    const onMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX
      if (mode === "progress") {
        const progress = progressAt(dx)
        setDragPreview({
          taskId: task.id,
          mode,
          tasks: tasks.map((t) => (t.id === task.id ? { ...t, progress } : t)),
        })
        return
      }
      const deltaDays = snapDeltaDays(dx / pxPerDay, zoom)
      if (deltaDays === previewedDays) return
      previewedDays = deltaDays
      if (deltaDays === 0) {
        setDragPreview(null)
        return
      }
      const dates = resolveDragDates(task, mode, deltaDays, calendar)
      setDragPreview({
        taskId: task.id,
        mode,
        tasks: rescheduleTask(task.id, dates).tasks,
      })
    }
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", cleanup)
      setDragPreview(null)
      if (dragCleanupRef.current === cleanup) {
        dragCleanupRef.current = null
      }
    }
    const onUp = (upEvent: PointerEvent) => {
      const dx = upEvent.clientX - startX
      cleanup()
      if (Math.abs(dx) < 2) return

      if (mode === "progress") {
        updateTaskProgress(task.id, progressAt(dx))
        return
      }

      const deltaDays = snapDeltaDays(dx / pxPerDay, zoom)
      if (deltaDays === 0) return
      const dates = resolveDragDates(task, mode, deltaDays, calendar)
      updateTaskDates(task.id, dates.start, dates.end, mode)
    }

    dragCleanupRef.current = cleanup
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", cleanup)
  }

  const handleTreeKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!focusedId || visibleRows.length === 0) return
    const currentIndex = rowIndexById.get(focusedId) ?? 0
    const currentRow = visibleRows[currentIndex]!

    if (e.key === "ArrowDown") {
      e.preventDefault()
      const nextIdx = Math.min(visibleRows.length - 1, currentIndex + 1)
      const nextRow = visibleRows[nextIdx]!
      setFocusedId(nextRow.task.id)
      const el = scrollRef.current
      if (el) {
        el.scrollTop = scrollTopToReveal(
          rowOffsetsArr,
          nextIdx,
          el.scrollTop,
          Math.max(rowHeight, el.clientHeight - headerHeight)
        )
      }
      return
    }

    if (e.key === "ArrowUp") {
      e.preventDefault()
      const prevIdx = Math.max(0, currentIndex - 1)
      const prevRow = visibleRows[prevIdx]!
      setFocusedId(prevRow.task.id)
      const el = scrollRef.current
      if (el) {
        el.scrollTop = scrollTopToReveal(
          rowOffsetsArr,
          prevIdx,
          el.scrollTop,
          Math.max(rowHeight, el.clientHeight - headerHeight)
        )
      }
      return
    }

    if ((e.key === "Enter" || e.key === " ") && currentRow.hasChildren) {
      e.preventDefault()
      toggleCollapse(currentRow.task.id)
      setAnnouncement(
        `${currentRow.task.name} ${currentRow.isExpanded ? "collapsed" : "expanded"}`
      )
      return
    }

    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      if (currentRow.isSummary) {
        if (e.key === "ArrowRight" && !currentRow.isExpanded) {
          e.preventDefault()
          toggleCollapse(currentRow.task.id)
        } else if (e.key === "ArrowLeft" && currentRow.isExpanded) {
          e.preventDefault()
          toggleCollapse(currentRow.task.id)
        }
        return
      }

      e.preventDefault()
      const unit = ZOOM_SNAP_DAYS[zoom]
      const delta = e.key === "ArrowRight" ? unit : -unit
      const task = currentRow.task

      if (e.shiftKey) {
        const nextEnd = addWorkingDays(task.end, delta, calendar)
        if (nextEnd >= task.start) {
          updateTaskDates(task.id, task.start, nextEnd, "resize-end")
        }
      } else {
        const workDur = countWorkingDays(task.start, task.end, calendar)
        const nextStart = addWorkingDays(task.start, delta, calendar)
        const nextEnd =
          workDur <= 1
            ? nextStart
            : addWorkingDays(nextStart, workDur - 1, calendar)
        updateTaskDates(task.id, nextStart, nextEnd, "move")
      }
    }
  }

  // Compute weekend/holiday bands only for day/week zoom in visible X viewport
  const nonWorkingBands = React.useMemo(() => {
    if (zoom !== "day" && zoom !== "week") return []
    const firstVisibleDay = Math.max(
      0,
      Math.floor(scrollState.left / pxPerDay) - 2
    )
    const viewportTimelineW = Math.max(400, scrollState.width - paneWidth)
    const lastVisibleDay = Math.min(
      bounds.totalDays - 1,
      Math.ceil((scrollState.left + viewportTimelineW) / pxPerDay) + 2
    )
    const bands: { iso: string; x: number }[] = []
    for (let d = firstVisibleDay; d <= lastVisibleDay; d++) {
      const iso = addCalendarDays(bounds.start, d)
      if (!isWorkingDay(iso, calendar)) {
        bands.push({ iso, x: d * pxPerDay })
      }
    }
    return bands
  }, [
    zoom,
    scrollState.left,
    scrollState.width,
    paneWidth,
    pxPerDay,
    bounds.start,
    bounds.totalDays,
    calendar,
  ])

  const renderedIndices: number[] = []
  for (let i = visRange.first; i <= visRange.last; i++) {
    renderedIndices.push(i)
  }

  // Only render dependency arrows touching at least one visible row
  const visibleArrows = React.useMemo(() => {
    if (visRange.last < visRange.first) return []
    const arrows: {
      key: string
      d: string
      critical: boolean
    }[] = []
    for (const dep of dependencies) {
      const fromIdx = rowIndexById.get(dep.from)
      const toIdx = rowIndexById.get(dep.to)
      if (fromIdx === undefined || toIdx === undefined) continue
      const touchesVisible =
        (fromIdx >= visRange.first && fromIdx <= visRange.last) ||
        (toIdx >= visRange.first && toIdx <= visRange.last)
      if (!touchesVisible) continue
      const fromRect = barRectById.get(dep.from)
      const toRect = barRectById.get(dep.to)
      if (!fromRect || !toRect) continue
      arrows.push({
        key: `${dep.from}-${dep.to}-${dep.type}`,
        d: buildDependencyPath(fromRect, toRect, dep.type),
        critical: criticalIds.has(dep.from) && criticalIds.has(dep.to),
      })
    }
    return arrows
  }, [dependencies, rowIndexById, visRange, barRectById, criticalIds])

  return (
    <div
      data-slot="gantt-chart"
      data-linking={linkingFromId ? "true" : undefined}
      className={cn(
        "group/gantt flex w-full flex-col overflow-hidden rounded-box border border-border bg-background text-foreground",
        className
      )}
      {...props}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-2">
        <div
          role="group"
          aria-label="Timeline zoom"
          className="flex items-center rounded-md bg-muted p-0.5"
        >
          {ZOOM_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={zoom === opt.value}
              onClick={() => handleZoomSelect(opt.value)}
              className={cn(
                "h-6 rounded-sm px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-9",
                zoom === opt.value
                  ? "bg-background text-foreground shadow-xs dark:bg-input"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          aria-pressed={showCriticalPath}
          onClick={() => setShowCriticalPath(!showCriticalPath)}
          className={cn(
            "h-7 rounded-md border px-2.5 text-xs font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:h-10",
            showCriticalPath
              ? "border-destructive/40 bg-destructive/10 text-foreground"
              : "border-transparent text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
        >
          Critical path
        </button>
      </div>

      {/* Unified vertical scroll viewport (task tree + timeline locked together) */}
      <div
        ref={scrollRef}
        style={{ height }}
        onScroll={(e) => {
          const el = e.currentTarget
          setScrollState((prev) => ({
            ...prev,
            top: el.scrollTop,
            left: el.scrollLeft,
          }))
        }}
        className="group/viewport relative overflow-auto outline-none"
      >
        <div
          style={{
            width: paneWidth + timelineWidth,
            height: headerHeight + bodyHeight,
            position: "relative",
          }}
        >
          {/* Sticky header */}
          <div
            style={{
              height: headerHeight,
              width: paneWidth + timelineWidth,
            }}
            className="sticky top-0 z-30 flex border-b border-border bg-background"
          >
            <div
              style={{ width: paneWidth, left: 0 }}
              className="sticky left-0 z-40 flex h-full shrink-0 items-center border-r border-border bg-background px-3 text-xs font-medium text-muted-foreground"
            >
              Task
            </div>
            <div className="relative h-full flex-1">
              {tickGroups.map((group) => (
                <div
                  key={group.iso}
                  style={{ left: group.x, width: group.width }}
                  className="absolute top-0 flex h-1/2 items-end"
                >
                  {estimateLabelWidth(group.label) <= group.width && (
                    <span
                      style={{ left: paneWidth }}
                      className="sticky max-w-full truncate px-2 text-xs font-medium text-foreground"
                    >
                      {group.label}
                    </span>
                  )}
                </div>
              ))}
              {ticks.map((tick) => (
                <div
                  key={tick.iso}
                  style={{ left: tick.x, width: tick.width }}
                  className={cn(
                    "absolute bottom-0 flex h-1/2 items-center overflow-hidden text-[11px] whitespace-nowrap text-muted-foreground tabular-nums",
                    zoom === "day" ? "justify-center" : "px-2"
                  )}
                >
                  {tick.label}
                </div>
              ))}
            </div>
          </div>

          {/* Body row: horizontally sticky tree pane + timeline locked vertically */}
          <div
            style={{
              width: paneWidth + timelineWidth,
              height: bodyHeight,
            }}
            className="relative flex"
          >
            {/* Left horizontally-sticky tree pane */}
            <div
              ref={treeRef}
              role="tree"
              aria-label="Project tasks"
              aria-activedescendant={
                focusedId ? `gantt-item-${markerId}-${focusedId}` : undefined
              }
              tabIndex={0}
              onKeyDown={handleTreeKeyDown}
              style={{
                width: paneWidth,
                height: bodyHeight,
                left: 0,
              }}
              className="group/tree sticky left-0 z-20 shrink-0 border-r border-border bg-background outline-none"
            >
              {renderedIndices.map((idx) => {
                const row = visibleRows[idx]!
                const isFocused = focusedId === row.task.id
                return (
                  <div
                    key={row.task.id}
                    id={`gantt-item-${markerId}-${row.task.id}`}
                    role="treeitem"
                    aria-level={row.depth + 1}
                    aria-selected={isFocused}
                    aria-expanded={row.hasChildren ? row.isExpanded : undefined}
                    data-slot="gantt-tree-item"
                    data-task-id={row.task.id}
                    data-focused={isFocused ? "true" : undefined}
                    onClick={() => {
                      setFocusedId(row.task.id)
                      treeRef.current?.focus({ preventScroll: true })
                    }}
                    style={{
                      top: rowOffsetsArr[idx]!,
                      height: rowHeight,
                      paddingLeft: 10 + row.depth * 16,
                    }}
                    className={cn(
                      "absolute right-0 left-0 flex cursor-pointer items-center gap-1.5 border-b border-border/50 pr-2 text-xs select-none hover:bg-muted/60",
                      isFocused &&
                        "group-focus-within/viewport:bg-muted group-focus-visible/tree:ring-2 group-focus-visible/tree:ring-ring group-focus-visible/tree:ring-inset",
                      row.isSummary && "font-medium"
                    )}
                  >
                    {row.hasChildren ? (
                      <button
                        type="button"
                        aria-label={
                          row.isExpanded
                            ? `Collapse ${row.task.name}`
                            : `Expand ${row.task.name}`
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          toggleCollapse(row.task.id)
                        }}
                        className="flex size-4 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        {row.isExpanded ? (
                          <ChevronDownIcon className="size-3.5" />
                        ) : (
                          <ChevronRightIcon className="size-3.5" />
                        )}
                      </button>
                    ) : (
                      <span className="size-4 shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">{row.task.name}</span>
                  </div>
                )
              })}
            </div>

            {/* Right timeline body */}
            <div
              style={{
                width: timelineWidth,
                height: bodyHeight,
                position: "relative",
              }}
              className="shrink-0"
            >
              {/* Weekend / holiday bands */}
              {nonWorkingBands.map((band) => (
                <div
                  key={band.iso}
                  aria-hidden="true"
                  style={{ left: band.x, width: pxPerDay }}
                  className="pointer-events-none absolute top-0 bottom-0 bg-muted/60"
                />
              ))}

              {zoom !== "day" &&
                ticks.map((tick) => (
                  <div
                    key={tick.iso}
                    aria-hidden="true"
                    style={{ left: tick.x }}
                    className="pointer-events-none absolute top-0 bottom-0 border-l border-border/50"
                  />
                ))}

              {/* Horizontal row dividers */}
              {renderedIndices.map((idx) => (
                <div
                  key={`grid-${visibleRows[idx]!.task.id}`}
                  aria-hidden="true"
                  style={{ top: rowOffsetsArr[idx]!, height: rowHeight }}
                  className="pointer-events-none absolute right-0 left-0 border-b border-border/50"
                />
              ))}

              {/* Dependency SVG arrows */}
              <svg
                aria-hidden="true"
                width={timelineWidth}
                height={bodyHeight}
                className="pointer-events-none absolute inset-0 overflow-visible"
              >
                <defs>
                  <marker
                    id={`arrow-${markerId}`}
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path
                      d="M 0 0 L 8 4 L 0 8 z"
                      className="fill-muted-foreground"
                    />
                  </marker>
                  <marker
                    id={`arrow-crit-${markerId}`}
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="5"
                    markerHeight="5"
                    orient="auto"
                  >
                    <path
                      d="M 0 0 L 8 4 L 0 8 z"
                      className="fill-destructive"
                    />
                  </marker>
                </defs>
                {visibleArrows.map((arrow) => (
                  <path
                    key={arrow.key}
                    d={arrow.d}
                    fill="none"
                    strokeWidth={1.25}
                    markerEnd={`url(#${arrow.critical ? `arrow-crit-${markerId}` : `arrow-${markerId}`})`}
                    className={
                      arrow.critical
                        ? "stroke-destructive"
                        : "stroke-muted-foreground/70"
                    }
                  />
                ))}
              </svg>

              {/* Task bars */}
              {renderedIndices.map((idx) => {
                const row = visibleRows[idx]!
                const rect = barRectById.get(row.task.id)!
                const isFocused = focusedId === row.task.id
                const isCritical = criticalIds.has(row.task.id)
                const progressPct = Math.round(row.effectiveProgress * 100)
                const isDragging = dragPreview?.taskId === row.task.id
                const dateRange = formatDateRange(
                  row.effectiveStart,
                  row.effectiveEnd
                )
                const dragLabel =
                  dragPreview?.mode === "progress"
                    ? `${progressPct}%`
                    : dateRange
                const label = isDragging ? dragLabel : row.task.name
                const isLabelInside = estimateLabelWidth(label) <= rect.width

                return (
                  <div
                    key={row.task.id}
                    data-slot="gantt-bar"
                    data-task-id={row.task.id}
                    data-summary={row.isSummary ? "true" : undefined}
                    data-critical={isCritical ? "true" : undefined}
                    data-dragging={isDragging ? "true" : undefined}
                    title={`${row.task.name}: ${dateRange} (${progressPct}%)`}
                    style={{
                      left: rect.x,
                      top: rect.y,
                      width: rect.width,
                      height: rect.height,
                    }}
                    onPointerDown={
                      row.isSummary
                        ? undefined
                        : (e) => handleBarDragStart(e, row.task, "move")
                    }
                    onPointerUp={() => {
                      if (linkingFromId && linkingFromId !== row.task.id) {
                        addDependency(linkingFromId, row.task.id)
                        setLinkingFromId(null)
                      }
                    }}
                    className={cn(
                      "group absolute flex items-center text-xs select-none",
                      row.isSummary
                        ? "rounded-full"
                        : "cursor-grab rounded-sm group-data-linking/gantt:hover:ring-2 group-data-linking/gantt:hover:ring-ring active:cursor-grabbing data-dragging:z-10 data-dragging:shadow-md",
                      isFocused &&
                        "group-focus-within/viewport:ring-2 group-focus-within/viewport:ring-ring"
                    )}
                  >
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit] bg-background"
                    >
                      <div
                        className={cn(
                          "absolute inset-0",
                          isCritical ? "bg-destructive/20" : "bg-primary/15"
                        )}
                      />
                      <div
                        style={{ width: `${progressPct}%` }}
                        className={cn(
                          "absolute inset-y-0 left-0",
                          isCritical ? "bg-destructive/30" : "bg-primary/20",
                          row.isSummary &&
                            (isCritical ? "bg-destructive" : "bg-primary/70")
                        )}
                      />
                    </div>

                    {!row.isSummary && (
                      <span
                        className={cn(
                          "pointer-events-none absolute truncate text-[11px] font-medium text-foreground tabular-nums",
                          isLabelInside
                            ? "inset-x-2.5"
                            : "left-full ml-4 rounded-sm bg-background/80 px-1"
                        )}
                      >
                        {label}
                      </span>
                    )}

                    {/* Interactive handles for leaf bars */}
                    {!row.isSummary && (
                      <>
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          data-slot="gantt-resize-start"
                          aria-label={`Resize start of ${row.task.name}`}
                          onPointerDown={(e) =>
                            handleBarDragStart(e, row.task, "resize-start")
                          }
                          className="absolute top-0 left-0 flex h-full w-2 cursor-ew-resize items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 after:h-3 after:w-0.5 after:rounded-full after:bg-foreground/50"
                        />
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          data-slot="gantt-resize-end"
                          aria-label={`Resize end of ${row.task.name}`}
                          onPointerDown={(e) =>
                            handleBarDragStart(e, row.task, "resize-end")
                          }
                          className="absolute top-0 right-0 flex h-full w-2 cursor-ew-resize items-center justify-center opacity-0 transition-opacity group-hover:opacity-100 after:h-3 after:w-0.5 after:rounded-full after:bg-foreground/50"
                        />
                        <div
                          role="slider"
                          aria-valuemin={0}
                          aria-valuemax={100}
                          aria-valuenow={progressPct}
                          tabIndex={-1}
                          data-slot="gantt-progress-handle"
                          aria-label={`Adjust progress of ${row.task.name}`}
                          style={{ left: `${progressPct}%` }}
                          onPointerDown={(e) =>
                            handleBarDragStart(e, row.task, "progress")
                          }
                          className="absolute -bottom-1 size-2 -translate-x-1/2 cursor-ew-resize rounded-full bg-primary opacity-0 ring-2 ring-background transition-opacity group-hover:opacity-100"
                        />
                        <button
                          type="button"
                          data-slot="gantt-dep-port"
                          aria-label={`Link dependency from ${row.task.name}`}
                          onPointerDown={(e) => {
                            e.stopPropagation()
                            setLinkingFromId(row.task.id)
                          }}
                          className="absolute top-1/2 -right-3 size-2.5 -translate-y-1/2 rounded-full border border-primary bg-background opacity-0 transition-opacity group-hover:opacity-100 focus:opacity-100"
                        />
                      </>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Live region for screen reader announcements */}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </div>
  )
}

export { GanttChart }
