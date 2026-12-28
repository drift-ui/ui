export type Point = { x: number; y: number }

export type Size = { width: number; height: number }

export type Rect = Point & Size

export type OrgPerson<T> = {
  id: string
  node: T
  index: number
  parentId: string | null
  childIds: string[]
  level: number
  position: number
  siblingCount: number
  descendantCount: number
}

export type OrgTree<T> = {
  people: OrgPerson<T>[]
  byId: Map<string, OrgPerson<T>>
  rootIds: string[]
}

export type OrgLayout = {
  rects: Map<string, Rect>
  isCompact: boolean
}

export type OrgScene<T> = {
  source: OrgLayout
  tree: OrgTree<T>
  layout: OrgLayout
  enteringIds: ReadonlySet<string>
  leaving: { person: OrgPerson<T>; rect: Rect }[]
}

export type Connector = { key: string; path: string; bounds: Rect }

type ContourStep = { bottom: number; x: number }

type Outline = { left: ContourStep[]; right: ContourStep[] }

type Block = { ids: string[]; isStack: boolean }

export const LEVEL_GAP = 56
export const SIBLING_GAP = 24
export const STACK_GAP = 12
export const STACK_INDENT = 24

export function buildOrgTree<T>(
  nodes: T[],
  getId: (node: T) => string,
  getParentId: (node: T) => string | null | undefined
): OrgTree<T> {
  const nodesById = new Map<string, T>()
  for (const node of nodes) {
    const id = getId(node)
    if (!nodesById.has(id)) nodesById.set(id, node)
  }

  const parentIds = new Map<string, string>()
  const childIdsByParent = new Map<string, string[]>()
  const rootIds: string[] = []
  for (const [id, node] of nodesById) {
    const parentId = getParentId(node)
    if (parentId == null || parentId === id || !nodesById.has(parentId)) {
      rootIds.push(id)
      continue
    }
    parentIds.set(id, parentId)
    const siblings = childIdsByParent.get(parentId)
    if (siblings) siblings.push(id)
    else childIdsByParent.set(parentId, [id])
  }

  const people: OrgPerson<T>[] = []
  const byId = new Map<string, OrgPerson<T>>()

  function addBranch(rootId: string) {
    const pending: { id: string; parent: OrgPerson<T> | null }[] = [
      { id: rootId, parent: null },
    ]
    while (pending.length > 0) {
      const { id, parent } = pending.pop()!
      const childIds = (childIdsByParent.get(id) ?? []).filter(
        (childId) => childId !== rootId
      )
      const person: OrgPerson<T> = {
        id,
        node: nodesById.get(id)!,
        index: people.length,
        parentId: parent?.id ?? null,
        childIds,
        level: parent ? parent.level + 1 : 1,
        position: 1,
        siblingCount: 1,
        descendantCount: 0,
      }
      people.push(person)
      byId.set(id, person)
      for (let index = childIds.length - 1; index >= 0; index--) {
        pending.push({ id: childIds[index]!, parent: person })
      }
    }
  }

  function findCycleMember(startId: string) {
    const seen = new Set<string>()
    let id = startId
    while (!seen.has(id)) {
      seen.add(id)
      id = parentIds.get(id)!
    }
    return id
  }

  rootIds.forEach(addBranch)
  for (const id of nodesById.keys()) {
    if (byId.has(id)) continue
    const rootId = findCycleMember(id)
    rootIds.push(rootId)
    addBranch(rootId)
  }

  for (const siblingIds of [rootIds, ...people.map((p) => p.childIds)]) {
    siblingIds.forEach((id, index) => {
      const person = byId.get(id)!
      person.position = index + 1
      person.siblingCount = siblingIds.length
    })
  }
  for (let index = people.length - 1; index >= 0; index--) {
    const person = people[index]!
    if (person.parentId === null) continue
    byId.get(person.parentId)!.descendantCount += person.descendantCount + 1
  }

  return { people, byId, rootIds }
}

export function idsAboveDepth<T>(tree: OrgTree<T>, depth: number) {
  return tree.people
    .filter((person) => person.childIds.length > 0 && person.level <= depth)
    .map((person) => person.id)
}

export function visiblePeople<T>(
  tree: OrgTree<T>,
  expandedIds: ReadonlySet<string>
) {
  const visibleIds = new Set<string>()
  return tree.people.filter(({ id, parentId }) => {
    const isVisible =
      parentId === null ||
      (visibleIds.has(parentId) && expandedIds.has(parentId))
    if (isVisible) visibleIds.add(id)
    return isVisible
  })
}

