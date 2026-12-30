import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { examples } from "@/components/preview/examples/gantt-chart"
import { GanttChartScalePreview } from "@/components/preview/examples/gantt-chart/scale"
import { GanttChartPreview } from "@/components/preview/gantt-chart-preview"

describe("GanttChart previews", () => {
  it("renders release plan in GanttChartPreview", async () => {
    const user = userEvent.setup()
    render(<GanttChartPreview />)
    expect(screen.getAllByText("Discovery").length).toBeGreaterThan(0)
    expect(screen.getAllByText("Interviews").length).toBeGreaterThan(0)

    const tree = screen.getByRole("tree", { name: "Project tasks" })
    tree.focus()
    await user.keyboard("{ArrowDown}{ArrowRight}")
    expect(
      screen.getByText(/Interviews rescheduled, along with \d+ dependent/)
    ).toBeInTheDocument()
  })

  it("renders virtualized 2,000-task plan in GanttChartScalePreview", () => {
    render(<GanttChartScalePreview />)
    expect(
      screen.getByText(/2,000 tasks across 50 collapsible phases/)
    ).toBeInTheDocument()
    const renderedRows = document.querySelectorAll(
      '[data-slot="gantt-tree-item"]'
    )
    expect(renderedRows.length).toBeGreaterThan(0)
    expect(renderedRows.length).toBeLessThan(40)
    expect(examples).toHaveLength(1)
  })
})
