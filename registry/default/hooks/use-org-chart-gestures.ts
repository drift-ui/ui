"use client"

import * as React from "react"

import type { OrgChartCamera } from "@/registry/default/hooks/use-org-chart-camera"
import type { Point } from "@/registry/default/lib/org-chart-utils"

const DRAG_THRESHOLD_PX = 4
const INTERACTIVE_SELECTOR = "a,button,input,select,textarea,[contenteditable]"

type Gesture = {
  personId: string | null
  start: Point
  isDragging: boolean
}

function midpoint(a: Point, b: Point): Point {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}

export function useOrgChartGestures({
  camera,
  canDragPeople,
  onPersonDrag,
  onPersonDrop,
  onPersonDragCancel,
}: {
  camera: OrgChartCamera
  canDragPeople: boolean
  onPersonDrag: (id: string, point: Point) => void
  onPersonDrop: (id: string, point: Point) => void
  onPersonDragCancel: () => void
}) {
  const pointers = React.useRef(new Map<number, Point>())
  const gesture = React.useRef<Gesture | null>(null)

  function onPointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    const target = event.target as Element
    if (target.closest(INTERACTIVE_SELECTOR)) return

    const point = camera.pointInViewport(event)
    pointers.current.set(event.pointerId, point)
    if (pointers.current.size > 1) {
      if (gesture.current?.personId) onPersonDragCancel()
      gesture.current = null
      event.currentTarget.setPointerCapture(event.pointerId)
      return
    }

    const personId =
      target.closest<HTMLElement>("[data-person-id]")?.dataset.personId ?? null
    gesture.current = {
      personId: canDragPeople ? personId : null,
      start: point,
      isDragging: false,
    }
  }

  function onPointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const previous = pointers.current.get(event.pointerId)
    if (!previous) return
    const point = camera.pointInViewport(event)

    if (pointers.current.size > 1) {
      pinch(event.pointerId, previous, point)
      pointers.current.set(event.pointerId, point)
      return
    }

    const current = gesture.current
    if (!current) {
      pointers.current.set(event.pointerId, point)
      camera.panBy({ x: point.x - previous.x, y: point.y - previous.y })
      return
    }
    if (!current.isDragging) {
      const distance = Math.hypot(
        point.x - current.start.x,
        point.y - current.start.y
      )
      if (distance < DRAG_THRESHOLD_PX) return
      current.isDragging = true
      event.currentTarget.setPointerCapture(event.pointerId)
    }

    pointers.current.set(event.pointerId, point)
    if (current.personId !== null) {
      onPersonDrag(current.personId, point)
      return
    }
    camera.panBy({ x: point.x - previous.x, y: point.y - previous.y })
  }

  function pinch(pointerId: number, previous: Point, point: Point) {
    const other = [...pointers.current].find(([id]) => id !== pointerId)![1]
    const before = midpoint(previous, other)
    const after = midpoint(point, other)
    const distance = Math.hypot(previous.x - other.x, previous.y - other.y)
    const nextDistance = Math.hypot(point.x - other.x, point.y - other.y)
    camera.panBy({ x: after.x - before.x, y: after.y - before.y })
    if (distance > 0 && nextDistance > 0) {
      camera.zoomBy(nextDistance / distance, after)
    }
  }

  function onPointerUp(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return
    const current = gesture.current
    gesture.current = null
    if (!current?.isDragging || current.personId === null) return
    onPersonDrop(current.personId, camera.pointInViewport(event))
  }

  function onPointerCancel(event: React.PointerEvent<HTMLDivElement>) {
    if (!pointers.current.delete(event.pointerId)) return
    if (gesture.current?.personId) onPersonDragCancel()
    gesture.current = null
  }

  function cancelDrag() {
    gesture.current = null
    pointers.current.clear()
  }

  return {
    cancelDrag,
    handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel },
  }
}
