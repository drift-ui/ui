"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import {
  Maximize2Icon,
  Minimize2Icon,
  MoreVerticalIcon,
  XIcon,
} from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import {
  activateTab,
  closeTab,
  cycleGroupId,
  cycleTabInGroup,
  detectDropZone,
  findGroupContainingTab,
  listAllTabs,
  listGroups,
  moveTabToGroup,
  normalizeDockLayout,
  normalizeSizes,
  resizeSplit,
  splitGroupWithTab,
  type DockDropZone,
  type DockGroupNode,
  type DockNode,
  type DockSplitNode,
} from "@/registry/default/lib/dock-layout-utils"
import { cn } from "@/registry/default/lib/utils"

export type {
  DockDirection,
  DockDropZone,
  DockGroupNode,
  DockNode,
  DockSplitNode,
} from "@/registry/default/lib/dock-layout-utils"

export interface DockPanelDefinition {
  title: React.ReactNode
  render: () => React.ReactNode
  closable?: boolean
}

export interface DockLayoutProps extends Omit<
  React.ComponentProps<"div">,
  "onChange"
> {
  layout?: DockNode | null
  defaultLayout?: DockNode | null
  onLayoutChange?: (layout: DockNode | null) => void
  panels: Record<string, DockPanelDefinition>
  minPaneSize?: number
  height?: number | string
  emptyContent?: React.ReactNode
}

function subscribeToNothing() {
  return () => {}
}

function createHostElement(panelId: string): HTMLDivElement {
  const host = document.createElement("div")
  host.dataset.slot = "dock-panel-host"
  host.dataset.panelId = panelId
  host.className = "h-full w-full overflow-auto"
  return host
}

function findByDataset(
  root: HTMLElement | null,
  selector: string,
  key: string,
  value: string
): HTMLElement | undefined {
  if (!root) return undefined
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).find(
    (el) => el.dataset[key] === value
  )
}

