"use client"

import * as React from "react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { useOrgChartCamera } from "@/registry/default/hooks/use-org-chart-camera"
import {
  ancestorIds,
  boundsOf,
  buildOrgTree,
  createScene,
  findPeople,
  idsAboveDepth,
  layoutOrgTree,
  settleScene,
  type Size,
} from "@/registry/default/lib/org-chart-utils"

const SETTLE_MS = 250

type RevealRequest = { id: string; isCentered: boolean }

export type OrgChartOptions<T> = {
  viewportRef: React.RefObject<HTMLDivElement | null>
  nodes: T[]
  getId: (node: T) => string
  getParentId: (node: T) => string | null | undefined
  getLabel?: (node: T) => string
  nodeSize: Size | ((node: T) => Size)
  isCompact: boolean
  expanded?: string[]
  defaultExpanded?: string[]
  defaultExpandedDepth: number
  onExpandedChange?: (expanded: string[]) => void
}

export function useOrgChart<T>({
  viewportRef,
  nodes,
  getId,
  getParentId,
  getLabel = getId,
  nodeSize,
  isCompact,
  expanded,
  defaultExpanded,
  defaultExpandedDepth,
  onExpandedChange,
}: OrgChartOptions<T>) {
  const tree = React.useMemo(
    () => buildOrgTree(nodes, getId, getParentId),
    [nodes, getId, getParentId]
  )
  const [initialExpanded] = React.useState(
    () => defaultExpanded ?? idsAboveDepth(tree, defaultExpandedDepth)
  )
  const { value: expandedIds, setValue: setExpandedIds } = useControllableState(
    {
      value: expanded,
      defaultValue: initialExpanded,
      onChange: onExpandedChange,
    }
  )
  const expandedSet = React.useMemo(() => new Set(expandedIds), [expandedIds])
  const source = React.useMemo(
    () =>
      layoutOrgTree(
        tree,
        expandedSet,
        typeof nodeSize === "function" ? nodeSize : () => nodeSize,
        isCompact
      ),
    [tree, expandedSet, nodeSize, isCompact]
  )

  const [activeId, setActiveId] = React.useState<string | null>(null)
  const [storedScene, setScene] = React.useState(() =>
    createScene(tree, source)
  )
  const [revealRequest, setRevealRequest] =
    React.useState<RevealRequest | null>(null)
  const [query, setQuery] = React.useState("")
  const shouldFocusActive = React.useRef(false)

  let scene = storedScene
  if (scene.source !== source) {
    scene = settleScene(storedScene, tree, source, activeId)
    setScene(scene)
  }
  const { rects } = scene.layout

  const bounds = React.useMemo(() => boundsOf(rects.values()), [rects])
  const firstRect = rects.values().next().value ?? bounds
  const camera = useOrgChartCamera(viewportRef, bounds, firstRect)

  if (revealRequest) {
    const rect = rects.get(revealRequest.id)
    setRevealRequest(null)
    if (rect && revealRequest.isCentered) camera.centerOn(rect)
    else if (rect) camera.reveal(rect)
  }

  const isSettling = scene.enteringIds.size > 0 || scene.leaving.length > 0
  React.useEffect(() => {
    if (!isSettling) return
    const timer = setTimeout(
      () =>
        setScene((current) => ({
          ...current,
          enteringIds: new Set(),
          leaving: [],
        })),
      SETTLE_MS
    )
    return () => clearTimeout(timer)
  }, [isSettling, source])

  const tabStopId =
    activeId === null || !tree.byId.has(activeId)
      ? (tree.rootIds[0] ?? null)
      : ([...ancestorIds(tree, activeId), activeId].findLast((id) =>
          rects.has(id)
        ) ?? null)

  function focusTabStop() {
    viewportRef.current
      ?.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')
      ?.focus({ preventScroll: true })
  }

  function focusRendered(id: string) {
    const items =
      viewportRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"]')
    const item = [...(items ?? [])].find(
      ({ dataset }) => dataset.personId === id
    )
    item?.focus({ preventScroll: true })
  }

  React.useLayoutEffect(() => {
    if (!shouldFocusActive.current) return
    shouldFocusActive.current = false
    focusTabStop()
  })

  const matchIds = React.useMemo(
    () => findPeople(tree, getLabel, query),
    [tree, getLabel, query]
  )
  const matchIndex = activeId === null ? -1 : matchIds.indexOf(activeId)

  function setExpanded(id: string, isOpen: boolean) {
    if (expandedSet.has(id) === isOpen) return
    camera.hold()
    setExpandedIds(
      isOpen
        ? [...expandedIds, id]
        : expandedIds.filter((expandedId) => expandedId !== id)
    )
  }

  function show(id: string) {
    const collapsedIds = ancestorIds(tree, id).filter(
      (ancestorId) => !expandedSet.has(ancestorId)
    )
    if (collapsedIds.length > 0) {
      setExpandedIds([...expandedIds, ...collapsedIds])
    }
    setActiveId(id)
    setRevealRequest({ id, isCentered: true })
  }

  return {
    tree,
    scene,
    camera,
    tabStopId,
    labelOf: (id: string) => {
      const person = tree.byId.get(id)
      return person ? getLabel(person.node) : id
    },
    isExpanded: (id: string) => expandedSet.has(id),
    setExpanded,
    setActiveId,
    focusTabStop,
    focusRendered,
    focusPerson: (id: string) => {
      shouldFocusActive.current = true
      setActiveId(id)
      setRevealRequest({ id, isCentered: false })
    },
    reveal: (id: string) => setRevealRequest({ id, isCentered: false }),
    search: {
      query,
      onQueryChange: setQuery,
      matchCount: matchIds.length,
      matchIndex,
      matchedId: matchIds[matchIndex] ?? null,
      onStep: (step: 1 | -1) => {
        const count = matchIds.length
        if (count === 0) return
        const from = matchIndex === -1 && step === -1 ? 0 : matchIndex
        show(matchIds[(from + step + count) % count]!)
      },
    },
  }
}