export function ancestorIds<T>(tree: OrgTree<T>, id: string) {
  const ids: string[] = []
  let parentId = tree.byId.get(id)?.parentId ?? null
  while (parentId !== null) {
    ids.unshift(parentId)
    parentId = tree.byId.get(parentId)!.parentId
  }
  return ids
}

export function canReparent<T>(
  tree: OrgTree<T>,
  id: string,
  newParentId: string
) {
  const person = tree.byId.get(id)
  if (!person || !tree.byId.has(newParentId)) return false
  if (id === newParentId || person.parentId === newParentId) return false
  return !ancestorIds(tree, newParentId).includes(id)
}

function toBlocks<T>(
  tree: OrgTree<T>,
  childIds: string[],
  isCompact: boolean
): Block[] {
  if (!isCompact) return childIds.map((id) => ({ ids: [id], isStack: false }))

  const runs: { ids: string[]; hasOnlyLeaves: boolean }[] = []
  for (const id of childIds) {
    const isLeaf = tree.byId.get(id)!.childIds.length === 0
    const run = runs.at(-1)
    if (isLeaf && run?.hasOnlyLeaves) run.ids.push(id)
    else runs.push({ ids: [id], hasOnlyLeaves: isLeaf })
  }
  return runs.map(({ ids }) => ({ ids, isStack: ids.length > 1 }))
}

function shiftContour(contour: ContourStep[], distance: number) {
  return contour.map(({ bottom, x }) => ({ bottom, x: x + distance }))
}

function coverContour(front: ContourStep[], back: ContourStep[]) {
  const frontBottom = front.at(-1)?.bottom ?? -Infinity
  return [...front, ...back.filter(({ bottom }) => bottom > frontBottom)]
}

function requiredShift(right: ContourStep[], left: ContourStep[]) {
  let shift = -Infinity
  let rightIndex = 0
  let leftIndex = 0
  while (rightIndex < right.length && leftIndex < left.length) {
    const rightStep = right[rightIndex]!
    const leftStep = left[leftIndex]!
    shift = Math.max(shift, rightStep.x - leftStep.x + SIBLING_GAP)
    if (rightStep.bottom <= leftStep.bottom) rightIndex++
    if (leftStep.bottom <= rightStep.bottom) leftIndex++
  }
  return shift
}

function packLeftToRight(outlines: Outline[]) {
  let packedRight: ContourStep[] = []
  return outlines.map(({ left, right }, index) => {
    const offset = index === 0 ? 0 : requiredShift(packedRight, left)
    packedRight = coverContour(shiftContour(right, offset), packedRight)
    return offset
  })
}

function mirrorContour(contour: ContourStep[]) {
  return contour.map(({ bottom, x }) => ({ bottom, x: -x }))
}

function packEvenly(outlines: Outline[]) {
  const fromLeft = packLeftToRight(outlines)
  const fromRight = packLeftToRight(
    outlines.toReversed().map(({ left, right }) => ({
      left: mirrorContour(right),
      right: mirrorContour(left),
    }))
  ).toReversed()
  const offsets = fromLeft.map((offset, index) => {
    return (offset - fromRight[index]!) / 2
  })
  const middle = (offsets[0]! + offsets.at(-1)!) / 2
  return offsets.map((offset) => offset - middle)
}

function positiveOrOne(value: number) {
  return Number.isFinite(value) && value > 0 ? value : 1
}