function DockLayout({
  layout: layoutProp,
  defaultLayout = null,
  onLayoutChange,
  panels,
  minPaneSize = 10,
  height = 420,
  emptyContent = "No panels open",
  className,
  style,
  onKeyDown,
  ...props
}: DockLayoutProps) {
  const isHydrated = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )

  const { value: rawLayout, setValue: setLayout } =
    useControllableState<DockNode | null>({
      value: layoutProp,
      defaultValue: defaultLayout,
      onChange: onLayoutChange,
    })

  const layout = React.useMemo(
    () => normalizeDockLayout(rawLayout),
    [rawLayout]
  )
  const groups = React.useMemo(() => listGroups(layout), [layout])
  const openPanelIds = React.useMemo(() => listAllTabs(layout), [layout])

  const [maximizedGroupId, setMaximizedGroupId] = React.useState<string | null>(
    null
  )
  const [draggingTabId, setDraggingTabId] = React.useState<string | null>(null)
  const [hoverTarget, setHoverTarget] = React.useState<{
    groupId: string
    zone: DockDropZone
  } | null>(null)
  const [menuState, setMenuState] = React.useState<{
    groupId: string
    panelId: string
  } | null>(null)
  const [focusedGroupId, setFocusedGroupId] = React.useState<string | null>(
    null
  )
  // Persistent portal host DOM nodes stored in a Map (safe against prototype keys)
  const [hosts, setHosts] = React.useState<Map<string, HTMLDivElement>>(() => {
    const initial = new Map<string, HTMLDivElement>()
    if (typeof document !== "undefined") {
      for (const id of openPanelIds) {
        if (Object.prototype.hasOwnProperty.call(panels, id)) {
          initial.set(id, createHostElement(id))
        }
      }
    }
    return initial
  })

  const effectiveMaximizedId = React.useMemo(() => {
    if (!maximizedGroupId) return null
    return groups.some((g) => g.id === maximizedGroupId)
      ? maximizedGroupId
      : null
  }, [maximizedGroupId, groups])

  const slotsRef = React.useRef(new Map<string, HTMLDivElement>())
  const parkRef = React.useRef<HTMLDivElement>(null)
  const dragCleanupRef = React.useRef<(() => void) | null>(null)
  const rootRef = React.useRef<HTMLDivElement>(null)
  const pendingTabFocusRef = React.useRef<string | null>(null)
  const pendingMenuFocusGroupRef = React.useRef<string | null>(null)
  const idPrefix = React.useId().replace(/:/g, "")

  React.useEffect(() => {
    return () => {
      dragCleanupRef.current?.()
    }
  }, [])

  const restoreMenuTriggerFocus = React.useCallback((groupId: string) => {
    const groupEl = findByDataset(
      rootRef.current,
      '[data-slot="dock-group"]',
      "groupId",
      groupId
    )
    const trigger = groupEl?.querySelector<HTMLElement>(
      'button[data-slot="dock-tab-menu"]'
    )
    trigger?.focus()
  }, [])

  // Close tab action menu on outside click or Escape, restoring trigger focus
  React.useEffect(() => {
    if (!menuState) return
    const activeGroupId = menuState.groupId
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target?.closest('[data-slot="dock-tab-menu"]')) {
        setMenuState(null)
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault()
        setMenuState(null)
        restoreMenuTriggerFocus(activeGroupId)
      }
    }
    window.addEventListener("pointerdown", onPointerDown)
    window.addEventListener("keydown", onKey)
    return () => {
      window.removeEventListener("pointerdown", onPointerDown)
      window.removeEventListener("keydown", onKey)
    }
  }, [menuState, restoreMenuTriggerFocus])

  // Move focus into the first menuitem when a tab actions menu opens
  React.useEffect(() => {
    if (!menuState) return
    const groupId = pendingMenuFocusGroupRef.current
    if (!groupId) return
    pendingMenuFocusGroupRef.current = null
    const groupEl = findByDataset(
      rootRef.current,
      '[data-slot="dock-group"]',
      "groupId",
      groupId
    )
    const firstItem = groupEl?.querySelector<HTMLElement>(
      '[role="menu"] [role="menuitem"]'
    )
    firstItem?.focus()
  }, [menuState])

  // Sync persistent portal host elements when open panels change
  React.useEffect(() => {
    if (!isHydrated) return
    const openSet = new Set(openPanelIds)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHosts((prev) => {
      let changed = false
      const next = new Map<string, HTMLDivElement>()
      for (const id of openPanelIds) {
        const existing = prev.get(id)
        if (existing) {
          next.set(id, existing)
        } else if (Object.prototype.hasOwnProperty.call(panels, id)) {
          next.set(id, createHostElement(id))
          changed = true
        }
      }
      for (const [id, el] of prev) {
        if (!openSet.has(id)) {
          el.remove()
          changed = true
        }
      }
      return changed ? next : prev
    })
  }, [isHydrated, openPanelIds, panels])

  // Re-parent persistent panel host DOM nodes without unmounting React subtrees
  React.useLayoutEffect(() => {
    if (!isHydrated) return

    const activeByGroup = new Map<string, string>()
    const visibleGroups = effectiveMaximizedId
      ? groups.filter((g) => g.id === effectiveMaximizedId)
      : groups
    for (const g of visibleGroups) {
      if (g.activeTab && hosts.has(g.activeTab)) {
        activeByGroup.set(g.id, g.activeTab)
      }
    }

    const activePanels = new Set(activeByGroup.values())
    for (const [groupId, panelId] of activeByGroup) {
      const slot = slotsRef.current.get(groupId)
      const host = hosts.get(panelId)
      if (slot && host && host.parentElement !== slot) {
        slot.appendChild(host)
      }
    }

    const park = parkRef.current
    if (park) {
      for (const panelId of openPanelIds) {
        const host = hosts.get(panelId)
        if (host && !activePanels.has(panelId) && host.parentElement !== park) {
          park.appendChild(host)
        }
      }
    }

    const pendingTab = pendingTabFocusRef.current
    if (pendingTab) {
      const tabEl = findByDataset(
        rootRef.current,
        '[role="tab"]',
        "panelId",
        pendingTab
      )
      if (tabEl) {
        pendingTabFocusRef.current = null
        tabEl.focus()
      }
    }
  })

  const commitLayout = React.useCallback(
    (next: DockNode | null) => {
      setLayout(next)
    },
    [setLayout]
  )

  const activateAndFocusTab = React.useCallback(
    (panelId: string) => {
      pendingTabFocusRef.current = panelId
      commitLayout(activateTab(layout, panelId))
    },
    [layout, commitLayout]
  )

  const handleCloseTab = React.useCallback(
    (panelId: string) => {
      const sourceGroup = findGroupContainingTab(layout, panelId)
      const nextLayout = closeTab(layout, panelId)
      if (nextLayout && sourceGroup) {
        const remaining = listGroups(nextLayout)
        const updatedGroup =
          remaining.find((g) => g.id === sourceGroup.id) ?? remaining[0]
        if (updatedGroup?.activeTab) {
          pendingTabFocusRef.current = updatedGroup.activeTab
        }
      }
      commitLayout(nextLayout)
    },
    [layout, commitLayout]
  )

  const handleToggleMaximize = React.useCallback((groupId: string) => {
    setMaximizedGroupId((prev) => (prev === groupId ? null : groupId))
  }, [])

  const focusGroupTablist = React.useCallback((groupId: string) => {
    setFocusedGroupId(groupId)
    const groupEl = findByDataset(
      rootRef.current,
      '[data-slot="dock-group"]',
      "groupId",
      groupId
    )
    const el = groupEl?.querySelector<HTMLElement>(
      '[role="tab"][aria-selected="true"]'
    )
    el?.focus()
  }, [])

  const handleRootKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e)
    if (e.defaultPrevented || !layout) return

    if (e.key === "F6") {
      e.preventDefault()
      const nextGroupId = cycleGroupId(layout, focusedGroupId, e.shiftKey)
      if (nextGroupId) focusGroupTablist(nextGroupId)
      return
    }

    if (e.ctrlKey && e.key === "Tab") {
      e.preventDefault()
      const activeGroupId = focusedGroupId ?? groups[0]?.id
      const group = groups.find((g) => g.id === activeGroupId)
      if (!group) return
      const nextTab = cycleTabInGroup(group, e.shiftKey)
      if (nextTab) activateAndFocusTab(nextTab)
    }
  }

  const handleResizePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    split: DockSplitNode,
    handleIndex: number
  ) => {
    e.preventDefault()
    dragCleanupRef.current?.()
    const splitEl = e.currentTarget.parentElement
    if (!splitEl) return
    const rect = splitEl.getBoundingClientRect()
    const isRow = split.direction === "row"
    const totalPx = isRow ? rect.width : rect.height
    if (totalPx <= 0) return

    const startPos = isRow ? e.clientX : e.clientY
    const sizes = normalizeSizes(split.sizes, split.children.length)
    const startSizeA = sizes[handleIndex]!

    const onMove = (moveEvent: PointerEvent) => {
      const deltaPx = (isRow ? moveEvent.clientX : moveEvent.clientY) - startPos
      const deltaPct = (deltaPx / totalPx) * 100
      commitLayout(
        resizeSplit(
          layout,
          split.id,
          handleIndex,
          startSizeA + deltaPct,
          minPaneSize
        )
      )
    }

    const cleanup = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", cleanup)
      window.removeEventListener("pointercancel", cleanup)
      if (dragCleanupRef.current === cleanup) {
        dragCleanupRef.current = null
      }
    }

    dragCleanupRef.current = cleanup
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", cleanup)
    window.addEventListener("pointercancel", cleanup)
  }

  const handleResizeKeyDown = (
    e: React.KeyboardEvent<HTMLDivElement>,
    split: DockSplitNode,
    handleIndex: number
  ) => {
    const isRow = split.direction === "row"
    const sizes = normalizeSizes(split.sizes, split.children.length)
    const sizeA = sizes[handleIndex]!
    const sizeB = sizes[handleIndex + 1]!
    const pairTotal = sizeA + sizeB
    const effectiveMin = Math.min(minPaneSize, pairTotal / 2)
    const step = e.shiftKey ? 10 : 2

    if ((isRow && e.key === "ArrowLeft") || (!isRow && e.key === "ArrowUp")) {
      e.preventDefault()
      commitLayout(
        resizeSplit(layout, split.id, handleIndex, sizeA - step, minPaneSize)
      )
    } else if (
      (isRow && e.key === "ArrowRight") ||
      (!isRow && e.key === "ArrowDown")
    ) {
      e.preventDefault()
      commitLayout(
        resizeSplit(layout, split.id, handleIndex, sizeA + step, minPaneSize)
      )
    } else if (e.key === "Home") {
      e.preventDefault()
      commitLayout(
        resizeSplit(layout, split.id, handleIndex, effectiveMin, minPaneSize)
      )
    } else if (e.key === "End") {
      e.preventDefault()
      commitLayout(
        resizeSplit(
          layout,
          split.id,
          handleIndex,
          pairTotal - effectiveMin,
          minPaneSize
        )
      )
    }
  }

  const handleMenuKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('[role="menuitem"]')
    )
    if (items.length === 0) return
    const currentIdx = items.indexOf(document.activeElement as HTMLElement)
    if (e.key === "ArrowDown") {
      e.preventDefault()
      items[(currentIdx + 1) % items.length]!.focus()
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      items[(currentIdx - 1 + items.length) % items.length]!.focus()
    } else if (e.key === "Home") {
      e.preventDefault()
      items[0]!.focus()
    } else if (e.key === "End") {
      e.preventDefault()
      items[items.length - 1]!.focus()
    } else if (e.key === "Tab") {
      setMenuState(null)
    }
  }

  const renderGroup = (group: DockGroupNode, flexBasis?: number) => {
    const activeTabId = group.activeTab ?? group.tabs[0]
    const activeDef = activeTabId ? panels[activeTabId] : undefined
    const activeLabel =
      activeDef && typeof activeDef.title === "string"
        ? activeDef.title
        : (activeTabId ?? "")
    const isActiveClosable = activeDef?.closable !== false
    const isMaximized = effectiveMaximizedId === group.id
    const otherGroups = groups.filter((g) => g.id !== group.id)
    const dropHere = hoverTarget?.groupId === group.id ? hoverTarget.zone : null
    const isMenuOpen =
      activeTabId !== undefined &&
      menuState?.groupId === group.id &&
      menuState.panelId === activeTabId
    const hasPortalHost =
      isHydrated && activeTabId !== undefined && hosts.has(activeTabId)

    return (
      <div
        key={group.id}
        data-slot="dock-group"
        data-group-id={group.id}
        data-maximized={isMaximized ? "true" : undefined}
        style={
          flexBasis !== undefined
            ? { flex: `${flexBasis} 1 0%`, minWidth: 0, minHeight: 0 }
            : { flex: "1 1 0%", minWidth: 0, minHeight: 0 }
        }
        onFocusCapture={() => setFocusedGroupId(group.id)}
        onDragOver={(e) => {
          if (!draggingTabId) return
          e.preventDefault()
          const rect = e.currentTarget.getBoundingClientRect()
          const zone = detectDropZone(rect, e.clientX, e.clientY)
          setHoverTarget((prev) =>
            prev?.groupId === group.id && prev.zone === zone
              ? prev
              : { groupId: group.id, zone }
          )
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setHoverTarget((prev) => (prev?.groupId === group.id ? null : prev))
          }
        }}
        onDrop={(e) => {
          e.preventDefault()
          const droppedId =
            e.dataTransfer.getData("text/x-dock-panel") || draggingTabId
          if (
            !droppedId ||
            !Object.prototype.hasOwnProperty.call(panels, droppedId)
          ) {
            setHoverTarget(null)
            setDraggingTabId(null)
            return
          }
          const rect = e.currentTarget.getBoundingClientRect()
          const zone = detectDropZone(rect, e.clientX, e.clientY)
          if (zone === "center") {
            commitLayout(moveTabToGroup(layout, droppedId, group.id))
          } else {
            commitLayout(splitGroupWithTab(layout, group.id, droppedId, zone))
          }
          setHoverTarget(null)
          setDraggingTabId(null)
        }}
        className="relative flex flex-col overflow-hidden bg-background"
      >
        {/* Group header: strict WAI-ARIA tablist + sibling action controls */}
        <div className="relative flex shrink-0 items-center border-b border-border bg-muted/50">
          <div
            role="tablist"
            aria-label="Panel tabs"
            className="flex min-w-0 items-center overflow-x-auto"
          >
            {group.tabs.map((panelId, tabIdx) => {
              const def = Object.prototype.hasOwnProperty.call(panels, panelId)
                ? panels[panelId]
                : undefined
              if (!def) return null
              const isSelected = panelId === activeTabId
              const tabDomId = `${idPrefix}-tab-${panelId}`
              const panelDomId = `${idPrefix}-panel-${group.id}`

              return (
                <button
                  key={panelId}
                  id={tabDomId}
                  type="button"
                  role="tab"
                  draggable
                  aria-selected={isSelected}
                  aria-controls={panelDomId}
                  tabIndex={isSelected ? 0 : -1}
                  data-slot="dock-tab"
                  data-panel-id={panelId}
                  onDragStart={(e) => {
                    setDraggingTabId(panelId)
                    e.dataTransfer.setData("text/x-dock-panel", panelId)
                    e.dataTransfer.effectAllowed = "move"
                  }}
                  onDragEnd={() => {
                    setDraggingTabId(null)
                    setHoverTarget(null)
                  }}
                  onDragOver={(e) => {
                    if (!draggingTabId || draggingTabId === panelId) return
                    e.preventDefault()
                    e.stopPropagation()
                  }}
                  onDrop={(e) => {
                    e.preventDefault()
                    e.stopPropagation()
                    const droppedId =
                      e.dataTransfer.getData("text/x-dock-panel") ||
                      draggingTabId
                    if (
                      droppedId &&
                      Object.prototype.hasOwnProperty.call(panels, droppedId)
                    ) {
                      commitLayout(
                        moveTabToGroup(layout, droppedId, group.id, tabIdx)
                      )
                    }
                    setHoverTarget(null)
                    setDraggingTabId(null)
                  }}
                  onClick={() => commitLayout(activateTab(layout, panelId))}
                  onDoubleClick={() => handleToggleMaximize(group.id)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowRight") {
                      e.preventDefault()
                      activateAndFocusTab(
                        group.tabs[(tabIdx + 1) % group.tabs.length]!
                      )
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault()
                      activateAndFocusTab(
                        group.tabs[
                          (tabIdx - 1 + group.tabs.length) % group.tabs.length
                        ]!
                      )
                    } else if (e.key === "Home") {
                      e.preventDefault()
                      activateAndFocusTab(group.tabs[0]!)
                    } else if (e.key === "End") {
                      e.preventDefault()
                      activateAndFocusTab(group.tabs[group.tabs.length - 1]!)
                    }
                  }}
                  className={cn(
                    "flex shrink-0 items-center border-r border-border px-3 py-2 text-xs font-medium whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                    isSelected
                      ? "bg-background text-foreground"
                      : "text-muted-foreground hover:bg-muted"
                  )}
                >
                  {def.title}
                </button>
              )
            })}
          </div>

          {/* Active tab action toolbar (outside role="tablist" for valid ARIA) */}
          {activeTabId && activeDef && (
            <div className="relative ml-auto flex shrink-0 items-center gap-0.5 pr-1">
              <button
                type="button"
                aria-label={`Tab actions for ${activeLabel}`}
                aria-expanded={isMenuOpen}
                aria-haspopup="menu"
                data-slot="dock-tab-menu"
                onClick={() => {
                  if (isMenuOpen) {
                    setMenuState(null)
                  } else {
                    pendingMenuFocusGroupRef.current = group.id
                    setMenuState({ groupId: group.id, panelId: activeTabId })
                  }
                }}
                className="flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <MoreVerticalIcon className="size-3.5" />
              </button>

              <button
                type="button"
                aria-label={isMaximized ? "Restore panel" : "Maximize panel"}
                onClick={() => handleToggleMaximize(group.id)}
                className="flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {isMaximized ? (
                  <Minimize2Icon className="size-3.5" />
                ) : (
                  <Maximize2Icon className="size-3.5" />
                )}
              </button>

              {isActiveClosable && (
                <button
                  type="button"
                  aria-label={`Close ${activeLabel}`}
                  onClick={() => handleCloseTab(activeTabId)}
                  className="flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <XIcon className="size-3.5" />
                </button>
              )}

              {isMenuOpen && (
                <div
                  role="menu"
                  data-slot="dock-tab-menu"
                  onKeyDown={handleMenuKeyDown}
                  onBlur={(e) => {
                    const nextFocus = e.relatedTarget as HTMLElement | null
                    if (
                      nextFocus &&
                      (e.currentTarget.contains(nextFocus) ||
                        nextFocus ===
                          e.currentTarget.parentElement?.querySelector(
                            'button[data-slot="dock-tab-menu"]'
                          ))
                    ) {
                      return
                    }
                    setMenuState(null)
                  }}
                  className="absolute top-full right-0 z-50 mt-0.5 min-w-36 rounded-md border border-border bg-popover p-1 text-xs text-popover-foreground shadow-md"
                >
                  {(
                    [
                      { zone: "right", label: "Split right" },
                      { zone: "bottom", label: "Split down" },
                      { zone: "left", label: "Split left" },
                      { zone: "top", label: "Split up" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.zone}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        commitLayout(
                          splitGroupWithTab(
                            layout,
                            group.id,
                            activeTabId,
                            item.zone
                          )
                        )
                        setMenuState(null)
                        restoreMenuTriggerFocus(group.id)
                      }}
                      className="flex w-full items-center rounded-sm px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                    >
                      {item.label}
                    </button>
                  ))}
                  {otherGroups.map((target, idx) => (
                    <button
                      key={target.id}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        commitLayout(
                          moveTabToGroup(layout, activeTabId, target.id)
                        )
                        setMenuState(null)
                        restoreMenuTriggerFocus(group.id)
                      }}
                      className="flex w-full items-center rounded-sm px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                    >
                      {`Move to group ${idx + 1}`}
                    </button>
                  ))}
                  <button
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    onClick={() => {
                      handleToggleMaximize(group.id)
                      setMenuState(null)
                      restoreMenuTriggerFocus(group.id)
                    }}
                    className="flex w-full items-center gap-1.5 rounded-sm px-2 py-1.5 text-left outline-none hover:bg-muted focus-visible:bg-muted"
                  >
                    {isMaximized ? (
                      <>
                        <Minimize2Icon className="size-3" />
                        Restore
                      </>
                    ) : (
                      <>
                        <Maximize2Icon className="size-3" />
                        Maximize
                      </>
                    )}
                  </button>
                  {isActiveClosable && (
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        handleCloseTab(activeTabId)
                        setMenuState(null)
                      }}
                      className="flex w-full items-center rounded-sm px-2 py-1.5 text-left text-destructive outline-none hover:bg-destructive/10 focus-visible:bg-destructive/10"
                    >
                      Close
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Tabpanel slot where the active panel's persistent host attaches */}
        <div
          id={`${idPrefix}-panel-${group.id}`}
          role="tabpanel"
          aria-labelledby={
            activeTabId ? `${idPrefix}-tab-${activeTabId}` : undefined
          }
          data-slot="dock-tabpanel"
          ref={(el) => {
            if (el) slotsRef.current.set(group.id, el)
            else slotsRef.current.delete(group.id)
          }}
          className="relative min-h-0 flex-1 overflow-auto"
        >
          {!hasPortalHost && activeTabId && activeDef
            ? activeDef.render()
            : null}
        </div>

        {/* Drop zone visual indicator */}
        {dropHere && (
          <div
            data-slot="dock-drop-indicator"
            data-zone={dropHere}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute z-30 border-2 border-primary bg-primary/15",
              dropHere === "center" && "inset-1",
              dropHere === "left" && "inset-y-1 left-1 w-1/2",
              dropHere === "right" && "inset-y-1 right-1 w-1/2",
              dropHere === "top" && "inset-x-1 top-1 h-1/2",
              dropHere === "bottom" && "inset-x-1 bottom-1 h-1/2"
            )}
          />
        )}
      </div>
    )
  }

  const renderNode = (node: DockNode, flexBasis?: number): React.ReactNode => {
    if (node.type === "group") {
      return renderGroup(node, flexBasis)
    }

    const isRow = node.direction === "row"
    const sizes = normalizeSizes(node.sizes, node.children.length)

    return (
      <div
        key={node.id}
        data-slot="dock-split"
        data-direction={node.direction}
        style={
          flexBasis !== undefined
            ? { flex: `${flexBasis} 1 0%`, minWidth: 0, minHeight: 0 }
            : { flex: "1 1 0%", minWidth: 0, minHeight: 0 }
        }
        className={cn("flex min-h-0 min-w-0", isRow ? "flex-row" : "flex-col")}
      >
        {node.children.map((child, idx) => {
          const pairTotal =
            idx < node.children.length - 1 ? sizes[idx]! + sizes[idx + 1]! : 100
          const effectiveMin = Math.min(minPaneSize, pairTotal / 2)
          return (
            <React.Fragment key={child.id}>
              {renderNode(child, sizes[idx])}
              {idx < node.children.length - 1 && (
                <div
                  role="separator"
                  aria-orientation={isRow ? "vertical" : "horizontal"}
                  aria-valuemin={Math.round(effectiveMin)}
                  aria-valuemax={Math.round(pairTotal - effectiveMin)}
                  aria-valuenow={Math.round(sizes[idx]!)}
                  aria-label={isRow ? "Resize columns" : "Resize rows"}
                  tabIndex={0}
                  data-slot="dock-resizer"
                  onPointerDown={(e) => handleResizePointerDown(e, node, idx)}
                  onKeyDown={(e) => handleResizeKeyDown(e, node, idx)}
                  className={cn(
                    "shrink-0 bg-border transition-colors outline-none hover:bg-primary/60 focus-visible:bg-primary focus-visible:ring-2 focus-visible:ring-ring",
                    isRow ? "w-1 cursor-col-resize" : "h-1 cursor-row-resize"
                  )}
                />
              )}
            </React.Fragment>
          )
        })}
      </div>
    )
  }

  const maximizedGroup = effectiveMaximizedId
    ? groups.find((g) => g.id === effectiveMaximizedId)
    : null

  return (
    <div
      ref={rootRef}
      data-slot="dock-layout"
      style={{ height, ...style }}
      onKeyDown={handleRootKeyDown}
      className={cn(
        "relative flex w-full overflow-hidden rounded-box border border-border bg-background text-foreground",
        className
      )}
      {...props}
    >
      {!layout ? (
        <div className="flex flex-1 items-center justify-center p-6 text-sm text-muted-foreground">
          {emptyContent}
        </div>
      ) : maximizedGroup ? (
        renderGroup(maximizedGroup)
      ) : (
        renderNode(layout)
      )}

      {/* Hidden parking lot keeping inactive open panel hosts mounted */}
      <div ref={parkRef} hidden />

      {/* Top-level portals keyed by panelId guarantee zero unmount across moves */}
      {isHydrated &&
        openPanelIds.map((panelId) => {
          const def = Object.prototype.hasOwnProperty.call(panels, panelId)
            ? panels[panelId]
            : undefined
          const host = hosts.get(panelId)
          if (!def || !host) return null
          return createPortal(def.render(), host, panelId)
        })}
    </div>
  )
}

export { DockLayout }
