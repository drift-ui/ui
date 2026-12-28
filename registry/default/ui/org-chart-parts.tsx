"use client"

import * as React from "react"
import { ChevronDownIcon, ChevronUpIcon } from "lucide-react"

import type {
  Connector,
  OrgPerson,
  Rect,
} from "@/registry/default/lib/org-chart-utils"
import { cn } from "@/registry/default/lib/utils"

function placeAt({ x, y, width, height }: Rect): React.CSSProperties {
  return { width, height, transform: `translate(${x}px, ${y}px)` }
}

type OrgChartPersonProps<T> = {
  person: OrgPerson<T>
  rect: Rect
  contentId: string
  label: string
  dottedParentLabel: string | null
  renderNode: (node: T) => React.ReactNode
  isExpanded: boolean
  isTabStop: boolean
  isEntering: boolean
  isHeld: boolean
  isDropTarget: boolean
  isMatch: boolean
}

function OrgChartPersonItem<T>({
  person,
  rect,
  contentId,
  label,
  dottedParentLabel,
  renderNode,
  isExpanded,
  isTabStop,
  isEntering,
  isHeld,
  isDropTarget,
  isMatch,
}: OrgChartPersonProps<T>) {
  const { descendantCount } = person
  const isManager = descendantCount > 0
  const details = [
    isManager && `${descendantCount} below`,
    dottedParentLabel && `Also reports to ${dottedParentLabel}`,
  ].filter(Boolean)
  const detailsId = `${contentId}-details`

  return (
    <div
      role="treeitem"
      data-slot="org-chart-person"
      data-person-id={person.id}
      data-held={isHeld || undefined}
      data-drop-target={isDropTarget || undefined}
      data-match={isMatch || undefined}
      aria-labelledby={contentId}
      aria-describedby={details.length > 0 ? detailsId : undefined}
      aria-level={person.level}
      aria-posinset={person.position}
      aria-setsize={person.siblingCount}
      aria-expanded={isManager ? isExpanded : undefined}
      aria-selected={isTabStop}
      tabIndex={isTabStop ? 0 : -1}
      style={placeAt(rect)}
      className="group absolute top-0 left-0 outline-none motion-safe:transition-transform motion-safe:duration-200"
    >
      <div
        className={cn(
          "relative size-full",
          isEntering &&
            "motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:zoom-in-95"
        )}
      >
        <div
          id={contentId}
          className={cn(
            "size-full rounded-box transition-[box-shadow,opacity]",
            "group-data-match:ring-2 group-data-match:ring-primary",
            "group-data-drop-target:ring-2 group-data-drop-target:ring-primary",
            "group-focus-visible:ring-[3px] group-focus-visible:ring-ring",
            "group-data-held:opacity-50"
          )}
        >
          {renderNode(person.node)}
        </div>
        {details.length > 0 && (
          <span id={detailsId} className="sr-only">
            {details.join(". ")}
          </span>
        )}
        {isManager && (
          <button
            type="button"
            tabIndex={-1}
            data-slot="org-chart-toggle"
            aria-label={
              isExpanded
                ? `Hide ${descendantCount} below ${label}`
                : `Show ${descendantCount} below ${label}`
            }
            className="absolute top-full left-1/2 mt-0.5 flex h-6 min-w-6 -translate-x-1/2 items-center justify-center gap-0.5 rounded-full border bg-background px-1.5 text-xs font-medium text-muted-foreground tabular-nums transition-colors after:absolute after:-inset-x-2 after:top-0 after:-bottom-1.5 hover:text-foreground"
          >
            {isExpanded ? (
              <ChevronUpIcon aria-hidden className="size-3.5" />
            ) : (
              <>
                {descendantCount}
                <ChevronDownIcon aria-hidden className="size-3.5" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  )
}

const OrgChartPerson = React.memo(
  OrgChartPersonItem
) as typeof OrgChartPersonItem

function OrgChartGhost({
  rect,
  className,
  children,
}: {
  rect: Rect
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      aria-hidden
      inert
      style={placeAt(rect)}
      className="pointer-events-none absolute top-0 left-0"
    >
      <div className={cn("size-full rounded-box", className)}>{children}</div>
    </div>
  )
}

function OrgChartLines({
  lines,
  isDotted = false,
}: {
  lines: Connector[]
  isDotted?: boolean
}) {
  return (
    <svg
      aria-hidden
      data-slot={isDotted ? "org-chart-dotted-lines" : "org-chart-lines"}
      width={1}
      height={1}
      className="pointer-events-none absolute top-0 left-0 overflow-visible"
    >
      {lines.map(({ key, path }) => (
        <path
          key={key}
          d={path}
          fill="none"
          strokeWidth={1.5}
          strokeDasharray={isDotted ? "5 5" : undefined}
          className={cn(
            "motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0",
            isDotted ? "stroke-muted-foreground" : "stroke-input"
          )}
        />
      ))}
    </svg>
  )
}

export { OrgChartGhost, OrgChartLines, OrgChartPerson }
