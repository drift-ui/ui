"use client"

import * as React from "react"
import { ChevronDownIcon, ChevronRightIcon } from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import {
  addCalendarDays,
  addWorkingDays,
  buildDependencyPath,
  buildTimelineTicks,
  buildVisibleRows,
  computeCriticalPath,
  countWorkingDays,
  dateToX,
  DEFAULT_WORKING_DAYS,
  diffCalendarDays,
  getTimelineBounds,
  isWorkingDay,
  rescheduleCascade,
  scrollLeftForZoomAnchor,
  snapDeltaDays,
  snapToNextWorkingDay,
  snapToPrevWorkingDay,
  wouldCreateCycle,
  ZOOM_PX_PER_DAY,
  ZOOM_SNAP_DAYS,
  type GanttBarRect,
  type GanttCalendar,
  type GanttChange,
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
  headerHeight = 40,
  paneWidth = 240,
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

  const visibleRows = React.useMemo(
    () => buildVisibleRows(tasks, collapsedIds),
    [tasks, collapsedIds]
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
    () => getTimelineBounds(visibleRows, zoom),
    [visibleRows, zoom]
  )
  const timelineWidth = Math.max(400, bounds.totalDays * pxPerDay)
  const ticks = React.useMemo(
    () => buildTimelineTicks(bounds.start, bounds.end, zoom),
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
    const topOffset = Math.round((rowHeight - BAR_HEIGHT) / 2)
    for (let i = 0; i < visibleRows.length; i++) {
      const row = visibleRows[i]!
      const x = dateToX(row.effectiveStart, bounds.start, pxPerDay)
      const days = Math.max(
        1,
        diffCalendarDays(row.effectiveStart, row.effectiveEnd) + 1
      )
      const width = Math.max(8, days * pxPerDay)
      map.set(row.task.id, {
        x,
        y: rowOffsetsArr[i]! + topOffset,
        width,
        height: BAR_HEIGHT,
      })
    }
    return map
  }, [visibleRows, bounds.start, pxPerDay, rowHeight, rowOffsetsArr])

  const updateTaskDates = React.useCallback(
    (
      taskId: string,
      nextStart: string,
      nextEnd: string,
      changeType: GanttChange["type"]
    ) => {
      const updated = tasks.map((t) =>
        t.id === taskId ? { ...t, start: nextStart, end: nextEnd } : t
      )
      const { tasks: cascaded, affectedIds } = rescheduleCascade(
        updated,
        dependencies,
        taskId,
        calendar
      )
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
    [tasks, dependencies, calendar, setTasks, onTasksChange]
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
      const el = scrollRef.current
      const oldPx = ZOOM_PX_PER_DAY[zoom]
      const newPx = ZOOM_PX_PER_DAY[nextZoom]
      if (el) {
        const viewportTimelineWidth = Math.max(0, el.clientWidth - paneWidth)
        const nextLeft = scrollLeftForZoomAnchor(
          el.scrollLeft,
          viewportTimelineWidth / 2,
          oldPx,
          newPx
        )
        setZoom(nextZoom)
        requestAnimationFrame(() => {
          if (scrollRef.current) scrollRef.current.scrollLeft = nextLeft
        })
      } else {
        setZoom(nextZoom)
      }
      setAnnouncement(`Zoom set to ${nextZoom}`)
    },
    [zoom, paneWidth, setZoom]
  )

  const handleBarDragStart = (
    e: React.PointerEvent<HTMLElement>,
    task: GanttTask,
    mode: "move" | "resize-start" | "resize-end" | "progress"
  ) => {
    e.preventDefault()
    e.stopPropagation()
    dragCleanupRef.current?.()
    setFocusedId(task.id)

    const startX = e.clientX
    const origStart = task.start
    const origEnd = task.end
    const origProgress = task.progress ?? 0
    const origDurationDays = Math.max(0, diffCalendarDays(origStart, origEnd))
    const origWorkingDuration = countWorkingDays(origStart, origEnd, calendar)
    const barWidth = barRectById.get(task.id)?.width ?? 40

    const onMove = () => {
      // Visual preview could be added; final snap applies on pointerup
    }
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", cleanup)
      if (dragCleanupRef.current === cleanup) {
        dragCleanupRef.current = null
      }
    }
    const onUp = (upEvent: PointerEvent) => {
      const dx = upEvent.clientX - startX
      cleanup()
      if (Math.abs(dx) < 2) return

      if (mode === "progress") {
        updateTaskProgress(task.id, origProgress + dx / barWidth)
        return
      }

      const rawDays = dx / pxPerDay
      const snappedDays = snapDeltaDays(rawDays, zoom)
      if (snappedDays === 0) return

      if (mode === "move") {
        const candidateStart = addCalendarDays(origStart, snappedDays)
        const nextStart =
          snappedDays > 0
            ? snapToNextWorkingDay(candidateStart, calendar)
            : snapToPrevWorkingDay(candidateStart, calendar)
        const nextEnd =
          origWorkingDuration <= 1
            ? nextStart
            : addWorkingDays(nextStart, origWorkingDuration - 1, calendar)
        updateTaskDates(task.id, nextStart, nextEnd, "move")
      } else if (mode === "resize-end") {
        const candidateEnd = addCalendarDays(origEnd, snappedDays)
        const nextEnd = candidateEnd < origStart ? origStart : candidateEnd
        updateTaskDates(task.id, origStart, nextEnd, "resize-end")
      } else {
        const candidateStart = addCalendarDays(origStart, snappedDays)
        const nextStart =
          candidateStart > origEnd
            ? addCalendarDays(origStart, Math.max(0, origDurationDays))
            : candidateStart
        updateTaskDates(task.id, nextStart, origEnd, "resize-start")
      }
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
      className={cn(
        "flex w-full flex-col overflow-hidden rounded-box border border-border bg-background text-foreground",
        className
      )}
      {...props}
    >
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-2">
        <div
          role="group"
          aria-label="Timeline zoom"
          className="flex items-center gap-1"
        >
          {ZOOM_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={zoom === opt.value}
              onClick={() => handleZoomSelect(opt.value)}
              className={cn(
                "rounded-md px-2.5 py-1 text-xs font-medium transition-colors",
                zoom === opt.value
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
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
            "rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
            showCriticalPath
              ? "border-destructive bg-destructive/10 text-destructive"
              : "border-border text-muted-foreground hover:bg-muted hover:text-foreground"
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
        className="relative overflow-auto outline-none"
      >
        <div
          style={{
            width: paneWidth + timelineWidth,
            height: headerHeight + totalBodyHeight,
            position: "relative",
          }}
        >
          {/* Sticky header */}
          <div
            style={{
              height: headerHeight,
              width: paneWidth + timelineWidth,
            }}
            className="sticky top-0 z-30 flex border-b border-border bg-muted"
          >
            <div
              style={{ width: paneWidth, height: headerHeight, left: 0 }}
              className="sticky left-0 z-40 flex shrink-0 items-center border-r border-border bg-muted px-3 text-xs font-medium text-muted-foreground"
            >
              Task
            </div>
            <div className="relative h-full flex-1">
              {ticks.map((tick) => (
                <div
                  key={tick.iso}
                  style={{ left: tick.x, width: tick.width }}
                  className="absolute top-0 flex h-full items-center border-r border-border px-2 text-xs font-medium whitespace-nowrap text-muted-foreground"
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
              height: totalBodyHeight,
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
                height: totalBodyHeight,
                left: 0,
              }}
              className="sticky left-0 z-20 shrink-0 border-r border-border bg-background outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
            >
              {renderedIndices.map((idx) => {
                const row = visibleRows[idx]!
                const isFocused = focusedId === row.task.id
                const isCritical = criticalIds.has(row.task.id)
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
                      "absolute right-0 left-0 flex cursor-pointer items-center gap-1.5 border-b border-border pr-2 text-xs select-none",
                      isFocused && "bg-primary/10 font-medium",
                      row.isSummary && "font-semibold",
                      isCritical && "text-destructive"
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
                        className="flex size-4 shrink-0 items-center justify-center rounded-sm hover:bg-muted"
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
                height: totalBodyHeight,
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
                  className="pointer-events-none absolute top-0 bottom-0 bg-muted/50"
                />
              ))}

              {/* Horizontal row dividers */}
              {renderedIndices.map((idx) => (
                <div
                  key={`grid-${visibleRows[idx]!.task.id}`}
                  aria-hidden="true"
                  style={{ top: rowOffsetsArr[idx]!, height: rowHeight }}
                  className="pointer-events-none absolute right-0 left-0 border-b border-border"
                />
              ))}

              {/* Dependency SVG arrows */}
              <svg
                aria-hidden="true"
                width={timelineWidth}
                height={totalBodyHeight}
                className="pointer-events-none absolute inset-0 overflow-visible"
              >
                <defs>
                  <marker
                    id={`arrow-${markerId}`}
                    viewBox="0 0 8 8"
                    refX="7"
                    refY="4"
                    markerWidth="6"
                    markerHeight="6"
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
                    markerWidth="6"
                    markerHeight="6"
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
                    strokeWidth={arrow.critical ? 2 : 1.5}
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

                return (
                  <div
                    key={row.task.id}
                    data-slot="gantt-bar"
                    data-task-id={row.task.id}
                    data-summary={row.isSummary ? "true" : undefined}
                    data-critical={isCritical ? "true" : undefined}
                    title={`${row.task.name}: ${row.effectiveStart} – ${row.effectiveEnd} (${progressPct}%)`}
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
                      "group absolute flex items-center rounded-sm text-xs select-none",
                      row.isSummary
                        ? "h-3 bg-foreground/20"
                        : "cursor-grab border border-primary/40 bg-primary/15 active:cursor-grabbing",
                      isFocused && "ring-2 ring-ring",
                      isCritical &&
                        !row.isSummary &&
                        "border-destructive bg-destructive/15 ring-1 ring-destructive"
                    )}
                  >
                    {/* Progress fill */}
                    <div
                      aria-hidden="true"
                      style={{ width: `${progressPct}%` }}
                      className={cn(
                        "pointer-events-none h-full rounded-l-sm",
                        row.isSummary
                          ? "bg-foreground/50"
                          : isCritical
                            ? "bg-destructive/60"
                            : "bg-primary/60"
                      )}
                    />

                    {/* Bar label */}
                    <span className="pointer-events-none absolute inset-x-2 truncate text-[11px] font-medium text-foreground">
                      {row.task.name}
                    </span>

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
                          className="absolute top-0 left-0 h-full w-1.5 cursor-ew-resize"
                        />
                        <div
                          role="separator"
                          aria-orientation="vertical"
                          data-slot="gantt-resize-end"
                          aria-label={`Resize end of ${row.task.name}`}
                          onPointerDown={(e) =>
                            handleBarDragStart(e, row.task, "resize-end")
                          }
                          className="absolute top-0 right-0 h-full w-1.5 cursor-ew-resize"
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
                          className="absolute -bottom-1 size-2 -translate-x-1/2 cursor-ew-resize rounded-full bg-primary opacity-0 transition-opacity group-hover:opacity-100"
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
