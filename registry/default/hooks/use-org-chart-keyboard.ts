"use client"

import * as React from "react"

import type { useOrgChart } from "@/registry/default/hooks/use-org-chart"
import type { useOrgChartMove } from "@/registry/default/hooks/use-org-chart-move"
import { neighborId } from "@/registry/default/lib/org-chart-utils"

export function useOrgChartKeyboard<T>({
  chart,
  move,
  canMovePeople,
  cancelDrag,
}: {
  chart: ReturnType<typeof useOrgChart<T>>
  move: ReturnType<typeof useOrgChartMove<T>>
  canMovePeople: boolean
  cancelDrag: () => void
}) {
  const { tree, scene, camera } = chart

  function toggle(id: string) {
    if (tree.byId.get(id)!.childIds.length === 0) return
    chart.setActiveId(id)
    chart.setExpanded(id, !chart.isExpanded(id))
  }

  function goTo(id: string | null) {
    if (id === null) return
    chart.focusPerson(id)
    move.hover(id)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
    const id = (event.target as HTMLElement).dataset.personId
    if (id === undefined || event.metaKey || event.ctrlKey || event.altKey) {
      return
    }

    switch (event.key) {
      case "ArrowDown":
        if (chart.isExpanded(id)) {
          goTo(neighborId(tree, scene.layout, id, event.key))
        } else toggle(id)
        break
      case "ArrowUp":
      case "ArrowLeft":
      case "ArrowRight":
      case "Home":
      case "End":
        goTo(neighborId(tree, scene.layout, id, event.key))
        break
      case "Enter":
        if (move.heldId === null) toggle(id)
        else move.dropHeldOn(id)
        break
      case " ":
        if (move.heldId !== null) move.dropHeldOn(id)
        else if (canMovePeople) move.pickUp(id)
        else toggle(id)
        break
      case "Escape":
        if (move.heldId === null) return
        cancelDrag()
        move.cancel()
        break
      case "+":
      case "=":
        camera.zoomIn()
        break
      case "-":
        camera.zoomOut()
        break
      case "0":
        camera.fit()
        break
      default:
        return
    }
    event.preventDefault()
  }

  return { toggle, handleKeyDown }
}
