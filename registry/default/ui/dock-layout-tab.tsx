"use client"

import * as React from "react"
import { XIcon } from "lucide-react"

import { cn } from "@/registry/default/lib/utils"
import type { DockPanelDefinition } from "@/registry/default/ui/dock-layout-panel"

export function DockLayoutTab({
  panelId,
  panel,
  tabDomId,
  panelDomId,
  isSelected,
  isDragging,
  insertion,
  onSelect,
  onStep,
  onClose,
  onToggleMaximize,
  onDragStart,
  onDragEnd,
}: {
  panelId: string
  panel: DockPanelDefinition
  tabDomId: string
  panelDomId: string
  isSelected: boolean
  isDragging: boolean
  insertion: "before" | "after" | null
  onSelect: () => void
  onStep: (to: "previous" | "next" | "first" | "last") => void
  onClose: () => void
  onToggleMaximize: () => void
  onDragStart: (event: React.DragEvent) => void
  onDragEnd: () => void
}) {
  const isClosable = panel.closable !== false

  function handleKeyDown(event: React.KeyboardEvent) {
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault()
        onStep("next")
        break
      case "ArrowLeft":
        event.preventDefault()
        onStep("previous")
        break
      case "Home":
        event.preventDefault()
        onStep("first")
        break
      case "End":
        event.preventDefault()
        onStep("last")
        break
      case "Delete":
        if (!isClosable) return
        event.preventDefault()
        onClose()
    }
  }

  return (
    <div
      role="presentation"
      className={cn(
        "group/tab relative flex shrink-0 transition-opacity",
        isDragging && "opacity-40"
      )}
    >
      <button
        id={tabDomId}
        type="button"
        role="tab"
        draggable
        aria-selected={isSelected}
        aria-controls={isSelected ? panelDomId : undefined}
        tabIndex={isSelected ? 0 : -1}
        data-slot="dock-tab"
        data-panel-id={panelId}
        onClick={onSelect}
        onDoubleClick={onToggleMaximize}
        onKeyDown={handleKeyDown}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={cn(
          "flex h-7 max-w-44 items-center gap-1.5 rounded-sm px-2 text-xs font-medium whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-3.5",
          isClosable && "pr-6.5",
          isSelected && "bg-accent text-accent-foreground"
        )}
      >
        {panel.icon}
        <span className="truncate">{panel.title}</span>
      </button>
      {isClosable && (
        <button
          type="button"
          aria-hidden
          tabIndex={-1}
          data-slot="dock-tab-close"
          onClick={onClose}
          className={cn(
            "absolute top-1 right-0.5 flex size-5 items-center justify-center rounded-sm text-muted-foreground opacity-0 transition-opacity group-hover/tab:opacity-100 hover:bg-foreground/10 hover:text-foreground",
            isSelected && "opacity-100"
          )}
        >
          <XIcon className="size-3" />
        </button>
      )}
      {insertion && (
        <span
          aria-hidden
          data-slot="dock-tab-insertion"
          data-side={insertion}
          className={cn(
            "pointer-events-none absolute inset-y-0.5 w-0.5 rounded-full bg-primary",
            insertion === "before" ? "-left-0.5" : "-right-0.5"
          )}
        />
      )}
    </div>
  )
}
