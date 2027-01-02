"use client"

import * as React from "react"
import { createPortal } from "react-dom"

import type { DockNode } from "@/registry/default/lib/dock-layout-utils"

export interface DockPanelDefinition {
  title: React.ReactNode
  icon?: React.ReactNode
  render: () => React.ReactNode
  closable?: boolean
}

export type DockPanels = Record<string, DockPanelDefinition>

export function getDockPanel(panels: DockPanels, panelId: string) {
  return Object.hasOwn(panels, panelId) ? panels[panelId] : undefined
}

export function getDockPanelLabel(panels: DockPanels, panelId: string) {
  const title = getDockPanel(panels, panelId)?.title
  return typeof title === "string" ? title : panelId
}

function createPanelHost(panelId: string) {
  const element = document.createElement("div")
  element.dataset.slot = "dock-panel-host"
  element.dataset.panelId = panelId
  element.className = "h-full w-full overflow-auto"

  const scrollPositions = new Map<Element, { left: number; top: number }>()

  element.addEventListener(
    "scroll",
    ({ target }) => {
      if (!(target instanceof Element) || element.closest("[hidden]")) return
      scrollPositions.set(target, {
        left: target.scrollLeft,
        top: target.scrollTop,
      })
    },
    true
  )

  function attachTo(parent: HTMLElement) {
    if (element.parentElement === parent) return
    parent.appendChild(element)
    for (const [scroller, { left, top }] of scrollPositions) {
      if (!element.contains(scroller)) {
        scrollPositions.delete(scroller)
        continue
      }
      scroller.scrollLeft = left
      scroller.scrollTop = top
    }
  }

  return { element, attachTo }
}

export function DockLayoutPanel({
  panelId,
  groupId,
  layout,
  slotsRef,
  parkRef,
  children,
}: {
  panelId: string
  groupId: string | null
  layout: DockNode | null
  slotsRef: React.RefObject<Map<string, HTMLElement>>
  parkRef: React.RefObject<HTMLElement | null>
  children: React.ReactNode
}) {
  const [host] = React.useState(() => createPanelHost(panelId))

  React.useLayoutEffect(() => () => host.element.remove(), [host])

  React.useLayoutEffect(() => {
    const slot = groupId === null ? null : slotsRef.current.get(groupId)
    const parent = slot ?? parkRef.current
    if (parent) host.attachTo(parent)
  }, [groupId, host, layout, parkRef, slotsRef])

  return createPortal(children, host.element)
}
