export type DockDirection = "row" | "column"

export type DockDropZone = "left" | "right" | "top" | "bottom" | "center"

export interface DockGroupNode {
  type: "group"
  id: string
  tabs: string[]
  activeTab?: string
}

export interface DockSplitNode {
  type: "split"
  id: string
  direction: DockDirection
  children: DockNode[]
  sizes: number[]
}

export type DockNode = DockGroupNode | DockSplitNode

export type DockDropTarget =
  | { type: "zone"; groupId: string; zone: DockDropZone }
  | { type: "tab"; groupId: string; beforePanelId: string | null }

let idCounter = 0

export function createDockId(prefix = "dock"): string {
  idCounter += 1
  return `${prefix}-${idCounter}`
}

export function normalizeSizes(sizes: number[], count: number): number[] {
  if (count <= 0) return []
  if (count === 1) return [100]

  const safe = Array.from({ length: count }, (_, idx) => {
    const val = sizes[idx]
    return typeof val === "number" && Number.isFinite(val) && val > 0 ? val : 1
  })
  const maxVal = Math.max(...safe)
  const scaled = safe.map((v) => v / maxVal)
  const total = scaled.reduce((acc, v) => acc + v, 0)

  const normalized = scaled.map((v) => (v / total) * 100)
  const rounded = normalized.map((v) => Math.round(v * 100) / 100)
  const sumExceptLast = rounded.slice(0, -1).reduce((acc, v) => acc + v, 0)
  rounded[count - 1] = Math.round((100 - sumExceptLast) * 100) / 100
  return rounded
}

function collectNodeIds(
  root: DockNode | null,
  out = new Set<string>()
): Set<string> {
  if (!root) return out
  out.add(root.id)
  if (root.type === "split") {
    for (const child of root.children) collectNodeIds(child, out)
  }
  return out
}

function uniqueDockId(prefix: string, existingIds: Set<string>): string {
  let candidate = createDockId(prefix)
  while (existingIds.has(candidate)) {
    candidate = createDockId(prefix)
  }
  existingIds.add(candidate)
  return candidate
}

function normalizeNode(
  root: DockNode | null,
  seenTabs: Set<string>
): DockNode | null {
  if (!root) return null

  if (root.type === "group") {
    const uniqueTabs: string[] = []
    for (const tab of root.tabs) {
      if (!seenTabs.has(tab)) {
        seenTabs.add(tab)
        uniqueTabs.push(tab)
      }
    }
    if (uniqueTabs.length === 0) return null
    const activeTab =
      root.activeTab && uniqueTabs.includes(root.activeTab)
        ? root.activeTab
        : uniqueTabs[0]!
    return {
      type: "group",
      id: root.id,
      tabs: uniqueTabs,
      activeTab,
    }
  }

  // Normalize children, flatten nested same-direction splits, and drop empties
  const rawSizes = normalizeSizes(root.sizes, root.children.length)
  const flattenedChildren: DockNode[] = []
  const flattenedSizes: number[] = []

  for (let i = 0; i < root.children.length; i++) {
    const child = normalizeNode(root.children[i]!, seenTabs)
    if (!child) continue
    const weight = rawSizes[i]!

    if (child.type === "split" && child.direction === root.direction) {
      const childSizes = normalizeSizes(child.sizes, child.children.length)
      for (let j = 0; j < child.children.length; j++) {
        flattenedChildren.push(child.children[j]!)
        flattenedSizes.push((weight * childSizes[j]!) / 100)
      }
    } else {
      flattenedChildren.push(child)
      flattenedSizes.push(weight)
    }
  }

  if (flattenedChildren.length === 0) return null
  if (flattenedChildren.length === 1) return flattenedChildren[0]!

  return {
    type: "split",
    id: root.id,
    direction: root.direction,
    children: flattenedChildren,
    sizes: normalizeSizes(flattenedSizes, flattenedChildren.length),
  }
}

export function normalizeDockLayout(root: DockNode | null): DockNode | null {
  return normalizeNode(root, new Set<string>())
}

export function findGroupById(
  root: DockNode | null,
  groupId: string
): DockGroupNode | null {
  if (!root) return null
  if (root.type === "group") return root.id === groupId ? root : null
  for (const child of root.children) {
    const found = findGroupById(child, groupId)
    if (found) return found
  }
  return null
}

export function findGroupContainingTab(
  root: DockNode | null,
  panelId: string
): DockGroupNode | null {
  if (!root) return null
  if (root.type === "group") {
    return root.tabs.includes(panelId) ? root : null
  }
  for (const child of root.children) {
    const found = findGroupContainingTab(child, panelId)
    if (found) return found
  }
  return null
}

export function listGroups(root: DockNode | null): DockGroupNode[] {
  if (!root) return []
  if (root.type === "group") return [root]
  const out: DockGroupNode[] = []
  for (const child of root.children) {
    out.push(...listGroups(child))
  }
  return out
}

export function listAllTabs(root: DockNode | null): string[] {
  const seen = new Set<string>()
  for (const group of listGroups(root)) {
    for (const tab of group.tabs) seen.add(tab)
  }
  return Array.from(seen)
}

