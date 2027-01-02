"use client"

import * as React from "react"
import { Maximize2Icon, Minimize2Icon } from "lucide-react"

import type {
  DockDropTarget,
  DockDropZone,
  DockGroupNode,
} from "@/registry/default/lib/dock-layout-utils"
import { cn } from "@/registry/default/lib/utils"
import { Button } from "@/registry/default/ui/button"
import { DockLayoutMenu } from "@/registry/default/ui/dock-layout-menu"
import {
  getDockPanel,
  getDockPanelLabel,
  type DockPanels,
} from "@/registry/default/ui/dock-layout-panel"
import { DockLayoutTab } from "@/registry/default/ui/dock-layout-tab"

const ZONE_CLASSES: Record<DockDropZone, string> = {
  center: "",
  left: "right-1/2",
  right: "left-1/2",
  top: "bottom-1/2",
  bottom: "top-1/2",
}

export type DockGroupActions = {
  activate: (panelId: string) => void
  close: (panelId: string) => void
  move: (panelId: string, groupId: string) => void
  split: (
    panelId: string,
    groupId: string,
    zone: Exclude<DockDropZone, "center">
  ) => void
  toggleMaximize: (groupId: string) => void
  startDrag: (event: React.DragEvent, panelId: string) => void
  endDrag: () => void
}

export function DockLayoutGroup({
  group,
  moveTargets,
  panels,
  idPrefix,
  grow,
  isMaximized,
  isHidden,
  draggedPanelId,
  dropTarget,
  slotsRef,
  actions,
  children,
}: {
  group: DockGroupNode
  moveTargets: { groupId: string; label: string }[]
  panels: DockPanels
  idPrefix: string
  grow: number
  isMaximized: boolean
  isHidden: boolean
  draggedPanelId: string | null
  dropTarget: DockDropTarget | null
  slotsRef: React.RefObject<Map<string, HTMLElement>>
  actions: DockGroupActions
  children?: React.ReactNode
}) {
  const { id: groupId, tabs, activeTab } = group
  const panelDomId = `${idPrefix}-panel-${groupId}`
  const activePanel = activeTab ? getDockPanel(panels, activeTab) : undefined

  const slotRef = React.useCallback(
    (element: HTMLDivElement) => {
      const slots = slotsRef.current
      slots.set(groupId, element)
      return () => {
        if (slots.get(groupId) === element) slots.delete(groupId)
      }
    },
    [groupId, slotsRef]
  )

  function handleStep(
    panelId: string,
    to: "previous" | "next" | "first" | "last"
  ) {
    const index = tabs.indexOf(panelId)
    const targets = {
      previous: (index - 1 + tabs.length) % tabs.length,
      next: (index + 1) % tabs.length,
      first: 0,
      last: tabs.length - 1,
    }
    actions.activate(tabs[targets[to]]!)
  }

  function getInsertion(panelId: string, index: number) {
    if (dropTarget?.type !== "tab") return null
    if (dropTarget.beforePanelId === panelId) return "before"
    const isLast = index === tabs.length - 1
    return dropTarget.beforePanelId === null && isLast ? "after" : null
  }

  return (
    <div
      data-slot="dock-group"
      data-group-id={groupId}
      data-maximized={isMaximized || undefined}
      style={{ flex: `${grow} 1 0%` }}
      className={cn(
        "@container/dock-group relative flex min-h-0 min-w-0 flex-col overflow-hidden rounded-box border bg-background shadow-control",
        isMaximized && "absolute inset-1.5 z-20",
        isHidden && "invisible"
      )}
    >
      <div
        data-slot="dock-header"
        className="flex h-9 shrink-0 items-center gap-1 border-b px-1"
      >
        <div
          role="tablist"
          aria-label="Panel tabs"
          className="flex min-w-0 flex-1 [scrollbar-width:none] items-center gap-1 self-stretch overflow-x-auto"
        >
          {tabs.map((panelId, index) => (
            <DockLayoutTab
              key={panelId}
              panelId={panelId}
              panel={getDockPanel(panels, panelId)!}
              tabDomId={`${idPrefix}-tab-${panelId}`}
              panelDomId={panelDomId}
              isSelected={panelId === activeTab}
              isDragging={panelId === draggedPanelId}
              insertion={getInsertion(panelId, index)}
              onSelect={() => actions.activate(panelId)}
              onStep={(to) => handleStep(panelId, to)}
              onClose={() => actions.close(panelId)}
              onToggleMaximize={() => actions.toggleMaximize(groupId)}
              onDragStart={(event) => actions.startDrag(event, panelId)}
              onDragEnd={actions.endDrag}
            />
          ))}
        </div>
        {activeTab && activePanel && (
          <div className="flex shrink-0 items-center">
            <DockLayoutMenu
              label={getDockPanelLabel(panels, activeTab)}
              canSplit={tabs.length > 1}
              canClose={activePanel.closable !== false}
              isMaximized={isMaximized}
              moveTargets={moveTargets}
              onSplit={(zone) => actions.split(activeTab, groupId, zone)}
              onMove={(targetId) => actions.move(activeTab, targetId)}
              onToggleMaximize={() => actions.toggleMaximize(groupId)}
              onClose={() => actions.close(activeTab)}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={isMaximized ? "Restore panel" : "Maximize panel"}
              onClick={() => actions.toggleMaximize(groupId)}
              className="hidden size-7 rounded-sm text-muted-foreground focus-visible:ring-2 focus-visible:ring-inset @3xs/dock-group:inline-flex [&_svg:not([class*='size-'])]:size-3.5"
            >
              {isMaximized ? <Minimize2Icon /> : <Maximize2Icon />}
            </Button>
          </div>
        )}
      </div>
      <div data-slot="dock-body" className="relative min-h-0 flex-1">
        <div
          ref={slotRef}
          id={panelDomId}
          role="tabpanel"
          aria-labelledby={activeTab && `${idPrefix}-tab-${activeTab}`}
          data-slot="dock-tabpanel"
          className="h-full overflow-hidden"
        >
          {children}
        </div>
        {dropTarget?.type === "zone" && (
          <div
            aria-hidden
            data-slot="dock-drop-indicator"
            data-zone={dropTarget.zone}
            className={cn(
              "pointer-events-none absolute inset-1 z-30 animate-in rounded-sm border border-primary/50 bg-primary/10 transition-[inset] duration-150 ease-out fade-in-0 motion-reduce:animate-none motion-reduce:transition-none",
              ZONE_CLASSES[dropTarget.zone]
            )}
          />
        )}
      </div>
    </div>
  )
}
