"use client"

import * as React from "react"

import {
  GanttChart,
  type GanttChange,
  type GanttDependency,
  type GanttTask,
} from "@/registry/default/ui/gantt-chart"

const INITIAL_TASKS: GanttTask[] = [
  {
    id: "phase-1",
    name: "Phase 1: Core Release",
    start: "2027-01-04",
    end: "2027-02-05",
  },
  {
    id: "design",
    name: "Design & Spec",
    start: "2027-01-04",
    end: "2027-01-12",
    progress: 0.8,
    parent: "phase-1",
  },
  {
    id: "build",
    name: "Implementation",
    start: "2027-01-13",
    end: "2027-01-28",
    progress: 0.45,
    parent: "phase-1",
  },
  {
    id: "docs",
    name: "Documentation",
    start: "2027-01-15",
    end: "2027-01-29",
    progress: 0.3,
    parent: "phase-1",
  },
  {
    id: "qa",
    name: "QA & Rollout",
    start: "2027-01-29",
    end: "2027-02-05",
    progress: 0.1,
    parent: "phase-1",
  },
]

const INITIAL_DEPS: GanttDependency[] = [
  { from: "design", to: "build", type: "finish-to-start" },
  { from: "build", to: "docs", type: "start-to-start", lag: 2 },
  { from: "build", to: "qa", type: "finish-to-start" },
  { from: "docs", to: "qa", type: "finish-to-finish" },
]

export function GanttChartPreview() {
  const [tasks, setTasks] = React.useState<GanttTask[]>(INITIAL_TASKS)
  const [deps, setDeps] = React.useState<GanttDependency[]>(INITIAL_DEPS)
  const [lastEvent, setLastEvent] = React.useState("Ready")

  const handleTasksChange = (next: GanttTask[], change?: GanttChange) => {
    setTasks(next)
    if (change) {
      setLastEvent(`${change.type} (${change.affectedIds.length} affected)`)
    }
  }

  return (
    <div className="flex w-full max-w-3xl flex-col gap-2">
      <GanttChart
        tasks={tasks}
        onTasksChange={handleTasksChange}
        dependencies={deps}
        onDependenciesChange={setDeps}
        workingDays={[1, 2, 3, 4, 5]}
        holidays={["2027-01-26"]}
        defaultZoom="week"
        height={280}
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Drag bars to move, resize edges, or use arrow keys in the task list
        </span>
        <span className="tabular-nums">{lastEvent}</span>
      </div>
    </div>
  )
}