export function layoutOrgTree<T>(
  tree: OrgTree<T>,
  expandedIds: ReadonlySet<string>,
  sizeOf: (node: T) => Size,
  isCompact = false
): OrgLayout {
  const visible = visiblePeople(tree, expandedIds)
  const rects = new Map<string, Rect>()
  const offsets = new Map<string, number>()
  const outlines = new Map<string, Outline>()

  for (const { id, node } of visible) {
    const { width, height } = sizeOf(node)
    rects.set(id, {
      x: 0,
      y: 0,
      width: positiveOrOne(width),
      height: positiveOrOne(height),
    })
  }

  const blocksOf = ({ id, childIds }: OrgPerson<T>) =>
    expandedIds.has(id) ? toBlocks(tree, childIds, isCompact) : []

  for (const person of visible) {
    const parent = rects.get(person.id)!
    for (const { ids } of blocksOf(person)) {
      let top = parent.y + parent.height + LEVEL_GAP
      for (const id of ids) {
        const rect = rects.get(id)!
        rect.y = top
        top += rect.height + STACK_GAP
      }
    }
  }

  function stackWidth(ids: string[]) {
    return ids.reduce(
      (width, id) => Math.max(width, STACK_INDENT + rects.get(id)!.width),
      0
    )
  }

  function outlineOf({ ids, isStack }: Block): Outline {
    if (!isStack) return outlines.get(ids[0]!)!
    const last = rects.get(ids.at(-1)!)!
    const bottom = last.y + last.height
    const halfWidth = stackWidth(ids) / 2
    return {
      left: [{ bottom, x: -halfWidth }],
      right: [{ bottom, x: halfWidth }],
    }
  }

  function placeBlocks(blocks: Block[]): Outline {
    const blockOutlines = blocks.map(outlineOf)
    const centers = packEvenly(blockOutlines)
    let left: ContourStep[] = []
    let right: ContourStep[] = []

    blocks.forEach(({ ids, isStack }, index) => {
      const center = centers[index]!
      const outline = blockOutlines[index]!
      left = coverContour(left, shiftContour(outline.left, center))
      right = coverContour(shiftContour(outline.right, center), right)
      if (!isStack) {
        offsets.set(ids[0]!, center)
        return
      }
      const cardLeft = center - stackWidth(ids) / 2 + STACK_INDENT
      for (const id of ids) {
        offsets.set(id, cardLeft + rects.get(id)!.width / 2)
      }
    })
    return { left, right }
  }

  for (const person of visible.toReversed()) {
    const { y, width, height } = rects.get(person.id)!
    const blocks = blocksOf(person)
    const below = blocks.length > 0 ? placeBlocks(blocks) : null
    const bottom = y + height
    outlines.set(person.id, {
      left: [{ bottom, x: -width / 2 }, ...(below?.left ?? [])],
      right: [{ bottom, x: width / 2 }, ...(below?.right ?? [])],
    })
  }
  if (tree.rootIds.length > 0) placeBlocks(toBlocks(tree, tree.rootIds, false))

  const centers = new Map<string, number>()
  for (const { id, parentId } of visible) {
    const parentCenter = parentId === null ? 0 : centers.get(parentId)!
    const center = parentCenter + offsets.get(id)!
    const rect = rects.get(id)!
    centers.set(id, center)
    rect.x = center - rect.width / 2
  }

  return { rects, isCompact }
}

export function createScene<T>(
  tree: OrgTree<T>,
  source: OrgLayout
): OrgScene<T> {
  return { source, tree, layout: source, enteringIds: new Set(), leaving: [] }
}

export function settleScene<T>(
  previous: OrgScene<T>,
  tree: OrgTree<T>,
  source: OrgLayout,
  anchorId: string | null
): OrgScene<T> {
  const before = previous.layout.rects

  function isSettled(id: string) {
    return (
      before.has(id) &&
      source.rects.has(id) &&
      previous.tree.byId.get(id)?.parentId === tree.byId.get(id)?.parentId
    )
  }

  const candidates = [
    ...tree.rootIds.toReversed(),
    ...(anchorId === null ? [] : [...ancestorIds(tree, anchorId), anchorId]),
  ]
  const settledId = candidates.findLast(isSettled)
  const from = settledId === undefined ? null : before.get(settledId)!
  const to = settledId === undefined ? null : source.rects.get(settledId)!
  const shiftX = from && to ? from.x - to.x : 0
  const shiftY = from && to ? from.y - to.y : 0

  const rects = new Map<string, Rect>()
  const enteringIds = new Set<string>()
  for (const [id, rect] of source.rects) {
    rects.set(id, { ...rect, x: rect.x + shiftX, y: rect.y + shiftY })
    if (!before.has(id)) enteringIds.add(id)
  }

  const leaving: OrgScene<T>["leaving"] = []
  for (const [id, rect] of before) {
    if (rects.has(id)) continue
    leaving.push({ person: previous.tree.byId.get(id)!, rect })
  }

  return {
    source,
    tree,
    layout: { rects, isCompact: source.isCompact },
    enteringIds,
    leaving,
  }
}

export function boundsOf(rects: Iterable<Rect>): Rect {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const rect of rects) {
    left = Math.min(left, rect.x)
    top = Math.min(top, rect.y)
    right = Math.max(right, rect.x + rect.width)
    bottom = Math.max(bottom, rect.y + rect.height)
  }
  if (left === Infinity) return { x: 0, y: 0, width: 0, height: 0 }
  return { x: left, y: top, width: right - left, height: bottom - top }
}

function centerXOf(rect: Rect) {
  return rect.x + rect.width / 2
}

function middleYOf(rect: Rect) {
  return rect.y + rect.height / 2
}

