"use client"

import * as React from "react"

import { DataGrid, type DataGridColumn } from "@/registry/default/ui/data-grid"

const ROW_COUNT = 100_000
const COL_COUNT = 50

const COLUMNS: DataGridColumn<Record<string, unknown>>[] = Array.from(
  { length: COL_COUNT },
  (_, colIndex) => ({
    key: `c${colIndex}`,
    header: colIndex === 0 ? "ID" : `Col ${colIndex}`,
    width: colIndex === 0 ? 110 : 120,
    frozen: colIndex === 0,
    type: colIndex % 3 === 1 ? "number" : "text",
  })
)

function buildRows(): Record<string, unknown>[] {
  const list = new Array<Record<string, unknown>>(ROW_COUNT)
  for (let r = 0; r < ROW_COUNT; r++) {
    const row: Record<string, unknown> = { id: r, c0: `ROW-${r + 1}` }
    for (let c = 1; c < COL_COUNT; c++) {
      row[`c${c}`] = c % 3 === 1 ? (r + 1) * c : `R${r + 1}C${c}`
    }
    list[r] = row
  }
  return list
}

export function DataGridScalePreview() {
  const initialRows = React.useMemo(() => buildRows(), [])
  const [rows, setRows] = React.useState(initialRows)

  return (
    <div className="flex w-full max-w-2xl flex-col gap-2">
      <DataGrid
        columns={COLUMNS}
        rows={rows}
        onRowsChange={(next) => setRows(next)}
        getRowId={(row) => String(row.id)}
        height={320}
      />
      <p className="text-xs text-muted-foreground tabular-nums">
        {ROW_COUNT.toLocaleString("en-US")} rows × {COL_COUNT} columns
        (5,000,000 cells) virtualized on both axes.
      </p>
    </div>
  )
}
