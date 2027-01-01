"use client"

import * as React from "react"

import { DockLayout, type DockNode } from "@/registry/default/ui/dock-layout"

const INITIAL_LAYOUT: DockNode = {
  type: "split",
  id: "root",
  direction: "row",
  sizes: [26, 74],
  children: [
    { type: "group", id: "sidebar", tabs: ["schema"], activeTab: "schema" },
    {
      type: "split",
      id: "main",
      direction: "column",
      sizes: [58, 42],
      children: [
        {
          type: "group",
          id: "editor-group",
          tabs: ["editor", "notes"],
          activeTab: "editor",
        },
        {
          type: "group",
          id: "results-group",
          tabs: ["results"],
          activeTab: "results",
        },
      ],
    },
  ],
}

function SqlEditorPanel() {
  const [sql, setSql] = React.useState(
    "SELECT id, sku, price\nFROM products\nWHERE status = 'active'\nORDER BY price DESC;"
  )
  return (
    <textarea
      aria-label="SQL query editor"
      value={sql}
      onChange={(e) => setSql(e.target.value)}
      className="h-full w-full resize-none bg-background p-3 font-mono text-xs text-foreground outline-none"
    />
  )
}

function NotesPanel() {
  const [note, setNote] = React.useState(
    "Drag this tab to any panel edge to split, or use the menu button for keyboard moves."
  )
  return (
    <textarea
      aria-label="Notes"
      value={note}
      onChange={(e) => setNote(e.target.value)}
      className="h-full w-full resize-none bg-background p-3 text-xs text-foreground outline-none"
    />
  )
}

export function DockLayoutPreview() {
  const [layout, setLayout] = React.useState<DockNode | null>(INITIAL_LAYOUT)
  const [resetKey, setResetKey] = React.useState(0)

  const panels = React.useMemo(
    () => ({
      schema: {
        title: "Schema",
        closable: false,
        render: () => (
          <ul className="space-y-1 p-3 text-xs text-muted-foreground">
            <li className="font-medium text-foreground">products</li>
            <li className="pl-3">id (uuid)</li>
            <li className="pl-3">sku (text)</li>
            <li className="pl-3">price (numeric)</li>
            <li className="pl-3">status (text)</li>
          </ul>
        ),
      },
      editor: {
        title: "query.sql",
        render: () => <SqlEditorPanel />,
      },
      notes: {
        title: "Notes",
        render: () => <NotesPanel />,
      },
      results: {
        title: "Results",
        render: () => (
          <div className="p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">3 rows returned</p>
            <p className="mt-1 tabular-nums">SKU-001 · $149.00 · active</p>
            <p className="tabular-nums">SKU-002 · $89.50 · active</p>
            <p className="tabular-nums">SKU-004 · $34.00 · active</p>
          </div>
        ),
      },
    }),
    []
  )

  return (
    <div className="flex w-full max-w-3xl flex-col gap-2">
      <DockLayout
        key={resetKey}
        layout={layout}
        onLayoutChange={setLayout}
        panels={panels}
        height={320}
      />
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span>
          Drag tabs to edges to split, double-click to maximize, or use F6 /
          Ctrl+Tab
        </span>
        <button
          type="button"
          onClick={() => {
            setLayout(INITIAL_LAYOUT)
            setResetKey((k) => k + 1)
          }}
          className="rounded-sm px-2 py-0.5 font-medium text-foreground hover:bg-muted"
        >
          Reset layout
        </button>
      </div>
    </div>
  )
}
