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
    id: "discovery",
    name: "Discovery",
    start: "2027-01-04",
    end: "2027-01-13",
  },
  {
    id: "interviews",
    name: "Interviews",
    start: "2027-01-04",
    end: "2027-01-08",
    progress: 1,
    parent: "discovery",
  },
  {
    id: "spec",
    name: "Spec",
    start: "2027-01-11",
    end: "2027-01-13",
    progress: 0.8,
    parent: "discovery",
  },
  {
    id: "build",
    name: "Build",
    start: "2027-01-14",
    end: "2027-01-22",
  },
  {
    id: "payments",
    name: "Payment sheet",
    start: "2027-01-14",
    end: "2027-01-21",
    progress: 0.45,
    parent: "build",
  },
  {
    id: "address",
    name: "Address lookup",
    start: "2027-01-15",
    end: "2027-01-20",
    progress: 0.3,
    parent: "build",
  },
  {
    id: "launch",
    name: "Launch",
    start: "2027-01-22",
    end: "2027-02-04",
  },
  {
    id: "beta",
    name: "Beta with 40 stores",
    start: "2027-01-22",
    end: "2027-01-29",
    parent: "launch",
  },
  {
    id: "rollout",
    name: "Rollout",
    start: "2027-02-01",
    end: "2027-02-04",
    parent: "launch",
  },
]

const INITIAL_DEPS: GanttDependency[] = [
  { from: "interviews", to: "spec", type: "finish-to-start" },
  { from: "spec", to: "payments", type: "finish-to-start" },
  { from: "payments", to: "address", type: "start-to-start", lag: 1 },
  { from: "payments", to: "beta", type: "finish-to-start" },
  { from: "beta", to: "rollout", type: "finish-to-start" },
]

const WORKING_DAYS = [1, 2, 3, 4, 5]
const HOLIDAYS = ["2027-01-26"]
const HINT =
  "Drag a bar to move it or its edges to resize it, or use the arrow keys in the task list."

function describeChange(tasks: GanttTask[], change: GanttChange) {
  const task = tasks.find(({ id }) => id === change.taskId)
  if (!task) return "Tasks linked."
  if (change.type === "progress") return `${task.name} progress updated.`
  const dependentCount = change.affectedIds.filter(
    (id) => id !== task.id
  ).length
  if (dependentCount === 0) return `${task.name} rescheduled.`
  return `${task.name} rescheduled, along with ${dependentCount} dependent ${dependentCount === 1 ? "task" : "tasks"}.`
}

export function GanttChartPreview() {
  const [tasks, setTasks] = React.useState<GanttTask[]>(INITIAL_TASKS)
  const [deps, setDeps] = React.useState<GanttDependency[]>(INITIAL_DEPS)
  const [status, setStatus] = React.useState(HINT)

  return (
    <div className="flex w-full max-w-3xl flex-col gap-2">
      <GanttChart
        tasks={tasks}
        onTasksChange={(next, change) => {
          setTasks(next)
          if (change) setStatus(describeChange(next, change))
        }}
        dependencies={deps}
        onDependenciesChange={setDeps}
        workingDays={WORKING_DAYS}
        holidays={HOLIDAYS}
        defaultZoom="week"
        height={392}
      />
      <p className="text-xs text-muted-foreground">{status}</p>
    </div>
  )
}
