"use client"

import * as React from "react"

import {
  DataGrid,
  type DataGridChange,
  type DataGridColumn,
} from "@/registry/default/ui/data-grid"

interface ProductRow extends Record<string, unknown> {
  id: string
  sku: string
  name: string
  price: number | null | ""
  status: string
  updatedAt: string
  active: boolean
}

const currency = (value: unknown) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return String(value ?? "")
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(value)
}

const COLUMNS: DataGridColumn<ProductRow>[] = [
  { key: "sku", header: "SKU", width: 120, frozen: true },
  { key: "name", header: "Product", width: 180 },
  {
    key: "price",
    header: "Price",
    type: "number",
    width: 110,
    format: currency,
    validate: (v) =>
      typeof v === "number" && v <= 0 ? "Price must be positive" : null,
  },
  {
    key: "status",
    header: "Status",
    type: "select",
    width: 130,
    options: [
      { label: "Active", value: "active" },
      { label: "Draft", value: "draft" },
      { label: "Archived", value: "archived" },
    ],
  },
  { key: "updatedAt", header: "Updated", type: "date", width: 140 },
  { key: "active", header: "In stock", type: "boolean", width: 90 },
]

const INITIAL_ROWS: ProductRow[] = [
  {
    id: "1",
    sku: "SKU-001",
    name: "Mechanical Keyboard",
    price: 149.0,
    status: "active",
    updatedAt: "2026-12-10",
    active: true,
  },
  {
    id: "2",
    sku: "SKU-002",
    name: "USB-C Dock",
    price: 89.5,
    status: "active",
    updatedAt: "2026-12-14",
    active: true,
  },
  {
    id: "3",
    sku: "SKU-003",
    name: "Monitor Arm",
    price: 120.0,
    status: "draft",
    updatedAt: "2026-12-18",
    active: false,
  },
  {
    id: "4",
    sku: "SKU-004",
    name: "Desk Mat",
    price: 34.0,
    status: "active",
    updatedAt: "2026-12-20",
    active: true,
  },
  {
    id: "5",
    sku: "SKU-005",
    name: "Webcam 4K",
    price: 199.0,
    status: "archived",
    updatedAt: "2026-12-22",
    active: false,
  },
  {
    id: "6",
    sku: "SKU-006",
    name: "Laptop Stand",
    price: 64.0,
    status: "active",
    updatedAt: "2026-12-22",
    active: true,
  },
  {
    id: "7",
    sku: "SKU-007",
    name: "Noise-Canceling Headset",
    price: 249.0,
    status: "draft",
    updatedAt: "2026-12-23",
    active: false,
  },
  {
    id: "8",
    sku: "SKU-008",
    name: "Cable Organizer",
    price: 18.5,
    status: "active",
    updatedAt: "2026-12-23",
    active: true,
  },
]

export function DataGridPreview() {
  const [rows, setRows] = React.useState<ProductRow[]>(INITIAL_ROWS)
  const [lastChange, setLastChange] = React.useState<string>("Ready")

  const handleRowsChange = (
    nextRows: ProductRow[],
    change: DataGridChange<ProductRow>
  ) => {
    setRows(nextRows)
    setLastChange(
      `${change.type} (rows ${change.range.top + 1}–${change.range.bottom + 1})`
    )
  }

  return (
    <div className="flex w-full max-w-2xl flex-col gap-2">
      <DataGrid
        columns={COLUMNS}
        rows={rows}
        onRowsChange={handleRowsChange}
        getRowId={(row) => row.id}
        createRow={(index) => ({
          id: String(index + 1),
          sku: "",
          name: "",
          price: null,
          status: "draft",
          updatedAt: "",
          active: false,
        })}
        height={300}
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>Type to edit, drag the corner handle to fill</span>
        <span role="status" className="tabular-nums">
          {lastChange}
        </span>
      </div>
    </div>
  )
}
