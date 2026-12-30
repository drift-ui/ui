import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import * as React from "react"
import { describe, expect, it, vi } from "vitest"

import {
  GanttChart,
  type GanttChange,
  type GanttDependency,
  type GanttTask,
} from "@/registry/default/ui/gantt-chart"

const TASKS: GanttTask[] = [
  { id: "p1", name: "Phase 1", start: "2027-01-04", end: "2027-01-22" },
  {
    id: "t1",
    name: "Design",
    start: "2027-01-04",
    end: "2027-01-08",
    progress: 0.5,
    parent: "p1",
  },
  {
    id: "t2",
    name: "Build",
    start: "2027-01-11",
    end: "2027-01-15",
    progress: 0.2,
    parent: "p1",
  },
  {
    id: "t3",
    name: "Docs",
    start: "2027-01-11",
    end: "2027-01-12",
    progress: 0,
    parent: "p1",
  },
]

const DEPS: GanttDependency[] = [
  { from: "t1", to: "t2", type: "finish-to-start" },
  { from: "t2", to: "t3", type: "start-to-start" },
]

function Harness({
  onTasksChange,
  onDepsChange,
  defaultShowCriticalPath = false,
}: {
  onTasksChange?: (tasks: GanttTask[], change?: GanttChange) => void
  onDepsChange?: (deps: GanttDependency[], change?: GanttChange) => void
  defaultShowCriticalPath?: boolean
}) {
  const [tasks, setTasks] = React.useState(TASKS)
  const [deps, setDeps] = React.useState(DEPS)
  return (
    <GanttChart
      tasks={tasks}
      onTasksChange={(next, change) => {
        setTasks(next)
        onTasksChange?.(next, change)
      }}
      dependencies={deps}
      onDependenciesChange={(next, change) => {
        setDeps(next)
        onDepsChange?.(next, change)
      }}
      defaultShowCriticalPath={defaultShowCriticalPath}
      workingDays={[1, 2, 3, 4, 5]}
      holidays={["2027-01-18"]}
      height={320}
    />
  )
}

