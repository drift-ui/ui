import type { Point, Rect, Size } from "@/registry/default/lib/org-chart-utils"

export type Camera = Point & { zoom: number }

export const MIN_ZOOM = 0.2
export const MAX_ZOOM = 2
export const MIN_READABLE_ZOOM = 0.6

const VIEWPORT_PADDING_PX = 32
const OVERSCAN_PX = 240
const PIXELS_PER_WHEEL_LINE = 16
const WHEEL_ZOOM_RATE = 0.0015
const PINCH_ZOOM_RATE = 0.01

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}

export function toWorld(camera: Camera, point: Point): Point {
  return {
    x: (point.x - camera.x) / camera.zoom,
    y: (point.y - camera.y) / camera.zoom,
  }
}

export function zoomAt(camera: Camera, point: Point, zoom: number): Camera {
  const nextZoom = clamp(zoom, MIN_ZOOM, MAX_ZOOM)
  const world = toWorld(camera, point)
  return {
    x: point.x - world.x * nextZoom,
    y: point.y - world.y * nextZoom,
    zoom: nextZoom,
  }
}

export function wheelZoomFactor({
  deltaY,
  deltaMode,
  ctrlKey,
}: Pick<WheelEvent, "deltaY" | "deltaMode" | "ctrlKey">) {
  const deltaPx = deltaMode === 0 ? deltaY : deltaY * PIXELS_PER_WHEEL_LINE
  return Math.exp(-deltaPx * (ctrlKey ? PINCH_ZOOM_RATE : WHEEL_ZOOM_RATE))
}

export function fitCamera(
  bounds: Rect,
  root: Rect,
  viewport: Size,
  minZoom = MIN_ZOOM
): Camera {
  const availableWidth = Math.max(1, viewport.width - VIEWPORT_PADDING_PX * 2)
  const availableHeight = Math.max(1, viewport.height - VIEWPORT_PADDING_PX * 2)
  const zoom = clamp(
    Math.min(
      availableWidth / Math.max(1, bounds.width),
      availableHeight / Math.max(1, bounds.height)
    ),
    minZoom,
    1
  )
  const fitsAcross = bounds.width * zoom <= availableWidth
  const fitsDown = bounds.height * zoom <= availableHeight
  const target = fitsAcross ? bounds : root

  return {
    x: viewport.width / 2 - (target.x + target.width / 2) * zoom,
    y: fitsDown
      ? viewport.height / 2 - (bounds.y + bounds.height / 2) * zoom
      : VIEWPORT_PADDING_PX - bounds.y * zoom,
    zoom,
  }
}

function revealAxis(
  offset: number,
  start: number,
  length: number,
  viewportLength: number
) {
  const nearEdge = VIEWPORT_PADDING_PX - start
  const farEdge = viewportLength - VIEWPORT_PADDING_PX - (start + length)
  if (farEdge < nearEdge) return nearEdge
  return clamp(offset, nearEdge, farEdge)
}

export function revealRect(camera: Camera, rect: Rect, viewport: Size): Camera {
  const { zoom } = camera
  return {
    x: revealAxis(camera.x, rect.x * zoom, rect.width * zoom, viewport.width),
    y: revealAxis(camera.y, rect.y * zoom, rect.height * zoom, viewport.height),
    zoom,
  }
}

export function centerOnRect(
  camera: Camera,
  rect: Rect,
  viewport: Size
): Camera {
  const zoom = Math.max(camera.zoom, MIN_READABLE_ZOOM)
  return {
    x: viewport.width / 2 - (rect.x + rect.width / 2) * zoom,
    y: viewport.height / 2 - (rect.y + rect.height / 2) * zoom,
    zoom,
  }
}

export function renderedArea(camera: Camera, viewport: Size): Rect {
  const topLeft = toWorld(camera, { x: -OVERSCAN_PX, y: -OVERSCAN_PX })
  return {
    ...topLeft,
    width: (viewport.width + OVERSCAN_PX * 2) / camera.zoom,
    height: (viewport.height + OVERSCAN_PX * 2) / camera.zoom,
  }
}
