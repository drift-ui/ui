"use client"

import * as React from "react"

import {
  centerOnRect,
  fitCamera,
  MIN_READABLE_ZOOM,
  revealRect,
  wheelZoomFactor,
  zoomAt,
  type Camera,
} from "@/registry/default/lib/org-chart-camera"
import type { Point, Rect, Size } from "@/registry/default/lib/org-chart-utils"

const UNMEASURED_VIEWPORT: Size = { width: 960, height: 480 }
const BUTTON_ZOOM_FACTOR = 1.25

type CameraMove = { camera: Camera; isAnimated: boolean }

export function useOrgChartCamera(
  viewportRef: React.RefObject<HTMLDivElement | null>,
  bounds: Rect,
  root: Rect
) {
  const [viewport, setViewport] = React.useState(UNMEASURED_VIEWPORT)
  const [move, setMove] = React.useState<CameraMove | null>(null)

  const camera =
    move?.camera ?? fitCamera(bounds, root, viewport, MIN_READABLE_ZOOM)

  function moveCamera(next: (current: Camera) => Camera, isAnimated = false) {
    setMove((current) => ({
      camera: next(current?.camera ?? camera),
      isAnimated,
    }))
  }

  React.useLayoutEffect(() => {
    const element = viewportRef.current
    if (!element) return
    function measure() {
      const { clientWidth: width, clientHeight: height } = element!
      if (width === 0 || height === 0) return
      setViewport((current) =>
        current.width === width && current.height === height
          ? current
          : { width, height }
      )
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [viewportRef])

  React.useEffect(() => {
    const element = viewportRef.current
    if (!element) return
    function handleWheel(event: WheelEvent) {
      const factor = wheelZoomFactor(event)
      const zoomed = zoomAt(camera, { x: 0, y: 0 }, camera.zoom * factor)
      if (zoomed.zoom === camera.zoom && !event.ctrlKey) return
      event.preventDefault()
      const point = pointInViewport(event)
      moveCamera((current) => zoomAt(current, point, current.zoom * factor))
    }
    element.addEventListener("wheel", handleWheel, { passive: false })
    return () => element.removeEventListener("wheel", handleWheel)
  })

  function pointInViewport(event: { clientX: number; clientY: number }): Point {
    const rect = viewportRef.current!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  const center = { x: viewport.width / 2, y: viewport.height / 2 }

  return {
    viewport,
    camera,
    isAnimated: move?.isAnimated ?? false,
    pointInViewport,
    hold: () => moveCamera((current) => current),
    panBy: (delta: Point) =>
      moveCamera((current) => ({
        ...current,
        x: current.x + delta.x,
        y: current.y + delta.y,
      })),
    zoomBy: (factor: number, point: Point) =>
      moveCamera((current) => zoomAt(current, point, current.zoom * factor)),
    zoomIn: () =>
      moveCamera(
        (current) => zoomAt(current, center, current.zoom * BUTTON_ZOOM_FACTOR),
        true
      ),
    zoomOut: () =>
      moveCamera(
        (current) => zoomAt(current, center, current.zoom / BUTTON_ZOOM_FACTOR),
        true
      ),
    fit: () => moveCamera(() => fitCamera(bounds, root, viewport), true),
    reveal: (rect: Rect) =>
      moveCamera((current) => revealRect(current, rect, viewport), true),
    centerOn: (rect: Rect) =>
      moveCamera((current) => centerOnRect(current, rect, viewport), true),
  }
}

export type OrgChartCamera = ReturnType<typeof useOrgChartCamera>
