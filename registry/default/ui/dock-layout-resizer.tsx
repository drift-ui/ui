"use client"

import * as React from "react"

import {
  normalizeSizes,
  type DockSplitNode,
} from "@/registry/default/lib/dock-layout-utils"
import { cn } from "@/registry/default/lib/utils"

export function DockLayoutResizer({
  split,
  index,
  minPaneSize,
  isHidden,
  onResize,
}: {
  split: DockSplitNode
  index: number
  minPaneSize: number
  isHidden: boolean
  onResize: (size: number) => void
}) {
  const stopDragRef = React.useRef<(() => void) | null>(null)
  const isRow = split.direction === "row"
  const sizes = normalizeSizes(split.sizes, split.children.length)
  const size = sizes[index]!
  const pairTotal = size + sizes[index + 1]!
  const min = Math.min(minPaneSize, pairTotal / 2)
  const max = pairTotal - min

  React.useEffect(() => () => stopDragRef.current?.(), [])

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    event.preventDefault()
    stopDragRef.current?.()

    const rect = event.currentTarget.parentElement?.getBoundingClientRect()
    const length = (isRow ? rect?.width : rect?.height) ?? 0
    if (length <= 0) return

    const start = isRow ? event.clientX : event.clientY
    event.currentTarget.setPointerCapture?.(event.pointerId)

    function handleMove(move: PointerEvent) {
      const offset = (isRow ? move.clientX : move.clientY) - start
      onResize(size + (offset / length) * 100)
    }

    function stop() {
      window.removeEventListener("pointermove", handleMove)
      window.removeEventListener("pointerup", stop)
      window.removeEventListener("pointercancel", stop)
      stopDragRef.current = null
    }

    stopDragRef.current = stop
    window.addEventListener("pointermove", handleMove)
    window.addEventListener("pointerup", stop)
    window.addEventListener("pointercancel", stop)
  }

  function handleKeyDown(event: React.KeyboardEvent) {
    const step = event.shiftKey ? 10 : 2
    const resizeTo: Record<string, number> = {
      [isRow ? "ArrowLeft" : "ArrowUp"]: size - step,
      [isRow ? "ArrowRight" : "ArrowDown"]: size + step,
      Home: min,
      End: max,
    }
    const next = resizeTo[event.key]
    if (next === undefined) return
    event.preventDefault()
    onResize(next)
  }

  return (
    <div
      role="separator"
      tabIndex={0}
      aria-label={isRow ? "Resize columns" : "Resize rows"}
      aria-orientation={isRow ? "vertical" : "horizontal"}
      aria-valuemin={Math.round(min)}
      aria-valuemax={Math.round(max)}
      aria-valuenow={Math.round(size)}
      data-slot="dock-resizer"
      onPointerDown={handlePointerDown}
      onKeyDown={handleKeyDown}
      className={cn(
        "group/resizer relative z-10 flex shrink-0 touch-none items-center justify-center outline-none select-none before:absolute",
        isRow
          ? "w-1.5 cursor-col-resize before:-inset-x-0.5 before:inset-y-0"
          : "h-1.5 cursor-row-resize before:inset-x-0 before:-inset-y-0.5",
        isHidden && "invisible"
      )}
    >
      <span
        className={cn(
          "pointer-events-none rounded-full bg-foreground/15 transition-[height,width,background-color] duration-150 group-hover/resizer:bg-foreground/40 group-focus-visible/resizer:bg-ring group-active/resizer:bg-foreground/60 motion-reduce:transition-none",
          isRow
            ? "h-6 w-0.5 group-hover/resizer:h-10 group-focus-visible/resizer:h-full group-focus-visible/resizer:w-1"
            : "h-0.5 w-6 group-hover/resizer:w-10 group-focus-visible/resizer:h-1 group-focus-visible/resizer:w-full"
        )}
      />
    </div>
  )
}
