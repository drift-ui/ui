"use client"

import * as React from "react"

import {
  applyDockDrop,
  detectDropZone,
  findGroupById,
  isDockDropNoop,
  resolveTabInsertion,
  type DockDropTarget,
  type DockNode,
} from "@/registry/default/lib/dock-layout-utils"

type DockDrag = { panelId: string; target: DockDropTarget | null }

function readDropTarget(
  event: React.DragEvent,
  layout: DockNode | null,
  panelId: string
): DockDropTarget | null {
  if (!(event.target instanceof Element)) return null
  const groupElement = event.target.closest<HTMLElement>(
    '[data-slot="dock-group"]'
  )
  const groupId = groupElement?.dataset.groupId
  if (!groupElement || !groupId || !findGroupById(layout, groupId)) return null

  const header = event.target.closest('[data-slot="dock-header"]')
  if (header) {
    const tabs = Array.from(
      header.querySelectorAll<HTMLElement>('[data-slot="dock-tab"]'),
      (tab) => {
        const { left, width } = tab.getBoundingClientRect()
        return { panelId: tab.dataset.panelId!, center: left + width / 2 }
      }
    )
    const beforePanelId = resolveTabInsertion(tabs, event.clientX)
    const target = { type: "tab", groupId, beforePanelId } as const
    return isDockDropNoop(layout, panelId, target) ? null : target
  }

  const body = groupElement.querySelector('[data-slot="dock-body"]')
  if (!body) return null
  const zone = detectDropZone(
    body.getBoundingClientRect(),
    event.clientX,
    event.clientY
  )
  const target = { type: "zone", groupId, zone } as const
  return isDockDropNoop(layout, panelId, target) ? null : target
}

function isSameTarget(a: DockDropTarget | null, b: DockDropTarget | null) {
  if (a === null || b === null) return a === b
  if (a.groupId !== b.groupId) return false
  if (a.type === "zone") return b.type === "zone" && a.zone === b.zone
  return b.type === "tab" && a.beforePanelId === b.beforePanelId
}

export function useDockDrag({
  layout,
  onDrop,
}: {
  layout: DockNode | null
  onDrop: (layout: DockNode | null, panelId: string) => void
}) {
  const [drag, setDrag] = React.useState<DockDrag | null>(null)

  function start(event: React.DragEvent, panelId: string) {
    event.dataTransfer.setData("text/x-dock-panel", panelId)
    event.dataTransfer.effectAllowed = "move"
    setDrag({ panelId, target: null })
  }

  function setTarget(target: DockDropTarget | null) {
    setDrag((current) => {
      if (!current || isSameTarget(current.target, target)) return current
      return { ...current, target }
    })
  }

  function handleDragOver(event: React.DragEvent) {
    if (!drag) return
    const target = readDropTarget(event, layout, drag.panelId)
    if (target) event.preventDefault()
    setTarget(target)
  }

  function handleDragLeave(event: React.DragEvent) {
    const next = event.relatedTarget
    if (next instanceof Node && event.currentTarget.contains(next)) return
    setTarget(null)
  }

  function handleDrop(event: React.DragEvent) {
    if (!drag) return
    event.preventDefault()
    const target = readDropTarget(event, layout, drag.panelId)
    setDrag(null)
    if (target)
      onDrop(applyDockDrop(layout, drag.panelId, target), drag.panelId)
  }

  return {
    draggedPanelId: drag?.panelId ?? null,
    dropTarget: drag?.target ?? null,
    start,
    end: () => setDrag(null),
    handleDragOver,
    handleDragLeave,
    handleDrop,
  }
}
