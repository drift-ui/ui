"use client"

import * as React from "react"

import { toWorld, type Camera } from "@/registry/default/lib/org-chart-camera"
import {
  canReparent,
  personAt,
  type OrgLayout,
  type OrgTree,
  type Point,
} from "@/registry/default/lib/org-chart-utils"

export type OrgChartMove = { id: string; parentId: string }

type HeldPerson = { id: string; point: Point | null; targetId: string | null }

export function useOrgChartMove<T>({
  tree,
  layout,
  camera,
  labelOf,
  announce,
  onPropose,
}: {
  tree: OrgTree<T>
  layout: OrgLayout
  camera: Camera
  labelOf: (id: string) => string
  announce: (message: string) => void
  onPropose: (id: string) => void
}) {
  const [held, setHeld] = React.useState<HeldPerson | null>(null)
  const [proposal, setProposal] = React.useState<OrgChartMove | null>(null)

  const heldId = held && tree.byId.has(held.id) ? held.id : null

  function refusalReason(id: string, parentId: string) {
    if (id === parentId) return `Pick a new manager for ${labelOf(id)}`
    if (tree.byId.get(id)?.parentId === parentId) {
      return `${labelOf(id)} already reports to ${labelOf(parentId)}`
    }
    return `${labelOf(id)} can't move under ${labelOf(parentId)}, who is below them`
  }

  function pickUp(id: string) {
    setHeld({ id, point: null, targetId: null })
    announce(
      `Picked up ${labelOf(id)}. Use the arrow keys to find a new manager, Space to drop, Escape to cancel.`
    )
  }

  function hover(parentId: string) {
    if (heldId === null) return
    const isAllowed = canReparent(tree, heldId, parentId)
    setHeld({
      id: heldId,
      point: null,
      targetId: isAllowed ? parentId : null,
    })
    announce(
      isAllowed
        ? `Press Space to move ${labelOf(heldId)} under ${labelOf(parentId)}`
        : refusalReason(heldId, parentId)
    )
  }

  function dropOn(id: string, parentId: string | null) {
    if (parentId !== null && canReparent(tree, id, parentId)) {
      setHeld(null)
      setProposal({ id, parentId })
      onPropose(id)
      return true
    }
    if (parentId !== null) announce(refusalReason(id, parentId))
    return false
  }

  function cancel() {
    if (heldId === null) return
    setHeld(null)
    announce(`Move cancelled. ${labelOf(heldId)} stays where they are.`)
  }

  function targetAt(id: string, point: Point) {
    const targetId = personAt(layout, toWorld(camera, point))
    return targetId === id ? null : targetId
  }

  return {
    heldId,
    dragPoint: heldId === null ? null : (held?.point ?? null),
    targetId: heldId === null ? null : (held?.targetId ?? null),
    proposal:
      proposal && canReparent(tree, proposal.id, proposal.parentId)
        ? proposal
        : null,
    pickUp,
    hover,
    cancel,
    dropHeldOn: (parentId: string) => {
      if (heldId !== null) dropOn(heldId, parentId)
    },
    drag: (id: string, point: Point) => {
      const targetId = targetAt(id, point)
      const isAllowed = targetId !== null && canReparent(tree, id, targetId)
      setHeld({ id, point, targetId: isAllowed ? targetId : null })
    },
    dropAt: (id: string, point: Point) => {
      if (!dropOn(id, targetAt(id, point))) setHeld(null)
    },
    closeProposal: () => setProposal(null),
  }
}