export function reportingLines<T>(
  tree: OrgTree<T>,
  { rects, isCompact }: OrgLayout
): Connector[] {
  const connectors: Connector[] = []

  for (const [id, parent] of rects) {
    const { childIds } = tree.byId.get(id)!
    if (childIds.length === 0 || !rects.has(childIds[0]!)) continue

    const startX = centerXOf(parent)
    const startY = parent.y + parent.height
    const railY = startY + LEVEL_GAP / 2
    let path = `M${startX} ${startY}V${railY}`
    let railLeft = startX
    let railRight = startX

    for (const { ids, isStack } of toBlocks(tree, childIds, isCompact)) {
      const cards = ids.map((childId) => rects.get(childId)!)
      const first = cards[0]!
      const dropX = isStack ? first.x - STACK_INDENT : centerXOf(first)
      const dropY = isStack ? middleYOf(cards.at(-1)!) : first.y
      path += `M${dropX} ${railY}V${dropY}`
      if (isStack) {
        for (const card of cards) {
          path += `M${dropX} ${middleYOf(card)}H${card.x}`
        }
      }
      railLeft = Math.min(railLeft, dropX)
      railRight = Math.max(railRight, dropX)
    }

    connectors.push({
      key: `${id}:${path}`,
      path: `${path}M${railLeft} ${railY}H${railRight}`,
      bounds: boundsOf([
        parent,
        { x: railLeft, y: railY, width: railRight - railLeft, height: 0 },
        ...childIds.map((childId) => rects.get(childId)!),
      ]),
    })
  }
  return connectors
}

export function dottedLines<T>(
  tree: OrgTree<T>,
  { rects }: OrgLayout,
  getDottedParentId: (node: T) => string | null | undefined
): Connector[] {
  const connectors: Connector[] = []

  for (const [id, rect] of rects) {
    const managerId = getDottedParentId(tree.byId.get(id)!.node)
    const manager = managerId == null ? undefined : rects.get(managerId)
    if (!manager || managerId === id) continue

    const path = curveBetween(manager, rect)
    connectors.push({
      key: `${managerId}:${id}:${path}`,
      path,
      bounds: boundsOf([manager, rect]),
    })
  }
  return connectors
}

function curveBetween(manager: Rect, report: Rect) {
  const managerBottom = manager.y + manager.height
  if (managerBottom < report.y) {
    const startX = centerXOf(manager)
    const endX = centerXOf(report)
    const bendY = (managerBottom + report.y) / 2
    return `M${startX} ${managerBottom}C${startX} ${bendY} ${endX} ${bendY} ${endX} ${report.y}`
  }

  const isReportRight = centerXOf(report) >= centerXOf(manager)
  const startX = isReportRight ? manager.x + manager.width : manager.x
  const endX = isReportRight ? report.x : report.x + report.width
  const bendX = (startX + endX) / 2
  const startY = middleYOf(manager)
  const endY = middleYOf(report)
  return `M${startX} ${startY}C${bendX} ${startY} ${bendX} ${endY} ${endX} ${endY}`
}

function toSearchText(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim()
}

export function findPeople<T>(
  tree: OrgTree<T>,
  getLabel: (node: T) => string,
  query: string
) {
  const needle = toSearchText(query)
  if (needle === "") return []
  return tree.people
    .filter(({ node }) => toSearchText(getLabel(node)).includes(needle))
    .map(({ id }) => id)
}

export function neighborId<T>(
  tree: OrgTree<T>,
  layout: OrgLayout,
  id: string,
  key: string
) {
  const person = tree.byId.get(id)
  if (!person) return null
  const peerIds =
    person.parentId === null
      ? tree.rootIds
      : tree.byId.get(person.parentId)!.childIds
  const visibleIds = [...layout.rects.keys()]

  switch (key) {
    case "ArrowUp":
      return person.parentId
    case "ArrowDown": {
      const firstChildId = person.childIds[0]
      return firstChildId !== undefined && layout.rects.has(firstChildId)
        ? firstChildId
        : null
    }
    case "ArrowLeft":
      return peerIds[person.position - 2] ?? null
    case "ArrowRight":
      return peerIds[person.position] ?? null
    case "Home":
      return visibleIds[0] ?? null
    case "End":
      return visibleIds.at(-1) ?? null
    default:
      return null
  }
}

export function personAt(layout: OrgLayout, point: Point) {
  for (const [id, rect] of layout.rects) {
    if (
      point.x >= rect.x &&
      point.x <= rect.x + rect.width &&
      point.y >= rect.y &&
      point.y <= rect.y + rect.height
    ) {
      return id
    }
  }
  return null
}

export function intersects(a: Rect, b: Rect) {
  return (
    a.x <= b.x + b.width &&
    b.x <= a.x + a.width &&
    a.y <= b.y + b.height &&
    b.y <= a.y + a.height
  )
}
