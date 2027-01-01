"use client"

import * as React from "react"

import { DockLayout, type DockNode } from "@/registry/default/ui/dock-layout"

const NESTED_LAYOUT: DockNode = {
  type: "split",
  id: "outer",
  direction: "row",
  sizes: [30, 40, 30],
  children: [
    { type: "group", id: "left", tabs: ["files"], activeTab: "files" },
    { type: "group", id: "center", tabs: ["preview"], activeTab: "preview" },
    { type: "group", id: "right", tabs: ["inspector"], activeTab: "inspector" },
  ],
}

export function DockLayoutNestedPreview() {
  const [layout, setLayout] = React.useState<DockNode | null>(NESTED_LAYOUT)

  const panels = React.useMemo(
    () => ({
      files: {
        title: "Files",
        render: () => (
          <div className="p-3 text-xs text-muted-foreground">
            src/app/page.tsx
          </div>
        ),
      },
      preview: {
        title: "Preview",
        render: () => (
          <div className="p-3 text-xs text-muted-foreground">
            Live viewport (state persists across splits and moves)
          </div>
        ),
      },
      inspector: {
        title: "Inspector",
        render: () => (
          <div className="p-3 text-xs text-muted-foreground">
            Computed styles & layout JSON
          </div>
        ),
      },
    }),
    []
  )

  return (
    <div className="flex w-full max-w-3xl flex-col gap-2">
      <DockLayout
        layout={layout}
        onLayoutChange={setLayout}
        panels={panels}
        height={240}
      />
      <pre className="max-h-24 overflow-auto rounded-md border border-border bg-muted/40 p-2 font-mono text-[11px] text-muted-foreground">
        {JSON.stringify(layout)}
      </pre>
    </div>
  )
}
