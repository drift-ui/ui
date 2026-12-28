"use client"

import * as React from "react"

import {
  useOrgChart,
  type OrgChartOptions,
} from "@/registry/default/hooks/use-org-chart"
import { useOrgChartGestures } from "@/registry/default/hooks/use-org-chart-gestures"
import { useOrgChartKeyboard } from "@/registry/default/hooks/use-org-chart-keyboard"
import { useOrgChartMove } from "@/registry/default/hooks/use-org-chart-move"
import { renderedArea, toWorld } from "@/registry/default/lib/org-chart-camera"
import {
  dottedLines,
  intersects,
  reportingLines,
  type Size,
} from "@/registry/default/lib/org-chart-utils"
import { cn } from "@/registry/default/lib/utils"
import { OrgChartMoveDialog } from "@/registry/default/ui/org-chart-move-dialog"
import {
  OrgChartGhost,
  OrgChartLines,
  OrgChartPerson,
} from "@/registry/default/ui/org-chart-parts"
import {
  OrgChartSearch,
  OrgChartZoom,
} from "@/registry/default/ui/org-chart-toolbar"

const DEFAULT_NODE_SIZE: Size = { width: 208, height: 72 }

type OrgChartProps<T> = Omit<React.ComponentProps<"div">, "children"> &
  Omit<
    OrgChartOptions<T>,
    "viewportRef" | "nodeSize" | "isCompact" | "defaultExpandedDepth"
  > & {
    renderNode: (node: T) => React.ReactNode
    nodeSize?: Size | ((node: T) => Size)
    compact?: boolean
    defaultExpandedDepth?: number
    getDottedParentId?: (node: T) => string | null | undefined
    onReparent?: (id: string, newParentId: string) => void
  }

