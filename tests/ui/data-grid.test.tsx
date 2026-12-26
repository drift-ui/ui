import { fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import * as React from "react"
import { describe, expect, it, vi } from "vitest"

import {
  DataGrid,
  type DataGridChange,
  type DataGridColumn,
} from "@/registry/default/ui/data-grid"

interface ItemRow extends Record<string, unknown> {
  id: string
  sku: string
  price: number | null
  status: string
  active: boolean
}

const COLUMNS: DataGridColumn<ItemRow>[] = [
  { key: "sku", header: "SKU", width: 120, frozen: true },
  {
    key: "price",
    header: "Price",
    type: "number",
    width: 100,
    validate: (v) =>
      typeof v === "number" && v < 0 ? "Price must be >= 0" : null,
  },
  {
    key: "status",
    header: "Status",
    type: "select",
    width: 120,
    options: ["active", "draft"],
  },
  { key: "active", header: "Active", type: "boolean", width: 90 },
]

const INITIAL_ROWS: ItemRow[] = [
  { id: "1", sku: "SKU-001", price: 10, status: "active", active: true },
  { id: "2", sku: "SKU-002", price: 20, status: "draft", active: false },
  { id: "3", sku: "SKU-003", price: -5, status: "active", active: true },
]

function ControlledHarness({
  onChange = vi.fn(),
}: {
  onChange?: (rows: ItemRow[], change: DataGridChange<ItemRow>) => void
}) {
  const [rows, setRows] = React.useState(INITIAL_ROWS)
  return (
    <DataGrid
      columns={COLUMNS}
      rows={rows}
      onRowsChange={(next, change) => {
        setRows(next)
        onChange(next, change)
      }}
      getRowId={(r) => r.id}
      height={240}
    />
  )
}

describe("DataGrid", () => {
  it("renders WAI-ARIA grid structure, frozen cells, and validation errors", () => {
    render(<ControlledHarness />)

    const grid = screen.getByRole("grid")
    expect(grid).toHaveAttribute("aria-rowcount", "4")
    expect(grid).toHaveAttribute("aria-colcount", "5")
    expect(grid).toHaveAttribute("aria-multiselectable", "true")

    const invalidCell = document.querySelector(
      '[data-row="2"][data-col="1"][data-invalid="true"]'
    )
    expect(invalidCell).toHaveAttribute("aria-invalid", "true")
    expect(invalidCell).toHaveAttribute("title", "Price must be >= 0")

    const frozenCell = document.querySelector('[data-row="0"][data-col="0"]')
    expect(frozenCell).toHaveAttribute("data-frozen", "true")
  })

  it("supports keyboard navigation, Shift+Arrow range selection, and Ctrl+A", async () => {
    const user = userEvent.setup()
    render(<ControlledHarness />)

    const firstCell = document.querySelector<HTMLElement>(
      '[data-row="0"][data-col="0"]'
    )!
    firstCell.focus()

    await user.keyboard("{ArrowRight}")
    expect(
      document.querySelector('[data-row="0"][data-col="1"]')
    ).toHaveAttribute("data-active", "true")

    await user.keyboard("{Shift>}{ArrowDown}{/Shift}")
    expect(
      document.querySelector('[data-row="0"][data-col="1"]')
    ).toHaveAttribute("data-selected", "true")
    expect(
      document.querySelector('[data-row="1"][data-col="1"]')
    ).toHaveAttribute("data-selected", "true")

    await user.keyboard("{Control>}a{/Control}")
    expect(
      document.querySelectorAll(
        '[data-slot="data-grid-cell"][data-selected="true"]'
      )
    ).toHaveLength(12)
  })

  it("edits cells on Enter/type, commits on Enter/Tab, cancels on Escape, and supports undo/redo", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<ControlledHarness onChange={onChange} />)

    const cell = document.querySelector<HTMLElement>(
      '[data-row="0"][data-col="0"]'
    )!
    cell.focus()

    await user.keyboard("{Enter}")
    const input = screen.getByRole("textbox", { name: "SKU" })
    await user.clear(input)
    await user.type(input, "SKU-999{Enter}")

    expect(screen.getByText("SKU-999")).toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "edit" })
    )

    // Type printable key to start editing and commit with Tab / Shift+Tab
    const row1Col0 = document.querySelector<HTMLElement>(
      '[data-row="1"][data-col="0"]'
    )!
    row1Col0.focus()
    await user.keyboard("X{Tab}")
    expect(screen.getByText("X")).toBeInTheDocument()
    expect(
      document.querySelector('[data-row="1"][data-col="1"]')
    ).toHaveAttribute("data-active", "true")

    // Shift+Tab commits and moves left
    await user.keyboard("99{Shift>}{Tab}{/Shift}")
    expect(screen.getByText("99")).toBeInTheDocument()
    expect(
      document.querySelector('[data-row="1"][data-col="0"]')
    ).toHaveAttribute("data-active", "true")

    // Escape cancels edit without changing value
    await user.keyboard("{Enter}")
    const row1Input = screen.getByRole("textbox", { name: "SKU" })
    await user.clear(row1Input)
    await user.type(row1Input, "SHOULD-NOT-SAVE{Escape}")
    expect(screen.queryByText("SHOULD-NOT-SAVE")).not.toBeInTheDocument()

    // Undo (3 edits back to initial) and redo
    const grid = screen.getByRole("grid")
    fireEvent.keyDown(grid, { key: "z", ctrlKey: true })
    fireEvent.keyDown(grid, { key: "z", ctrlKey: true })
    fireEvent.keyDown(grid, { key: "z", ctrlKey: true })
    expect(screen.queryByText("SKU-999")).not.toBeInTheDocument()
    expect(screen.getByText("SKU-001")).toBeInTheDocument()

    fireEvent.keyDown(grid, { key: "y", ctrlKey: true })
    expect(screen.getByText("SKU-999")).toBeInTheDocument()
  })

  it("copies TSV+HTML and pastes blocks expanding rows", () => {
    const onChange = vi.fn()
    render(<ControlledHarness onChange={onChange} />)

    const grid = screen.getByRole("grid")
    const setData = vi.fn()
    fireEvent.copy(grid, { clipboardData: { setData } })
    expect(setData).toHaveBeenCalledWith("text/plain", "SKU-001")
    expect(setData).toHaveBeenCalledWith(
      "text/html",
      "<table><tbody><tr><td>SKU-001</td></tr></tbody></table>"
    )

    fireEvent.paste(grid, {
      clipboardData: {
        getData: () => "NEW-1\t45\nNEW-2\t55\nNEW-3\t65\nNEW-4\t75",
      },
    })
    expect(screen.getByText("NEW-4")).toBeInTheDocument()
    expect(onChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "paste" })
    )
  })

  it("virtualizes 100,000 rows by 50 columns without rendering all cells", () => {
    const cols: DataGridColumn<Record<string, unknown>>[] = Array.from(
      { length: 50 },
      (_, i) => ({
        key: `c${i}`,
        header: `Col ${i}`,
        width: 120,
        frozen: i === 0,
      })
    )
    const rows = Array.from({ length: 100_000 }, (_, r) => ({
      id: r,
      c0: `R${r}`,
      c1: r,
    }))

    render(
      <DataGrid
        columns={cols}
        defaultRows={rows}
        getRowId={(r) => String(r.id)}
        height={300}
      />
    )

    const renderedRows = document.querySelectorAll(
      '[data-slot="data-grid-row"]'
    )
    expect(renderedRows.length).toBeGreaterThan(0)
    expect(renderedRows.length).toBeLessThan(30)

    const renderedCols = new Set(
      Array.from(document.querySelectorAll('[data-slot="data-grid-cell"]')).map(
        (el) => el.getAttribute("data-col")
      )
    )
    expect(renderedCols.size).toBeGreaterThan(0)
    expect(renderedCols.size).toBeLessThan(50)
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(<ControlledHarness />)
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
