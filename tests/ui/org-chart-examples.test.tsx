import { act, render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { OrgChartAccountsPreview } from "@/components/preview/examples/org-chart/accounts"
import { OrgChartCompactPreview } from "@/components/preview/examples/org-chart/compact"
import { OrgChartLargePreview } from "@/components/preview/examples/org-chart/large"
import { OrgChartPreview } from "@/components/preview/org-chart-preview"

describe("OrgChart preview and examples", () => {
  it("moves an employee in the preview", async () => {
    const user = userEvent.setup()
    render(<OrgChartPreview />)
    act(() => screen.getByRole("treeitem", { name: /Amara Osei/ }).focus())

    await user.keyboard(" {ArrowRight} ")
    const dialog = await screen.findByRole("dialog")
    await user.click(within(dialog).getByRole("button", { name: "Move" }))
    expect(
      screen.getByRole("treeitem", { name: /Amara Osei/ })
    ).toHaveAttribute("aria-level", "3")
  })

  it("switches stacking off", async () => {
    const user = userEvent.setup()
    render(<OrgChartCompactPreview />)
    const left = (name: RegExp) =>
      screen
        .getByRole("treeitem", { name })
        .style.transform.match(/-?[\d.]+/)![0]

    expect(left(/June Park/)).toBe(left(/Caleb Ortiz/))
    await user.click(screen.getByLabelText("Stack team members"))
    expect(left(/June Park/)).not.toBe(left(/Caleb Ortiz/))
  })

  it("expands and collapses every account", async () => {
    const user = userEvent.setup()
    render(<OrgChartAccountsPreview />)
    expect(screen.getAllByRole("treeitem")).toHaveLength(3)

    await user.click(screen.getByRole("button", { name: "Expand all" }))
    expect(screen.getAllByRole("treeitem")).toHaveLength(7)
    await user.click(screen.getByRole("button", { name: "Collapse all" }))
    expect(screen.getAllByRole("treeitem")).toHaveLength(1)
  })

  it("finds one person among 5,000", async () => {
    const user = userEvent.setup()
    render(<OrgChartLargePreview />)
    await user.type(screen.getByRole("textbox"), "4321{Enter}")
    expect(
      screen.getByRole("treeitem", { name: /Employee 4321/ })
    ).toHaveAttribute("data-match")
  })
})
