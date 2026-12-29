import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { examples } from "@/components/preview/examples/gantt-chart"
import { GanttChartScalePreview } from "@/components/preview/examples/gantt-chart/scale"
import { GanttChartPreview } from "@/components/preview/gantt-chart-preview"

describe("GanttChart previews", () => {
  it("renders release plan in GanttChartPreview", () => {
    render(<GanttChartPreview />)
    expect(screen.getAllByText("Phase 1: Core Release").length).toBeGreaterThan(
      0
    )
    expect(screen.getAllByText("Design & Spec").length).toBeGreaterThan(0)
  })

  it("renders virtualized 2,000-task plan in GanttChartScalePreview", () => {
    render(<GanttChartScalePreview />)
    expect(
      screen.getByText(/2,000 tasks across 50 collapsible phases/)
    ).toBeInTheDocument()
    expect(
      document.querySelectorAll('[data-slot="gantt-tree-item"]').length
    ).toBeLessThan(40)
    expect(examples).toHaveLength(1)
  })
})