function mapGroups(
  node: DockNode,
  fn: (group: DockGroupNode) => DockGroupNode
): DockNode {
  if (node.type === "group") return fn(node)
  return {
    ...node,
    children: node.children.map((child) => mapGroups(child, fn)),
  }
}

export function activateTab(
  root: DockNode | null,
  panelId: string
): DockNode | null {
  if (!root) return null
  return normalizeDockLayout(
    mapGroups(root, (group) =>
      group.tabs.includes(panelId) ? { ...group, activeTab: panelId } : group
    )
  )
}

export function closeTab(
  root: DockNode | null,
  panelId: string
): DockNode | null {
  if (!root) return null
  return normalizeDockLayout(
    mapGroups(root, (group) => {
      if (!group.tabs.includes(panelId)) return group
      const idx = group.tabs.indexOf(panelId)
      const nextTabs = group.tabs.filter((t) => t !== panelId)
      const nextActive =
        group.activeTab === panelId
          ? (nextTabs[Math.min(idx, nextTabs.length - 1)] ?? undefined)
          : group.activeTab
      return {
        ...group,
        tabs: nextTabs,
        activeTab: nextActive,
      }
    })
  )
}

export function reorderTabInGroup(
  root: DockNode | null,
  groupId: string,
  fromIndex: number,
  toIndex: number
): DockNode | null {
  if (!root) return null
  return normalizeDockLayout(
    mapGroups(root, (group) => {
      if (group.id !== groupId) return group
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= group.tabs.length ||
        toIndex >= group.tabs.length
      ) {
        return group
      }
      const nextTabs = [...group.tabs]
      const [moved] = nextTabs.splice(fromIndex, 1)
      nextTabs.splice(toIndex, 0, moved!)
      return { ...group, tabs: nextTabs }
    })
  )
}

export function moveTabToGroup(
  root: DockNode | null,
  panelId: string,
  targetGroupId: string,
  insertIndex?: number
): DockNode | null {
  if (!root) return null
  const target = findGroupById(root, targetGroupId)
  if (!target) return normalizeDockLayout(root)

  const source = findGroupContainingTab(root, panelId)
  if (source && source.id === targetGroupId) {
    const fromIdx = source.tabs.indexOf(panelId)
    const clampedTo =
      insertIndex === undefined
        ? source.tabs.length - 1
        : Math.max(0, Math.min(insertIndex, source.tabs.length - 1))
    return activateTab(
      reorderTabInGroup(root, targetGroupId, fromIdx, clampedTo),
      panelId
    )
  }

  // Insert into target FIRST so removing from source doesn't drop a single-tab target, then normalize
  const withInserted = mapGroups(root, (group) => {
    if (group.id === targetGroupId) {
      const nextTabs = group.tabs.filter((t) => t !== panelId)
      const idx =
        insertIndex === undefined
          ? nextTabs.length
          : Math.max(0, Math.min(insertIndex, nextTabs.length))
      nextTabs.splice(idx, 0, panelId)
      return { ...group, tabs: nextTabs, activeTab: panelId }
    }
    if (source && group.id === source.id) {
      const idx = group.tabs.indexOf(panelId)
      const nextTabs = group.tabs.filter((t) => t !== panelId)
      return {
        ...group,
        tabs: nextTabs,
        activeTab:
          group.activeTab === panelId
            ? nextTabs[Math.min(idx, nextTabs.length - 1)]
            : group.activeTab,
      }
    }
    return group
  })

  return normalizeDockLayout(withInserted)
}

export function splitGroupWithTab(
  root: DockNode | null,
  targetGroupId: string,
  panelId: string,
  zone: Exclude<DockDropZone, "center">,
  newGroupId?: string,
  newSplitId?: string
): DockNode | null {
  if (!root) return null
  const target = findGroupById(root, targetGroupId)
  if (!target) return normalizeDockLayout(root)

  // No-op if trying to split a single-tab group with its own sole tab
  if (target.tabs.length === 1 && target.tabs[0] === panelId) {
    return normalizeDockLayout(root)
  }

  const existingIds = collectNodeIds(root)
  const resolvedGroupId = newGroupId ?? uniqueDockId("group", existingIds)
  const resolvedSplitId = newSplitId ?? uniqueDockId("split", existingIds)

  const direction: DockDirection =
    zone === "left" || zone === "right" ? "row" : "column"
  const insertBefore = zone === "left" || zone === "top"

  const newGroup: DockGroupNode = {
    type: "group",
    id: resolvedGroupId,
    tabs: [panelId],
    activeTab: panelId,
  }

  const replaceTarget = (node: DockNode): DockNode => {
    if (node.type === "group") {
      // Remove panelId if it was in this group
      const idx = node.tabs.indexOf(panelId)
      const cleanedTabs =
        idx === -1 ? node.tabs : node.tabs.filter((t) => t !== panelId)
      const cleanedGroup: DockGroupNode = {
        ...node,
        tabs: cleanedTabs,
        activeTab:
          node.activeTab === panelId
            ? cleanedTabs[Math.min(idx, cleanedTabs.length - 1)]
            : node.activeTab,
      }
      if (node.id !== targetGroupId) return cleanedGroup
      const children = insertBefore
        ? [newGroup, cleanedGroup]
        : [cleanedGroup, newGroup]
      return {
        type: "split",
        id: resolvedSplitId,
        direction,
        children,
        sizes: [50, 50],
      }
    }
    return {
      ...node,
      children: node.children.map(replaceTarget),
    }
  }

  return normalizeDockLayout(replaceTarget(root))
}

