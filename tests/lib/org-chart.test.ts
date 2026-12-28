import { describe, expect, it } from "vitest"

import {
  centerOnRect,
  fitCamera,
  MAX_ZOOM,
  MIN_ZOOM,
  renderedArea,
  revealRect,
  toWorld,
  wheelZoomFactor,
  zoomAt,
} from "@/registry/default/lib/org-chart-camera"
import {
  ancestorIds,
  boundsOf,
  buildOrgTree,
  canReparent,
  createScene,
  dottedLines,
  findPeople,
  idsAboveDepth,
  intersects,
  layoutOrgTree,
  neighborId,
  personAt,
  reportingLines,
  settleScene,
  SIBLING_GAP,
  STACK_GAP,
  STACK_INDENT,
  visiblePeople,
  type Rect,
} from "@/registry/default/lib/org-chart-utils"

type Person = { id: string; parentId?: string | null; dottedId?: string }

const SIZE = { width: 100, height: 40 }

const TEAM: Person[] = [
  { id: "ceo" },
  { id: "eng", parentId: "ceo" },
  { id: "ops", parentId: "ceo" },
  { id: "ana", parentId: "eng" },
  { id: "bo", parentId: "eng" },
  { id: "cy", parentId: "ops", dottedId: "eng" },
]

function treeOf(people: Person[]) {
  return buildOrgTree(
    people,
    ({ id }) => id,
    ({ parentId }) => parentId
  )
}

function layoutAll(people: Person[], isCompact = false) {
  const tree = treeOf(people)
  const expanded = new Set(people.map(({ id }) => id))
  return { tree, layout: layoutOrgTree(tree, expanded, () => SIZE, isCompact) }
}

function centerX({ x, width }: Rect) {
  return x + width / 2
}

function randomPeople(seed: number, count: number) {
  let state = seed
  const next = () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state / 0x7fffffff
  }
  return Array.from({ length: count }, (_, index) => ({
    id: String(index),
    parentId: index === 0 ? null : String(Math.floor(next() * index)),
    size: { width: 60 + next() * 200, height: 30 + next() * 90 },
  }))
}

describe("buildOrgTree", () => {
  it("orders people depth first with levels, positions and counts", () => {
    const tree = treeOf(TEAM)

    expect(tree.people.map(({ id }) => id)).toEqual([
      "ceo",
      "eng",
      "ana",
      "bo",
      "ops",
      "cy",
    ])
    expect(tree.byId.get("ceo")).toMatchObject({ level: 1, descendantCount: 5 })
    expect(tree.byId.get("bo")).toMatchObject({
      level: 3,
      position: 2,
      siblingCount: 2,
      descendantCount: 0,
    })
  })

  it("makes people with an unknown manager or themselves as manager roots", () => {
    const tree = treeOf([
      { id: "a", parentId: "gone" },
      { id: "b", parentId: "b" },
    ])
    expect(tree.rootIds).toEqual(["a", "b"])
  })

  it("keeps everyone when managers form a loop", () => {
    const tree = treeOf([
      { id: "report", parentId: "a" },
      { id: "a", parentId: "b" },
      { id: "b", parentId: "a" },
    ])
    expect(tree.rootIds).toEqual(["a"])
    expect(tree.people.map(({ id }) => id).sort()).toEqual(["a", "b", "report"])
    expect(ancestorIds(tree, "b")).toEqual(["a"])
  })

  it("keeps the first of two people with the same id", () => {
    const tree = treeOf([{ id: "a" }, { id: "b" }, { id: "b", parentId: "a" }])
    expect(tree.rootIds).toEqual(["a", "b"])
  })

  it("treats __proto__ as an ordinary id", () => {
    const tree = treeOf([
      { id: "__proto__" },
      { id: "a", parentId: "__proto__" },
    ])
    expect(tree.byId.get("a")?.parentId).toBe("__proto__")
  })
})