function OrgChart<T>({
  nodes,
  getId,
  getParentId,
  getLabel,
  getDottedParentId,
  renderNode,
  nodeSize = DEFAULT_NODE_SIZE,
  compact = false,
  expanded,
  defaultExpanded,
  defaultExpandedDepth = 2,
  onExpandedChange,
  onReparent,
  className,
  "aria-label": ariaLabel = "Org chart",
  "aria-labelledby": ariaLabelledby,
  ...props
}: OrgChartProps<T>) {
  const viewportRef = React.useRef<HTMLDivElement>(null)
  const chart = useOrgChart({
    viewportRef,
    nodes,
    getId,
    getParentId,
    getLabel,
    nodeSize,
    isCompact: compact,
    expanded,
    defaultExpanded,
    defaultExpandedDepth,
    onExpandedChange,
  })
  const { tree, scene, camera, labelOf } = chart
  const { layout } = scene
  const [announcement, setAnnouncement] = React.useState("")
  const isPointerFocus = React.useRef(false)
  const baseId = React.useId()

  const move = useOrgChartMove({
    tree,
    layout,
    camera: camera.camera,
    labelOf,
    announce: setAnnouncement,
    onPropose: chart.focusRendered,
  })
  const { handlers, cancelDrag } = useOrgChartGestures({
    camera,
    canDragPeople: onReparent !== undefined,
    onPersonDrag: move.drag,
    onPersonDrop: move.dropAt,
    onPersonDragCancel: move.cancel,
  })

  const lines = React.useMemo(
    () => reportingLines(scene.tree, layout),
    [scene.tree, layout]
  )
  const dotted = React.useMemo(
    () =>
      getDottedParentId
        ? dottedLines(scene.tree, layout, getDottedParentId)
        : [],
    [scene.tree, layout, getDottedParentId]
  )

  const area = renderedArea(camera.camera, camera.viewport)
  const people = tree.people.filter(({ id }) => {
    const rect = layout.rects.get(id)
    return (
      rect &&
      (id === chart.tabStopId || id === move.heldId || intersects(rect, area))
    )
  })
  const { x, y, zoom } = camera.camera
  const heldPerson =
    move.heldId === null ? undefined : tree.byId.get(move.heldId)
  const heldRect = heldPerson && layout.rects.get(heldPerson.id)

  function dottedParentLabelOf(node: T) {
    const id = getDottedParentId?.(node)
    return id != null && tree.byId.has(id) ? labelOf(id) : null
  }

  const { toggle, handleKeyDown } = useOrgChartKeyboard({
    chart,
    move,
    canMovePeople: onReparent !== undefined,
    cancelDrag,
  })

  function handleFocus(event: React.FocusEvent<HTMLDivElement>) {
    const id = (event.target as HTMLElement).dataset.personId
    if (id === undefined) return
    chart.setActiveId(id)
    if (!isPointerFocus.current) chart.reveal(id)
  }

  function handleClick(event: React.MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement
    if (!target.closest('[data-slot="org-chart-toggle"]')) return
    const item = target.closest<HTMLElement>("[data-person-id]")!
    toggle(item.dataset.personId!)
    item.focus({ preventScroll: true })
  }

  function closeMoveDialog() {
    move.closeProposal()
    requestAnimationFrame(chart.focusTabStop)
  }

  function confirmMove() {
    if (!move.proposal) return
    const { id, parentId } = move.proposal
    closeMoveDialog()
    chart.setActiveId(id)
    chart.setExpanded(parentId, true)
    chart.reveal(id)
    setAnnouncement(`Moved ${labelOf(id)} under ${labelOf(parentId)}`)
    onReparent?.(id, parentId)
  }

  return (
    <div
      data-slot="org-chart"
      className={cn(
        "flex h-120 w-full flex-col overflow-hidden rounded-card border bg-background",
        className
      )}
      {...props}
    >
      <div className="flex items-center gap-2 border-b p-2">
        {getLabel && <OrgChartSearch {...chart.search} />}
        <OrgChartZoom camera={camera} />
      </div>
      <div
        ref={viewportRef}
        data-slot="org-chart-viewport"
        className={cn(
          "relative min-h-0 flex-1 cursor-grab touch-none overflow-clip bg-muted/30 select-none active:cursor-grabbing",
          move.dragPoint && "cursor-grabbing"
        )}
        {...handlers}
        onPointerDownCapture={() => {
          isPointerFocus.current = true
        }}
        onPointerUpCapture={() => {
          isPointerFocus.current = false
        }}
        onPointerCancelCapture={() => {
          isPointerFocus.current = false
        }}
        onDragStart={(event) => event.preventDefault()}
        onKeyDown={handleKeyDown}
        onFocus={handleFocus}
        onClick={handleClick}
      >
        {people.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
            Nothing to show yet
          </p>
        ) : (
          <div
            role="tree"
            aria-label={ariaLabelledby ? undefined : ariaLabel}
            aria-labelledby={ariaLabelledby}
            style={{ transform: `translate(${x}px, ${y}px) scale(${zoom})` }}
            className={cn(
              "absolute top-0 left-0 size-0 origin-top-left",
              camera.isAnimated &&
                "motion-safe:transition-transform motion-safe:duration-200"
            )}
          >
            <OrgChartLines
              lines={lines.filter(({ bounds }) => intersects(bounds, area))}
            />
            <OrgChartLines
              isDotted
              lines={dotted.filter(({ bounds }) => intersects(bounds, area))}
            />
            {scene.leaving
              .filter(({ rect }) => intersects(rect, area))
              .map(({ person, rect }) => (
                <OrgChartGhost
                  key={`leaving:${person.id}`}
                  rect={rect}
                  className="animate-out duration-200 fade-out-0 fill-mode-forwards zoom-out-95 motion-reduce:hidden"
                >
                  {renderNode(person.node)}
                </OrgChartGhost>
              ))}
            {people.map((person) => (
              <OrgChartPerson
                key={person.id}
                person={person}
                rect={layout.rects.get(person.id)!}
                contentId={`${baseId}-${person.index}`}
                label={labelOf(person.id)}
                dottedParentLabel={dottedParentLabelOf(person.node)}
                renderNode={renderNode}
                isExpanded={chart.isExpanded(person.id)}
                isTabStop={person.id === chart.tabStopId}
                isEntering={scene.enteringIds.has(person.id)}
                isHeld={person.id === move.heldId}
                isDropTarget={person.id === move.targetId}
                isMatch={person.id === chart.search.matchedId}
              />
            ))}
            {heldPerson && heldRect && move.dragPoint && (
              <OrgChartGhost
                rect={{
                  ...heldRect,
                  ...toWorld(camera.camera, move.dragPoint),
                }}
                className="opacity-90 shadow-lg"
              >
                {renderNode(heldPerson.node)}
              </OrgChartGhost>
            )}
          </div>
        )}
      </div>
      <span role="status" className="sr-only">
        {announcement}
      </span>
      {move.proposal && (
        <OrgChartMoveDialog
          label={labelOf(move.proposal.id)}
          parentLabel={labelOf(move.proposal.parentId)}
          descendantCount={tree.byId.get(move.proposal.id)!.descendantCount}
          onConfirm={confirmMove}
          onCancel={closeMoveDialog}
        />
      )}
    </div>
  )
}

export { OrgChart, type OrgChartProps }
