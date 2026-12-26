"use client"

import * as React from "react"

import { DataGrid, type DataGridColumn } from "@/registry/default/ui/data-grid"

const ROW_COUNT = 100_000
const COL_COUNT = 50

interface ScaleRow extends Record<string, unknown> {
  id: number
}

const COLUMNS: DataGridColumn<ScaleRow>[] = Array.from(
  { length: COL_COUNT },
  (_, colIndex) => ({
    key: `c${colIndex}`,
    header: colIndex === 0 ? "ID" : `Col ${colIndex}`,
    width: colIndex === 0 ? 110 : 120,
    frozen: colIndex === 0,
    editable: false,
    type: colIndex % 3 === 1 ? "number" : "text",
    format: (value, row) => {
      if (value !== undefined && value !== null && value !== "") {
        return String(value)
      }
      if (colIndex === 0) return `ROW-${row.id + 1}`
      return colIndex % 3 === 1
        ? String((row.id + 1) * colIndex)
        : `R${row.id + 1}C${colIndex}`
    },
  })
)

export function DataGridScalePreview() {
  const initialRows = React.useMemo<ScaleRow[]>(
    () => Array.from({ length: ROW_COUNT }, (_, id) => ({ id })),
    []
  )
  const [rows, setRows] = React.useState(initialRows)

  return (
    <div className="flex w-full max-w-2xl flex-col gap-2">
      <DataGrid
        columns={COLUMNS}
        rows={rows}
        onRowsChange={(next) => setRows(next)}
        getRowId={(row) => row.id}
        createRow={(index) => ({ id: index })}
        height={320}
      />
      <p className="text-xs text-muted-foreground tabular-nums">
        {ROW_COUNT.toLocaleString("en-US")} rows × {COL_COUNT} columns
        (5,000,000 cells) virtualized on both axes (read-only demo).
      </p>
    </div>
  )
}