describe("tree queries", () => {
  const tree = treeOf(TEAM)

  it("lists managers down to a depth", () => {
    expect(idsAboveDepth(tree, 0)).toEqual([])
    expect(idsAboveDepth(tree, 1)).toEqual(["ceo"])
    expect(idsAboveDepth(tree, 9)).toEqual(["ceo", "eng", "ops"])
  })

  it("hides people below a collapsed ancestor even if their manager is open", () => {
    expect(visiblePeople(tree, new Set(["eng"])).map(({ id }) => id)).toEqual([
      "ceo",
    ])
  })

  it.each([
    ["ana", "ops", true],
    ["ana", "eng", false],
    ["ana", "ana", false],
    ["eng", "bo", false],
    ["ceo", "cy", false],
    ["ana", "nobody", false],
    ["nobody", "ops", false],
  ])("canReparent(%s, %s) is %s", (id, parentId, expected) => {
    expect(canReparent(tree, id, parentId)).toBe(expected)
  })

  it("searches without regard to case or accents", () => {
    const named = treeOf([{ id: "Inés" }, { id: "Agnes" }, { id: "Bo" }])
    const search = (query: string) => findPeople(named, ({ id }) => id, query)
    expect(search(" INES ")).toEqual(["Inés"])
    expect(search("nés")).toEqual(["Inés", "Agnes"])
    expect(search("  ")).toEqual([])
  })
})

describe("layoutOrgTree", () => {
  it.each([false, true])(
    "never overlaps cards of mixed sizes (compact: %s)",
    (isCompact) => {
      for (let seed = 1; seed <= 25; seed++) {
        const people = randomPeople(seed, 40)
        const tree = buildOrgTree(
          people,
          ({ id }) => id,
          ({ parentId }) => parentId
        )
        const { rects } = layoutOrgTree(
          tree,
          new Set(people.map(({ id }) => id)),
          ({ size }) => size,
          isCompact
        )
        const cards = [...rects.values()]
        const overlaps = cards.flatMap((card, index) =>
          cards.slice(index + 1).filter((other) => intersects(card, other))
        )
        expect(rects.size).toBe(40)
        expect(overlaps).toEqual([])
      }
    }
  )

  it("centers a manager over the first and last report", () => {
    const { rects } = layoutAll(TEAM).layout
    expect(centerX(rects.get("eng")!)).toBeCloseTo(
      (centerX(rects.get("ana")!) + centerX(rects.get("bo")!)) / 2
    )
    expect(rects.get("bo")!.x - rects.get("ana")!.x).toBe(
      SIZE.width + SIBLING_GAP
    )
  })

  it("stacks neighboring leaf reports when compact", () => {
    const { rects } = layoutAll(TEAM, true).layout
    const ana = rects.get("ana")!
    const bo = rects.get("bo")!
    expect(bo.x).toBe(ana.x)
    expect(bo.y - ana.y).toBe(SIZE.height + STACK_GAP)
  })

  it.each([0, -5, NaN, Infinity])("survives a card size of %s", (length) => {
    const { rects } = layoutOrgTree(treeOf(TEAM), new Set(["ceo"]), () => ({
      width: length,
      height: length,
    }))
    for (const rect of rects.values()) {
      expect(Object.values(rect).every(Number.isFinite)).toBe(true)
    }
  })

  it("lays out nobody", () => {
    expect(layoutAll([]).layout.rects.size).toBe(0)
    expect(boundsOf([])).toEqual({ x: 0, y: 0, width: 0, height: 0 })
  })
})