export function resizeSplit(
  root: DockNode | null,
  splitId: string,
  handleIndex: number,
  nextSizeA: number,
  minSize = 10
): DockNode | null {
  if (!root) return null

  const update = (node: DockNode): DockNode => {
    if (node.type === "group") return node
    if (node.id !== splitId) {
      return { ...node, children: node.children.map(update) }
    }
    if (handleIndex < 0 || handleIndex >= node.children.length - 1) {
      return node
    }
    const sizes = normalizeSizes(node.sizes, node.children.length)
    const sizeA = sizes[handleIndex]!
    const sizeB = sizes[handleIndex + 1]!
    const pairTotal = sizeA + sizeB
    const effectiveMin = Math.min(minSize, pairTotal / 2)
    const clampedA = Math.max(
      effectiveMin,
      Math.min(pairTotal - effectiveMin, nextSizeA)
    )
    const nextSizes = [...sizes]
    nextSizes[handleIndex] = Math.round(clampedA * 100) / 100
    nextSizes[handleIndex + 1] =
      Math.round((pairTotal - nextSizes[handleIndex]!) * 100) / 100
    return {
      ...node,
      sizes: normalizeSizes(nextSizes, node.children.length),
    }
  }

  return normalizeDockLayout(update(root))
}

export function detectDropZone(
  rect: { left: number; top: number; width: number; height: number },
  clientX: number,
  clientY: number,
  edgeThreshold = 0.25
): DockDropZone {
  if (rect.width <= 0 || rect.height <= 0) return "center"
  const rx = (clientX - rect.left) / rect.width
  const ry = (clientY - rect.top) / rect.height
  if (!Number.isFinite(rx) || !Number.isFinite(ry)) return "center"

  const distLeft = rx
  const distRight = 1 - rx
  const distTop = ry
  const distBottom = 1 - ry
  const minDist = Math.min(distLeft, distRight, distTop, distBottom)

  if (minDist > edgeThreshold) return "center"
  if (minDist === distLeft) return "left"
  if (minDist === distRight) return "right"
  if (minDist === distTop) return "top"
  return "bottom"
}

export function resolveTabInsertion(
  tabs: { panelId: string; center: number }[],
  clientX: number
): string | null {
  return tabs.find((tab) => clientX <= tab.center)?.panelId ?? null
}

export function isDockDropNoop(
  root: DockNode | null,
  panelId: string,
  target: DockDropTarget
): boolean {
  const tabs = findGroupById(root, target.groupId)?.tabs ?? []
  const index = tabs.indexOf(panelId)
  if (index === -1) return false
  if (tabs.length === 1) return true
  if (target.type === "zone") return target.zone === "center"
  const nextPanelId = tabs[index + 1] ?? null
  return (
    target.beforePanelId === panelId || target.beforePanelId === nextPanelId
  )
}

export function applyDockDrop(
  root: DockNode | null,
  panelId: string,
  target: DockDropTarget
): DockNode | null {
  if (target.type === "zone") {
    return target.zone === "center"
      ? moveTabToGroup(root, panelId, target.groupId)
      : splitGroupWithTab(root, target.groupId, panelId, target.zone)
  }

  const { groupId, beforePanelId } = target
  if (beforePanelId === null) return moveTabToGroup(root, panelId, groupId)
  const tabs = findGroupById(root, groupId)?.tabs ?? []
  const insertIndex = tabs
    .filter((tab) => tab !== panelId)
    .indexOf(beforePanelId)
  return moveTabToGroup(root, panelId, groupId, insertIndex)
}

export function cycleGroupId(
  root: DockNode | null,
  currentGroupId: string | null,
  reverse = false
): string | null {
  const groups = listGroups(root)
  if (groups.length === 0) return null
  const idx = currentGroupId
    ? groups.findIndex((g) => g.id === currentGroupId)
    : -1
  if (idx === -1) return groups[0]!.id
  const step = reverse ? -1 : 1
  const nextIdx = (idx + step + groups.length) % groups.length
  return groups[nextIdx]!.id
}

export function cycleTabInGroup(
  group: DockGroupNode,
  reverse = false
): string | null {
  if (group.tabs.length === 0) return null
  const idx = group.activeTab ? group.tabs.indexOf(group.activeTab) : -1
  const current = idx === -1 ? 0 : idx
  const step = reverse ? -1 : 1
  const nextIdx = (current + step + group.tabs.length) % group.tabs.length
  return group.tabs[nextIdx]!
}
