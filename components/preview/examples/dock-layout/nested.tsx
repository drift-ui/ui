"use client"

import * as React from "react"
import { BracesIcon, FileTextIcon, ListTreeIcon } from "lucide-react"

import { DockLayout, type DockNode } from "@/registry/default/ui/dock-layout"

const DOCS_LAYOUT: DockNode = {
  type: "split",
  id: "docs",
  direction: "row",
  sizes: [26, 36, 38],
  children: [
    { type: "group", id: "left", tabs: ["outline"] },
    { type: "group", id: "center", tabs: ["draft"] },
    { type: "group", id: "right", tabs: ["json"] },
  ],
}

const OUTLINE = [
  "Overview",
  "Install the agent",
  "Rotate a key",
  "Revoke access",
]

export function DockLayoutNestedPreview() {
  const [layout, setLayout] = React.useState<DockNode | null>(DOCS_LAYOUT)

  return (
    <div className="w-full overflow-x-auto">
      <DockLayout
        layout={layout}
        onLayoutChange={setLayout}
        height={340}
        className="min-w-xl"
        panels={{
          outline: {
            title: "Outline",
            icon: <ListTreeIcon />,
            render: () => (
              <ol className="grid gap-2 p-3 text-xs">
                {OUTLINE.map((heading) => (
                  <li key={heading}>{heading}</li>
                ))}
              </ol>
            ),
          },
          draft: {
            title: "rotate-a-key.md",
            icon: <FileTextIcon />,
            render: () => (
              <textarea
                aria-label="rotate-a-key.md"
                defaultValue={
                  "Create the new key first, then deploy it. Revoke the old key once its last-used time stops changing."
                }
                className="block h-full w-full resize-none bg-transparent p-3 text-sm leading-6 outline-none"
              />
            ),
          },
          json: {
            title: "layout.json",
            icon: <BracesIcon />,
            closable: false,
            render: () => (
              <pre className="p-3 font-mono text-xs leading-5 text-muted-foreground">
                {JSON.stringify(layout, null, 2)}
              </pre>
            ),
          },
        }}
      />
    </div>
  )
}