describe("settleScene", () => {
  const tree = treeOf(TEAM)
  const layoutOf = (...expanded: string[]) =>
    layoutOrgTree(tree, new Set(expanded), () => SIZE)

  it("keeps the anchored person still and reports who enters", () => {
    const before = createScene(tree, layoutOf("ceo"))
    const after = settleScene(before, tree, layoutOf("ceo", "eng"), "eng")

    expect(after.layout.rects.get("eng")).toEqual(
      before.layout.rects.get("eng")
    )
    expect([...after.enteringIds]).toEqual(["ana", "bo"])
    expect(after.leaving).toEqual([])
  })

  it("anchors to the nearest visible manager when the person is hidden", () => {
    const before = createScene(tree, layoutOf("ceo", "eng"))
    const after = settleScene(before, tree, layoutOf("ceo"), "ana")

    expect(after.layout.rects.get("eng")).toEqual(
      before.layout.rects.get("eng")
    )
    expect(after.leaving.map(({ person }) => person.id)).toEqual(["ana", "bo"])
  })

  it("anchors to the new manager after a move", () => {
    const before = createScene(tree, layoutOf("ceo", "eng", "ops"))
    const moved = treeOf(
      TEAM.map((person) =>
        person.id === "ana" ? { ...person, parentId: "ops" } : person
      )
    )
    const source = layoutOrgTree(
      moved,
      new Set(["ceo", "eng", "ops"]),
      () => SIZE
    )
    const after = settleScene(before, moved, source, "ana")
    expect(after.layout.rects.get("ops")).toEqual(
      before.layout.rects.get("ops")
    )
  })

  it("keeps the first root still without an anchor", () => {
    const before = createScene(tree, layoutOf("ceo"))
    const after = settleScene(before, tree, layoutOf("ceo", "ops"), null)
    expect(after.layout.rects.get("ceo")).toEqual(
      before.layout.rects.get("ceo")
    )
  })
})

describe("connectors", () => {
  it("draws one path per open manager", () => {
    const { tree, layout } = layoutAll(TEAM)
    expect(reportingLines(tree, layout)).toHaveLength(3)

    const collapsed = layoutOrgTree(tree, new Set(["ceo"]), () => SIZE)
    expect(reportingLines(tree, collapsed)).toHaveLength(1)
  })

  it("runs a trunk beside a stack with a branch to each card", () => {
    const { tree, layout } = layoutAll(TEAM, true)
    const ana = layout.rects.get("ana")!
    const bo = layout.rects.get("bo")!
    const line = reportingLines(tree, layout).find(({ key }) =>
      key.startsWith("eng:")
    )!
    const trunkX = ana.x - STACK_INDENT
    expect(line.path).toContain(`M${trunkX} ${ana.y + 20}H${ana.x}`)
    expect(line.path).toContain(`M${trunkX} ${bo.y + 20}H${bo.x}`)
  })

  it("draws dotted lines only between visible people", () => {
    const { tree, layout } = layoutAll(TEAM)
    const getDotted = ({ dottedId }: Person) => dottedId
    expect(dottedLines(tree, layout, getDotted)).toHaveLength(1)

    const collapsed = layoutOrgTree(tree, new Set(["ceo"]), () => SIZE)
    expect(dottedLines(tree, collapsed, getDotted)).toEqual([])
    expect(dottedLines(tree, layout, ({ id }) => id)).toEqual([])
  })

  it("leaves from the facing side when the dotted manager is level", () => {
    const { tree, layout } = layoutAll(TEAM)
    const eng = layout.rects.get("eng")!
    const ops = layout.rects.get("ops")!
    const pathFor = (from: string, to: string) =>
      dottedLines(tree, layout, ({ id }) => (id === to ? from : null))[0]!.path

    expect(pathFor("eng", "ops")).toMatch(
      new RegExp(`^M${eng.x + eng.width} .* ${ops.x} ${ops.y + 20}$`)
    )
    expect(pathFor("ops", "eng")).toMatch(
      new RegExp(`^M${ops.x} .* ${eng.x + eng.width} ${eng.y + 20}$`)
    )
  })
})

