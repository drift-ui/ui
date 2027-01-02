"use client"

import * as React from "react"
import {
  ArrowRightIcon,
  EllipsisIcon,
  Maximize2Icon,
  Minimize2Icon,
  PanelBottomIcon,
  PanelLeftIcon,
  PanelRightIcon,
  PanelTopIcon,
  XIcon,
} from "lucide-react"

import type { DockDropZone } from "@/registry/default/lib/dock-layout-utils"
import { Button } from "@/registry/default/ui/button"
import { FilterMenu, FilterMenuItem } from "@/registry/default/ui/filter-menu"

const SPLIT_ITEMS = [
  { zone: "right", label: "Split right", Icon: PanelRightIcon },
  { zone: "bottom", label: "Split down", Icon: PanelBottomIcon },
  { zone: "left", label: "Split left", Icon: PanelLeftIcon },
  { zone: "top", label: "Split up", Icon: PanelTopIcon },
] as const

function MenuDivider() {
  return <div role="separator" className="-mx-1 my-1 h-px bg-border" />
}

export function DockLayoutMenu({
  label,
  canSplit,
  canClose,
  isMaximized,
  moveTargets,
  onSplit,
  onMove,
  onToggleMaximize,
  onClose,
}: {
  label: string
  canSplit: boolean
  canClose: boolean
  isMaximized: boolean
  moveTargets: { groupId: string; label: string }[]
  onSplit: (zone: Exclude<DockDropZone, "center">) => void
  onMove: (groupId: string) => void
  onToggleMaximize: () => void
  onClose: () => void
}) {
  const didMoveFocusRef = React.useRef(false)

  function runAndMoveFocus(action: () => void) {
    didMoveFocusRef.current = true
    action()
  }

  return (
    <FilterMenu
      align="end"
      onCloseAutoFocus={(event) => {
        if (!didMoveFocusRef.current) return
        didMoveFocusRef.current = false
        event.preventDefault()
      }}
      trigger={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Tab actions for ${label}`}
          className="size-7 rounded-sm text-muted-foreground focus-visible:ring-2 focus-visible:ring-inset"
        >
          <EllipsisIcon />
        </Button>
      }
    >
      {canSplit && (
        <>
          {SPLIT_ITEMS.map(({ zone, label: itemLabel, Icon }) => (
            <FilterMenuItem
              key={zone}
              onSelect={() => runAndMoveFocus(() => onSplit(zone))}
            >
              <Icon />
              {itemLabel}
            </FilterMenuItem>
          ))}
          <MenuDivider />
        </>
      )}
      {moveTargets.length > 0 && (
        <>
          {moveTargets.map((target) => (
            <FilterMenuItem
              key={target.groupId}
              onSelect={() => runAndMoveFocus(() => onMove(target.groupId))}
            >
              <ArrowRightIcon />
              <span className="max-w-48 truncate">
                Move to {target.label} group
              </span>
            </FilterMenuItem>
          ))}
          <MenuDivider />
        </>
      )}
      <FilterMenuItem onSelect={onToggleMaximize}>
        {isMaximized ? <Minimize2Icon /> : <Maximize2Icon />}
        {isMaximized ? "Restore" : "Maximize"}
      </FilterMenuItem>
      {canClose && (
        <FilterMenuItem onSelect={() => runAndMoveFocus(onClose)}>
          <XIcon />
          Close
        </FilterMenuItem>
      )}
    </FilterMenu>
  )
}
