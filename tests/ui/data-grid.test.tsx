import { act, fireEvent, render, screen } from "@testing-library/react"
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

function gridCell(row: number, col: number) {
  return document.querySelector<HTMLElement>(
    `[data-row="${row}"][data-col="${col}"]`
  )!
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

  it("supports select/boolean editors, row/col/all headers, delete, fill handle, resize, reorder, and scroll", async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const onColumnResize = vi.fn()
    const onColumnReorder = vi.fn()
    const onScroll = vi.fn()

    function FullHarness() {
      const [rows, setRows] = React.useState(INITIAL_ROWS)
      return (
        <DataGrid
          columns={COLUMNS}
          rows={rows}
          onRowsChange={(next, change) => {
            setRows(next)
            onChange(next, change)
          }}
          onColumnResize={onColumnResize}
          onColumnReorder={onColumnReorder}
          onScroll={onScroll}
          getRowId={(r) => r.id}
          height={240}
        />
      )
    }

    render(<FullHarness />)

    // Select editor with Enter and Escape
    const statusCell = document.querySelector<HTMLElement>(
      '[data-row="0"][data-col="2"]'
    )!
    await user.dblClick(statusCell)
    const select = screen.getByRole("combobox", { name: "Status" })
    await user.selectOptions(select, "draft")
    await user.keyboard("{Enter}")
    expect(onChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "edit" })
    )

    await user.dblClick(statusCell)
    const select2 = screen.getByRole("combobox", { name: "Status" })
    await user.selectOptions(select2, "active")
    await user.keyboard("{Escape}")
    expect(statusCell).toHaveTextContent("draft")

    // Boolean checkbox toggle
    const checkboxes = screen.getAllByRole("checkbox", { name: "Active" })
    await user.click(checkboxes[0]!)
    expect(onChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "edit" })
    )

    // Row header click + Shift+Click, column header click, corner Select All
    const rowHeader1 = screen.getByRole("rowheader", { name: "1" })
    const rowHeader2 = screen.getByRole("rowheader", { name: "2" })
    fireEvent.click(rowHeader1)
    fireEvent.click(rowHeader2, { shiftKey: true })
    expect(
      document.querySelectorAll(
        '[data-slot="data-grid-cell"][data-selected="true"]'
      ).length
    ).toBe(8)

    fireEvent.click(screen.getByRole("columnheader", { name: "Price" }))
    fireEvent.click(screen.getByRole("columnheader", { name: "Select all" }))
    expect(
      document.querySelectorAll(
        '[data-slot="data-grid-cell"][data-selected="true"]'
      ).length
    ).toBe(12)

    // Pointer drag selection and fill handle drag
    const cell00 = document.querySelector<HTMLElement>(
      '[data-row="0"][data-col="0"]'
    )!
    const cell10 = document.querySelector<HTMLElement>(
      '[data-row="1"][data-col="0"]'
    )!
    fireEvent.pointerDown(cell00, { button: 0 })
    fireEvent.pointerEnter(cell10)
    fireEvent.pointerUp(window)

    const fillHandle = document.querySelector<HTMLElement>(
      '[data-slot="data-grid-fill-handle"]'
    )!
    expect(fillHandle).toBeInTheDocument()
    const cell20 = document.querySelector<HTMLElement>(
      '[data-row="2"][data-col="0"]'
    )!
    fireEvent.pointerDown(fillHandle, { button: 0 })
    fireEvent.pointerEnter(cell20)
    fireEvent.pointerUp(window)
    expect(onChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "fill" })
    )

    // Delete clears selection
    const grid = screen.getByRole("grid")
    fireEvent.keyDown(grid, { key: "Delete" })
    expect(onChange).toHaveBeenLastCalledWith(
      expect.any(Array),
      expect.objectContaining({ type: "clear" })
    )

    // Column resize handle drag
    const resizeHandles = document.querySelectorAll<HTMLElement>(
      '[data-slot="data-grid-resize-handle"]'
    )
    fireEvent.pointerDown(resizeHandles[0]!, { button: 0, clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 160 })
    fireEvent.pointerUp(window)
    expect(onColumnResize).toHaveBeenCalledWith("sku", 180)

    // Column reorder within scrollable group + reject cross-frozen drop
    const skuHeader = screen.getByRole("columnheader", { name: "SKU" })
    const priceHeader = screen.getByRole("columnheader", { name: "Price" })
    const statusHeader = screen.getByRole("columnheader", { name: "Status" })

    fireEvent.dragStart(skuHeader)
    fireEvent.dragOver(priceHeader)
    fireEvent.drop(priceHeader)
    expect(onColumnReorder).not.toHaveBeenCalled()

    fireEvent.dragStart(priceHeader)
    fireEvent.dragOver(statusHeader)
    fireEvent.drop(statusHeader)
    expect(onColumnReorder).toHaveBeenCalledTimes(1)

    // Consumer onScroll is called alongside virtualization
    fireEvent.scroll(grid, { target: { scrollTop: 36, scrollLeft: 100 } })
    expect(onScroll).toHaveBeenCalled()
  })

  it("handles read-only columns, empty/async rows, and resets undo on external row swap", () => {
    const onChange = vi.fn()
    const readOnlyCols: DataGridColumn<ItemRow>[] = [
      { key: "sku", header: "SKU", editable: false },
    ]
    const { rerender } = render(
      <DataGrid
        columns={readOnlyCols}
        rows={[]}
        onRowsChange={onChange}
        getRowId={(r) => r.id}
      />
    )
    const grid = screen.getByRole("grid")
    expect(grid).toHaveAttribute("tabindex", "0")

    // Async rows arrive
    rerender(
      <DataGrid
        columns={readOnlyCols}
        rows={INITIAL_ROWS}
        onRowsChange={onChange}
        getRowId={(r) => r.id}
      />
    )
    expect(
      document.querySelector('[data-slot="data-grid-fill-handle"]')
    ).not.toBeInTheDocument()

    // Read-only paste & delete do not fire onRowsChange
    fireEvent.paste(grid, {
      clipboardData: { getData: () => "A\nB\nC\nD" },
    })
    fireEvent.keyDown(grid, { key: "Delete" })
    expect(onChange).not.toHaveBeenCalled()

    // External rows swap resets undo history
    const editableCols: DataGridColumn<ItemRow>[] = [
      { key: "sku", header: "SKU" },
    ]
    const { rerender: rerenderEdit } = render(
      <DataGrid
        columns={editableCols}
        rows={INITIAL_ROWS}
        onRowsChange={onChange}
        getRowId={(r) => r.id}
      />
    )
    const secondGrid = screen.getAllByRole("grid")[1]!
    fireEvent.paste(secondGrid, {
      clipboardData: { getData: () => "EDITED" },
    })
    expect(onChange).toHaveBeenCalledTimes(1)
    onChange.mockClear()

    rerenderEdit(
      <DataGrid
        columns={editableCols}
        rows={[
          { id: "x", sku: "FRESH", price: 1, status: "active", active: true },
        ]}
        onRowsChange={onChange}
        getRowId={(r) => r.id}
      />
    )
    fireEvent.keyDown(secondGrid, { key: "z", ctrlKey: true })
    expect(onChange).not.toHaveBeenCalled()
  })

  it("pastes at the top-left of the selected range", () => {
    const onChange = vi.fn()
    render(<ControlledHarness onChange={onChange} />)
    fireEvent.pointerDown(gridCell(0, 0), { button: 0 })
    fireEvent.pointerEnter(gridCell(1, 1))
    fireEvent.pointerUp(window)

    fireEvent.paste(screen.getByRole("grid"), {
      clipboardData: { getData: () => "PASTED" },
    })
    expect(gridCell(0, 0)).toHaveTextContent("PASTED")
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it("lets Tab leave the grid from its last cell and Shift+Tab from its first", async () => {
    const user = userEvent.setup()
    render(
      <>
        <button type="button">Before</button>
        <ControlledHarness />
        <button type="button">After</button>
      </>
    )
    act(() => gridCell(0, 0).focus())
    await user.tab({ shift: true })
    expect(screen.getByRole("button", { name: "Before" })).toHaveFocus()

    fireEvent.pointerDown(gridCell(2, 3), { button: 0 })
    fireEvent.pointerUp(window)
    act(() => gridCell(2, 3).focus())
    await user.tab()
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus()
  })

  it("commits and leaves the grid when Tab is pressed while editing the last cell", async () => {
    const user = userEvent.setup()
    render(
      <>
        <DataGrid
          columns={[{ key: "sku", header: "SKU" }]}
          defaultRows={[{ id: "1", sku: "SKU-001" }]}
        />
        <button type="button">After</button>
      </>
    )
    act(() => gridCell(0, 0).focus())
    await user.keyboard("Z")
    await user.tab()
    expect(gridCell(0, 0)).toHaveTextContent("Z")
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus()
  })

  it("scrolls the active cell back into view when editing starts from the grid", () => {
    render(
      <DataGrid
        columns={[{ key: "sku", header: "SKU" }]}
        defaultRows={Array.from({ length: 200 }, (_, i) => ({ sku: `S${i}` }))}
        height={240}
      />
    )
    const grid = screen.getByRole("grid")
    fireEvent.scroll(grid, { target: { scrollTop: 3600 } })
    expect(gridCell(0, 0)).toBeNull()
    expect(grid).toHaveAttribute("tabindex", "0")

    fireEvent.keyDown(grid, { key: "Enter" })
    fireEvent.scroll(grid)
    expect(screen.getByRole("textbox", { name: "SKU" })).toHaveValue("S0")
  })

  it("commits on blur without pulling focus back into the grid", async () => {
    const user = userEvent.setup()
    render(
      <>
        <ControlledHarness />
        <button type="button">After</button>
      </>
    )
    await user.dblClick(gridCell(0, 0))
    await user.clear(screen.getByRole("textbox", { name: "SKU" }))
    await user.keyboard("BLURRED")
    await user.click(screen.getByRole("button", { name: "After" }))
    expect(gridCell(0, 0)).toHaveTextContent("BLURRED")
    expect(screen.getByRole("button", { name: "After" })).toHaveFocus()
  })

  it("matches a typed letter to a select option and toggles a checkbox cell with Space", async () => {
    const user = userEvent.setup()
    render(<ControlledHarness />)
    fireEvent.pointerDown(gridCell(0, 2), { button: 0 })
    fireEvent.pointerUp(window)
    act(() => gridCell(0, 2).focus())
    await user.keyboard("d")
    expect(screen.getByRole("combobox", { name: "Status" })).toHaveValue(
      "draft"
    )
    await user.keyboard("{Escape}")

    await user.keyboard("{ArrowRight}")
    const checkbox = screen.getAllByRole<HTMLInputElement>("checkbox", {
      name: "Active",
    })[0]!
    const wasChecked = checkbox.checked
    await user.keyboard(" ")
    expect(checkbox.checked).toBe(!wasChecked)
  })

  it("ignores a fill-handle click that covers no new cells", () => {
    const onChange = vi.fn()
    render(<ControlledHarness onChange={onChange} />)
    fireEvent.pointerDown(
      document.querySelector('[data-slot="data-grid-fill-handle"]')!,
      { button: 0 }
    )
    fireEvent.pointerUp(window)
    expect(onChange).not.toHaveBeenCalled()
  })

  it("forwards ref while keeping keyboard focus working", async () => {
    const user = userEvent.setup()
    const ref = React.createRef<HTMLDivElement>()
    render(
      <DataGrid
        ref={ref}
        columns={COLUMNS}
        defaultRows={INITIAL_ROWS}
        getRowId={(r) => r.id}
      />
    )
    expect(ref.current).toBe(screen.getByRole("grid"))
    act(() => gridCell(0, 0).focus())
    await user.keyboard("{ArrowDown}")
    expect(gridCell(1, 0)).toHaveFocus()
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(<ControlledHarness />)
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