describe("neighborId", () => {
  const { tree, layout } = layoutAll(TEAM)

  it.each([
    ["eng", "ArrowUp", "ceo"],
    ["ceo", "ArrowUp", null],
    ["eng", "ArrowDown", "ana"],
    ["ana", "ArrowDown", null],
    ["ana", "ArrowRight", "bo"],
    ["bo", "ArrowRight", null],
    ["bo", "ArrowLeft", "ana"],
    ["ana", "ArrowLeft", null],
    ["bo", "Home", "ceo"],
    ["ceo", "End", "cy"],
    ["ceo", "x", null],
    ["nobody", "ArrowUp", null],
  ])("%s + %s goes to %s", (id, key, expected) => {
    expect(neighborId(tree, layout, id, key)).toBe(expected)
  })

  it("does not enter a collapsed manager", () => {
    const collapsed = layoutOrgTree(tree, new Set(["ceo"]), () => SIZE)
    expect(neighborId(tree, collapsed, "eng", "ArrowDown")).toBeNull()
  })

  it("moves between roots", () => {
    const forest = layoutAll([{ id: "a" }, { id: "b" }])
    expect(neighborId(forest.tree, forest.layout, "a", "ArrowRight")).toBe("b")
  })
})

describe("personAt", () => {
  it("finds the card under a point", () => {
    const { layout } = layoutAll(TEAM)
    const { x, y } = layout.rects.get("bo")!
    expect(personAt(layout, { x: x + 1, y: y + 1 })).toBe("bo")
    expect(personAt(layout, { x: x - 1, y: y + 1 })).toBeNull()
  })
})

describe("camera", () => {
  const viewport = { width: 400, height: 300 }
  const root = { x: -50, y: 0, width: 100, height: 40 }

  it("keeps the point under the pointer while zooming", () => {
    const camera = { x: 30, y: -10, zoom: 0.8 }
    const point = { x: 120, y: 90 }
    const before = toWorld(camera, point)
    const after = toWorld(zoomAt(camera, point, 1.7), point)
    expect(after.x).toBeCloseTo(before.x)
    expect(after.y).toBeCloseTo(before.y)
  })

  it("limits zoom", () => {
    const camera = { x: 0, y: 0, zoom: 1 }
    expect(zoomAt(camera, { x: 0, y: 0 }, 99).zoom).toBe(MAX_ZOOM)
    expect(zoomAt(camera, { x: 0, y: 0 }, 0).zoom).toBe(MIN_ZOOM)
  })

  it("zooms in on wheel up, faster for a pinch, and scales line deltas", () => {
    const wheel = { deltaY: -10, deltaMode: 0, ctrlKey: false }
    const factor = wheelZoomFactor(wheel)
    expect(factor).toBeGreaterThan(1)
    expect(wheelZoomFactor({ ...wheel, ctrlKey: true })).toBeGreaterThan(factor)
    expect(wheelZoomFactor({ ...wheel, deltaMode: 1 })).toBeGreaterThan(factor)
  })

  it("centers a small chart without enlarging it", () => {
    expect(fitCamera(root, root, viewport)).toEqual({ x: 200, y: 130, zoom: 1 })
  })

  it("starts at the root when the chart is too big for the smallest zoom", () => {
    const bounds = { x: -90000, y: 0, width: 100000, height: 90000 }
    const camera = fitCamera(bounds, root, viewport, 0.6)
    expect(camera).toEqual({ x: 200, y: 32, zoom: 0.6 })
  })

  it("pans only as far as needed to reveal a card", () => {
    const camera = { x: 0, y: 0, zoom: 1 }
    const inside = { x: 100, y: 100, width: 50, height: 50 }
    expect(revealRect(camera, inside, viewport)).toEqual(camera)
    expect(revealRect(camera, { ...inside, x: 500 }, viewport)).toEqual({
      x: -182,
      y: 0,
      zoom: 1,
    })
    expect(revealRect(camera, { ...inside, width: 900 }, viewport).x).toBe(-68)
  })

  it("centers a card at a readable zoom", () => {
    const camera = centerOnRect({ x: 0, y: 0, zoom: 0.2 }, root, viewport)
    expect(camera).toEqual({ x: 200, y: 138, zoom: 0.6 })
  })

  it("covers more of the chart when zoomed out", () => {
    const near = renderedArea({ x: 0, y: 0, zoom: 1 }, viewport)
    const far = renderedArea({ x: 0, y: 0, zoom: 0.5 }, viewport)
    expect(far.width).toBe(near.width * 2)
    expect(intersects(near, { x: 200, y: 100, width: 1, height: 1 })).toBe(true)
  })
})
