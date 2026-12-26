import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DataGridPreview } from "@/components/preview/data-grid-preview"
import { examples } from "@/components/preview/examples/data-grid"
import { DataGridScalePreview } from "@/components/preview/examples/data-grid/scale"

describe("DataGrid previews", () => {
  it("renders editable inventory rows in DataGridPreview", async () => {
    const user = userEvent.setup()
    render(<DataGridPreview />)
    expect(screen.getByText("SKU-001")).toBeInTheDocument()
    expect(screen.getByText("Mechanical Keyboard")).toBeInTheDocument()
    expect(screen.getByText("$149.00")).toBeInTheDocument()

    const nameCell = document.querySelector<HTMLElement>(
      '[data-row="0"][data-col="1"]'
    )!
    await user.dblClick(nameCell)
    const input = screen.getByRole("textbox", { name: "Product" })
    await user.clear(input)
    await user.type(input, "Split Keyboard{Enter}")
    expect(screen.getByText("Split Keyboard")).toBeInTheDocument()
    expect(screen.getByText("edit (rows 1–1)")).toBeInTheDocument()
  })

  it("renders virtualized 100,000 x 50 grid in DataGridScalePreview", () => {
    render(<DataGridScalePreview />)
    expect(
      screen.getByText(/100,000 rows × 50 columns \(5,000,000 cells\)/)
    ).toBeInTheDocument()
    expect(screen.getByText("ROW-1")).toBeInTheDocument()
    expect(
      document.querySelectorAll('[data-slot="data-grid-row"]').length
    ).toBeLessThan(30)
    const renderedCols = new Set(
      Array.from(document.querySelectorAll('[data-slot="data-grid-cell"]')).map(
        (el) => el.getAttribute("data-col")
      )
    )
    expect(renderedCols.size).toBeGreaterThan(0)
    expect(renderedCols.size).toBeLessThan(50)
    expect(examples).toHaveLength(1)
  })
})
