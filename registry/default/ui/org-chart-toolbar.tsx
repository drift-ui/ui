"use client"

import * as React from "react"
import {
  ChevronDownIcon,
  ChevronUpIcon,
  MaximizeIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from "lucide-react"

import type { OrgChartCamera } from "@/registry/default/hooks/use-org-chart-camera"
import { Button } from "@/registry/default/ui/button"
import { Input } from "@/registry/default/ui/input"

function OrgChartSearch({
  query,
  onQueryChange,
  matchCount,
  matchIndex,
  onStep,
}: {
  query: string
  onQueryChange: (query: string) => void
  matchCount: number
  matchIndex: number
  onStep: (step: 1 | -1) => void
}) {
  const hasQuery = query.trim() !== ""
  const summary =
    matchCount === 0
      ? "No matches"
      : matchIndex === -1
        ? `${matchCount} found`
        : `${matchIndex + 1} of ${matchCount}`

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.nativeEvent.isComposing) return
    switch (event.key) {
      case "Enter":
        event.preventDefault()
        onStep(event.shiftKey ? -1 : 1)
        break
      case "Escape":
        if (query === "") return
        event.preventDefault()
        event.stopPropagation()
        onQueryChange("")
    }
  }

  return (
    <div role="search" className="flex min-w-0 flex-1 items-center gap-1">
      <Input
        type="text"
        aria-label="Search the chart"
        placeholder="Search"
        value={query}
        onChange={(event) => onQueryChange(event.target.value)}
        onKeyDown={handleKeyDown}
        className="h-control-sm max-w-56"
      />
      <span
        role="status"
        className="shrink-0 px-1 text-xs text-muted-foreground tabular-nums"
      >
        {hasQuery && summary}
      </span>
      {matchCount > 0 && (
        <>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Previous match"
            className="size-control-sm"
            onClick={() => onStep(-1)}
          >
            <ChevronUpIcon />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Next match"
            className="size-control-sm"
            onClick={() => onStep(1)}
          >
            <ChevronDownIcon />
          </Button>
        </>
      )}
    </div>
  )
}

function OrgChartZoom({ camera }: { camera: OrgChartCamera }) {
  return (
    <div
      role="group"
      aria-label="Zoom"
      className="ml-auto flex shrink-0 items-center"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Zoom out"
        className="size-control-sm"
        onClick={camera.zoomOut}
      >
        <ZoomOutIcon />
      </Button>
      <span className="hidden w-10 text-center text-xs text-muted-foreground tabular-nums sm:block">
        {Math.round(camera.camera.zoom * 100)}%
      </span>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Zoom in"
        className="size-control-sm"
        onClick={camera.zoomIn}
      >
        <ZoomInIcon />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="Fit to screen"
        className="size-control-sm"
        onClick={camera.fit}
      >
        <MaximizeIcon />
      </Button>
    </div>
  )
}

export { OrgChartSearch, OrgChartZoom }