describe("GanttChart", () => {
  it("renders tree hierarchy, summary bar, collapse/expand, zoom, and critical path", async () => {
    const user = userEvent.setup()
    render(<Harness />)

    expect(
      screen.getByRole("tree", { name: "Project tasks" })
    ).toBeInTheDocument()
    expect(screen.getAllByRole("treeitem")).toHaveLength(4)
    expect(
      document.querySelector('[data-slot="gantt-bar"][data-summary="true"]')
    ).toBeInTheDocument()

    // Toggle critical path on
    const critBtn = screen.getByRole("button", { name: "Critical path" })
    await user.click(critBtn)
    expect(critBtn).toHaveAttribute("aria-pressed", "true")
    expect(
      document.querySelector('[data-task-id="t1"][data-critical="true"]')
    ).toBeInTheDocument()

    // Switch zoom levels
    await user.click(screen.getByRole("button", { name: "Day" }))
    expect(screen.getByRole("button", { name: "Day" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    await user.click(screen.getByRole("button", { name: "Month" }))
    await user.click(screen.getByRole("button", { name: "Quarter" }))

    // Collapse & expand summary phase
    await user.click(screen.getByRole("button", { name: "Collapse Phase 1" }))
    expect(screen.getAllByRole("treeitem")).toHaveLength(1)
    await user.click(screen.getByRole("button", { name: "Expand Phase 1" }))
    expect(screen.getAllByRole("treeitem")).toHaveLength(4)
  })

  it("supports keyboard navigation, move, resize, collapse, and live announcements", async () => {
    const user = userEvent.setup()
    const onTasksChange = vi.fn()
    render(<Harness onTasksChange={onTasksChange} />)

    const tree = screen.getByRole("tree", { name: "Project tasks" })
    tree.focus()

    // Enter toggles summary collapse/expand
    await user.keyboard("{Enter}")
    expect(screen.getAllByRole("treeitem")).toHaveLength(1)
    await user.keyboard("{ArrowRight}")
    expect(screen.getAllByRole("treeitem")).toHaveLength(4)
    await user.keyboard("{ArrowLeft}")
    expect(screen.getAllByRole("treeitem")).toHaveLength(1)
    await user.keyboard("{ }")
    expect(screen.getAllByRole("treeitem")).toHaveLength(4)

    // Move down to Design and move task forward by one zoom unit (week)
    await user.keyboard("{ArrowDown}{ArrowRight}")
    expect(onTasksChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "move", taskId: "t1" })
    )
    expect(screen.getByText(/Design scheduled/)).toBeInTheDocument()

    // Shift+ArrowRight resizes end date
    await user.keyboard("{Shift>}{ArrowRight}{/Shift}")
    expect(onTasksChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "resize-end", taskId: "t1" })
    )

    // Move back up
    await user.keyboard("{ArrowUp}")
    expect(
      document.querySelector('[data-slot="gantt-tree-item"][data-task-id="p1"]')
    ).toHaveAttribute("data-focused", "true")
  })

  it("supports drag move, resize, progress, dependency linking, and cycle refusal", () => {
    const onTasksChange = vi.fn()
    const onDepsChange = vi.fn()
    render(
      <Harness onTasksChange={onTasksChange} onDepsChange={onDepsChange} />
    )

    const t1Bar = document.querySelector<HTMLElement>(
      '[data-slot="gantt-bar"][data-task-id="t1"]'
    )!
    fireEvent.pointerDown(t1Bar, { clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 250 })
    fireEvent.pointerUp(window, { clientX: 250 })
    expect(onTasksChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "move", taskId: "t1" })
    )

    const resizeEnd = t1Bar.querySelector<HTMLElement>(
      '[data-slot="gantt-resize-end"]'
    )!
    fireEvent.pointerDown(resizeEnd, { clientX: 100 })
    fireEvent.pointerUp(window, { clientX: 240 })
    expect(onTasksChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "resize-end", taskId: "t1" })
    )

    const resizeStart = t1Bar.querySelector<HTMLElement>(
      '[data-slot="gantt-resize-start"]'
    )!
    fireEvent.pointerDown(resizeStart, { clientX: 200 })
    fireEvent.pointerUp(window, { clientX: 60 })
    expect(onTasksChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "resize-start", taskId: "t1" })
    )

    const progressHandle = t1Bar.querySelector<HTMLElement>(
      '[data-slot="gantt-progress-handle"]'
    )!
    fireEvent.pointerDown(progressHandle, { clientX: 100 })
    fireEvent.pointerUp(window, { clientX: 140 })
    expect(onTasksChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "progress", taskId: "t1" })
    )

    // Valid new link t1 -> t3
    const port1 = t1Bar.querySelector<HTMLElement>(
      '[data-slot="gantt-dep-port"]'
    )!
    const t3Bar = document.querySelector<HTMLElement>(
      '[data-slot="gantt-bar"][data-task-id="t3"]'
    )!
    fireEvent.pointerDown(port1)
    fireEvent.pointerUp(t3Bar)
    expect(onDepsChange).toHaveBeenCalledTimes(1)
    expect(onDepsChange).toHaveBeenLastCalledWith(
      expect.arrayContaining([
        { from: "t1", to: "t3", type: "finish-to-start" },
      ]),
      expect.objectContaining({
        type: "dependency-add",
        dependency: { from: "t1", to: "t3", type: "finish-to-start" },
      })
    )

    // Duplicate link is ignored
    fireEvent.pointerDown(port1)
    fireEvent.pointerUp(t3Bar)
    expect(onDepsChange).toHaveBeenCalledTimes(1)

    // Cycle refusal: t3 -> t1
    const port3 = t3Bar.querySelector<HTMLElement>(
      '[data-slot="gantt-dep-port"]'
    )!
    fireEvent.pointerDown(port3)
    fireEvent.pointerUp(t1Bar)
    expect(onDepsChange).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText("Cannot add dependency: would create a cycle")
    ).toBeInTheDocument()

    // Drag left snaps to working day & pointercancel clears stale listeners
    onTasksChange.mockClear()
    fireEvent.pointerDown(t1Bar, { clientX: 250 })
    fireEvent.pointerCancel(window)
    fireEvent.pointerUp(window, { clientX: 100 })
    expect(onTasksChange).not.toHaveBeenCalled()

    // Actual left drag invokes snapToPrevWorkingDay and emits move
    fireEvent.pointerDown(t1Bar, { clientX: 250 })
    fireEvent.pointerUp(window, { clientX: 110 })
    expect(onTasksChange).toHaveBeenCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "move", taskId: "t1" })
    )

    // Clicking a task row focuses the tree and updates aria-activedescendant
    const t2Item = document.querySelector<HTMLElement>(
      '[data-slot="gantt-tree-item"][data-task-id="t2"]'
    )!
    fireEvent.click(t2Item)
    const tree = screen.getByRole("tree", { name: "Project tasks" })
    expect(tree).toHaveFocus()
    expect(tree.getAttribute("aria-activedescendant")).toBe(t2Item.id)
  })

  it("previews the snapped move and its dependents while dragging", () => {
    const onTasksChange = vi.fn()
    render(<Harness onTasksChange={onTasksChange} />)
    const bar = (id: string) =>
      document.querySelector<HTMLElement>(
        `[data-slot="gantt-bar"][data-task-id="${id}"]`
      )!
    const startLeft = bar("t1").style.left
    const dependentLeft = bar("t2").style.left
    const transitiveLeft = bar("t3").style.left

    fireEvent.pointerDown(bar("t1"), { clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 226 })
    expect(bar("t1")).toHaveAttribute("data-dragging", "true")
    expect(bar("t1")).toHaveTextContent("Jan 11 to Jan 15")
    expect(bar("t1").style.left).not.toBe(startLeft)
    expect(bar("t2").style.left).not.toBe(dependentLeft)
    expect(bar("t3").style.left).not.toBe(transitiveLeft)
    expect(onTasksChange).not.toHaveBeenCalled()

    fireEvent.pointerMove(window, { clientX: 100 })
    expect(bar("t1")).not.toHaveAttribute("data-dragging")

    fireEvent.pointerMove(window, { clientX: 226 })
    fireEvent.pointerCancel(window)
    expect(bar("t1").style.left).toBe(startLeft)
    expect(bar("t2").style.left).toBe(dependentLeft)
    expect(bar("t3").style.left).toBe(transitiveLeft)
    expect(onTasksChange).not.toHaveBeenCalled()

    fireEvent.pointerDown(bar("t2"), { clientX: 300 })
    fireEvent.pointerMove(window, { clientX: 174 })
    expect(bar("t2")).toHaveTextContent("Jan 11 to Jan 15")
    expect(bar("t2").style.left).toBe(dependentLeft)
    fireEvent.pointerCancel(window)

    const progressHandle = bar("t1").querySelector<HTMLElement>(
      '[data-slot="gantt-progress-handle"]'
    )!
    fireEvent.pointerDown(progressHandle, { clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 1000 })
    expect(bar("t1")).toHaveTextContent("100%")
    fireEvent.pointerCancel(window)
  })

  it("scrolls to the first task and keeps the centre date when zooming", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const viewport = document.querySelector<HTMLElement>(
      '[data-slot="gantt-chart"] .overflow-auto'
    )!
    expect(viewport.scrollLeft).toBe(102)
    fireEvent.scroll(viewport)
    await user.click(screen.getByRole("button", { name: "Day" }))
    expect(viewport.scrollLeft).toBe(60)
  })

  it("virtualizes 2,000 tasks without rendering every row", () => {
    const tasks: GanttTask[] = Array.from({ length: 2000 }, (_, i) => ({
      id: `task-${i}`,
      name: `Task ${i}`,
      start: "2027-01-04",
      end: "2027-01-10",
    }))
    render(<GanttChart defaultTasks={tasks} height={320} />)
    const rendered = document.querySelectorAll('[data-slot="gantt-tree-item"]')
    expect(rendered.length).toBeGreaterThan(0)
    expect(rendered.length).toBeLessThan(40)
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(<Harness />)
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
