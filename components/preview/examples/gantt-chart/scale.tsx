"use client"

import * as React from "react"

import { addCalendarDays } from "@/registry/default/lib/gantt-chart-utils"
import { GanttChart, type GanttTask } from "@/registry/default/ui/gantt-chart"

const PHASE_COUNT = 50
const TASKS_PER_PHASE = 39
const TOTAL_TASKS = PHASE_COUNT * (TASKS_PER_PHASE + 1)

function buildScaleTasks(): GanttTask[] {
  const list: GanttTask[] = []
  for (let p = 0; p < PHASE_COUNT; p++) {
    const phaseId = `phase-${p + 1}`
    const phaseStart = addCalendarDays("2027-01-04", p * 5)
    list.push({
      id: phaseId,
      name: `Phase ${p + 1}`,
      start: phaseStart,
      end: addCalendarDays(phaseStart, 20),
    })
    for (let t = 0; t < TASKS_PER_PHASE; t++) {
      const start = addCalendarDays(phaseStart, t % 12)
      list.push({
        id: `t-${p + 1}-${t + 1}`,
        name: `Task ${p + 1}.${t + 1}`,
        start,
        end: addCalendarDays(start, 4 + (t % 4)),
        progress: ((p + t) % 10) / 10,
        parent: phaseId,
      })
    }
  }
  return list
}

export function GanttChartScalePreview() {
  const initialTasks = React.useMemo(() => buildScaleTasks(), [])
  const [tasks, setTasks] = React.useState(initialTasks)

  return (
    <div className="flex w-full max-w-3xl flex-col gap-2">
      <GanttChart
        tasks={tasks}
        onTasksChange={setTasks}
        defaultZoom="month"
        height={320}
      />
      <p className="text-xs text-muted-foreground tabular-nums">
        {TOTAL_TASKS.toLocaleString("en-US")} tasks across {PHASE_COUNT}{" "}
        collapsible phases with vertical row virtualization.
      </p>
    </div>
  )
}
