"use client"

import * as React from "react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { useDockDrag } from "@/registry/default/hooks/use-dock-drag"
import {
  activateTab,
  closeTab,
  cycleGroupId,
  cycleTabInGroup,
  findGroupContainingTab,
  listGroups,
  moveTabToGroup,
  normalizeDockLayout,
  normalizeSizes,
  resizeSplit,
  splitGroupWithTab,
  type DockGroupNode,
  type DockNode,
} from "@/registry/default/lib/dock-layout-utils"
import { cn } from "@/registry/default/lib/utils"
import {
  DockLayoutGroup,
  type DockGroupActions,
} from "@/registry/default/ui/dock-layout-group"
import {
  DockLayoutPanel,
  getDockPanel,
  getDockPanelLabel,
  type DockPanelDefinition,
} from "@/registry/default/ui/dock-layout-panel"
import { DockLayoutResizer } from "@/registry/default/ui/dock-layout-resizer"

export type { DockPanelDefinition } from "@/registry/default/ui/dock-layout-panel"
export type {
  DockDirection,
  DockDropZone,
  DockGroupNode,
  DockNode,
  DockSplitNode,
} from "@/registry/default/lib/dock-layout-utils"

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

function findTab(root: HTMLElement, panelId: string) {
  return Array.from(
    root.querySelectorAll<HTMLElement>('[data-slot="dock-tab"]')
  ).find((tab) => tab.dataset.panelId === panelId)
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
  ref,
  onKeyDown,
  onDragOver,
  onDragLeave,
  onDrop,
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
  const [maximizedGroupId, setMaximizedGroupId] = React.useState<string | null>(
    null
  )
  const rootRef = React.useRef<HTMLDivElement>(null)
  const parkRef = React.useRef<HTMLDivElement>(null)
  const slotsRef = React.useRef(new Map<string, HTMLElement>())
  const pendingFocusRef = React.useRef<
    ((root: HTMLElement) => HTMLElement | null | undefined) | null
  >(null)
  const idPrefix = React.useId()
  const drag = useDockDrag({ layout, onDrop: commitMove })

  const groups = listGroups(layout).map(withKnownPanels)
  const maximizedId = groups.some((group) => group.id === maximizedGroupId)
    ? maximizedGroupId
    : null

  React.useImperativeHandle(ref, () => rootRef.current!)

  React.useLayoutEffect(() => {
    const findTarget = pendingFocusRef.current
    pendingFocusRef.current = null
    if (rootRef.current) findTarget?.(rootRef.current)?.focus()
  }, [layout])

  function withKnownPanels(group: DockGroupNode): DockGroupNode {
    const tabs = group.tabs.filter((tab) => getDockPanel(panels, tab))
    const isActiveKnown = tabs.includes(group.activeTab ?? "")
    return {
      ...group,
      tabs,
      activeTab: isActiveKnown ? group.activeTab : tabs[0],
    }
  }

  function focusTabAfterCommit(panelId: string) {
    pendingFocusRef.current = (root) => findTab(root, panelId)
  }

  function commitMove(next: DockNode | null, panelId: string) {
    setMaximizedGroupId(null)
    focusTabAfterCommit(panelId)
    setLayout(next)
  }

  function activate(panelId: string) {
    focusTabAfterCommit(panelId)
    setLayout(activateTab(layout, panelId))
  }

  function close(panelId: string) {
    const sourceId = findGroupContainingTab(layout, panelId)?.id
    const next = closeTab(layout, panelId)
    const remaining = listGroups(next).map(withKnownPanels)
    const focusGroup =
      remaining.find((group) => group.id === sourceId) ?? remaining[0]

    if (focusGroup?.activeTab) focusTabAfterCommit(focusGroup.activeTab)
    if (!focusGroup) {
      pendingFocusRef.current = (root) =>
        root.querySelector<HTMLElement>('[data-slot="dock-empty"]')
    }
    setLayout(next)
  }

  const actions: DockGroupActions = {
    activate,
    close,
    move: (panelId, groupId) =>
      commitMove(moveTabToGroup(layout, panelId, groupId), panelId),
    split: (panelId, groupId, zone) =>
      commitMove(splitGroupWithTab(layout, groupId, panelId, zone), panelId),
    toggleMaximize: (groupId) =>
      setMaximizedGroupId(maximizedId === groupId ? null : groupId),
    startDrag: drag.start,
    endDrag: drag.end,
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    onKeyDown?.(event)
    if (event.defaultPrevented) return

    const focusedGroupId =
      document.activeElement?.closest<HTMLElement>('[data-slot="dock-group"]')
        ?.dataset.groupId ?? null

    if (event.key === "F6") {
      event.preventDefault()
      if (maximizedId) return
      const nextId = cycleGroupId(layout, focusedGroupId, event.shiftKey)
      const activeTab = groups.find((group) => group.id === nextId)?.activeTab
      if (activeTab) findTab(event.currentTarget, activeTab)?.focus()
      return
    }

    if (event.ctrlKey && event.key === "Tab") {
      const group =
        groups.find((candidate) => candidate.id === focusedGroupId) ?? groups[0]
      const nextTab = group && cycleTabInGroup(group, event.shiftKey)
      if (!nextTab) return
      event.preventDefault()
      activate(nextTab)
    }
  }

  function renderNode(node: DockNode, grow: number): React.ReactNode {
    if (node.type === "group") {
      const group = groups.find((candidate) => candidate.id === node.id)!
      const activePanel = getDockPanel(panels, group.activeTab ?? "")
      return (
        <DockLayoutGroup
          group={group}
          moveTargets={groups
            .filter(({ id }) => id !== group.id)
            .map(({ id, activeTab }) => ({
              groupId: id,
              label: getDockPanelLabel(panels, activeTab ?? id),
            }))}
          panels={panels}
          idPrefix={idPrefix}
          grow={grow}
          isMaximized={maximizedId === group.id}
          isHidden={maximizedId !== null && maximizedId !== group.id}
          draggedPanelId={drag.draggedPanelId}
          dropTarget={
            drag.dropTarget?.groupId === group.id ? drag.dropTarget : null
          }
          slotsRef={slotsRef}
          actions={actions}
        >
          {!isHydrated && activePanel?.render()}
        </DockLayoutGroup>
      )
    }

    const sizes = normalizeSizes(node.sizes, node.children.length)
    return (
      <div
        data-slot="dock-split"
        data-direction={node.direction}
        style={{ flex: `${grow} 1 0%` }}
        className={cn(
          "flex min-h-0 min-w-0",
          node.direction === "column" && "flex-col"
        )}
      >
        {node.children.map((child, index) => (
          <React.Fragment key={child.id}>
            {index > 0 && (
              <DockLayoutResizer
                split={node}
                index={index - 1}
                minPaneSize={minPaneSize}
                isHidden={maximizedId !== null}
                onResize={(size) =>
                  setLayout(
                    resizeSplit(layout, node.id, index - 1, size, minPaneSize)
                  )
                }
              />
            )}
            {renderNode(child, sizes[index]!)}
          </React.Fragment>
        ))}
      </div>
    )
  }

  return (
    <div
      {...props}
      ref={rootRef}
      data-slot="dock-layout"
      style={{ height, ...style }}
      onKeyDown={handleKeyDown}
      onDragOver={(event) => {
        onDragOver?.(event)
        drag.handleDragOver(event)
      }}
      onDragLeave={(event) => {
        onDragLeave?.(event)
        drag.handleDragLeave(event)
      }}
      onDrop={(event) => {
        onDrop?.(event)
        drag.handleDrop(event)
      }}
      className={cn(
        "relative flex w-full overflow-hidden rounded-card border bg-muted p-1.5 text-foreground dark:bg-muted/50",
        className
      )}
    >
      {layout ? (
        renderNode(layout, 1)
      ) : (
        <div
          tabIndex={-1}
          data-slot="dock-empty"
          className="flex flex-1 flex-col items-center justify-center gap-3 rounded-box border border-dashed p-6 text-center text-sm text-muted-foreground outline-none"
        >
          {emptyContent}
        </div>
      )}
      <div ref={parkRef} hidden />
      {isHydrated &&
        groups.flatMap((group) =>
          group.tabs.map((panelId) => (
            <DockLayoutPanel
              key={panelId}
              panelId={panelId}
              groupId={panelId === group.activeTab ? group.id : null}
              layout={layout}
              slotsRef={slotsRef}
              parkRef={parkRef}
            >
              {getDockPanel(panels, panelId)!.render()}
            </DockLayoutPanel>
          ))
        )}
    </div>
  )
}

export { DockLayout }
