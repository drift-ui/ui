import { describe, expect, it } from "vitest"

import {
  activateTab,
  applyDockDrop,
  closeTab,
  cycleGroupId,
  cycleTabInGroup,
  detectDropZone,
  findGroupById,
  findGroupContainingTab,
  isDockDropNoop,
  listAllTabs,
  listGroups,
  moveTabToGroup,
  normalizeDockLayout,
  normalizeSizes,
  reorderTabInGroup,
  resizeSplit,
  resolveTabInsertion,
  splitGroupWithTab,
  type DockNode,
} from "@/registry/default/lib/dock-layout-utils"

const SAMPLE: DockNode = {
  type: "split",
  id: "root",
  direction: "row",
  sizes: [40, 60],
  children: [
    { type: "group", id: "g1", tabs: ["a", "b"], activeTab: "a" },
    { type: "group", id: "g2", tabs: ["c"], activeTab: "c" },
  ],
}

describe("dock-layout-utils", () => {
  it("normalizes sizes safely (including huge finite values) and flattens splits", () => {
    expect(normalizeSizes([], 0)).toEqual([])
    expect(normalizeSizes([50], 1)).toEqual([100])
    expect(normalizeSizes([1e308, 1e308], 2)).toEqual([50, 50])
    const s = normalizeSizes([1, 1, 1], 3)
    expect(s.reduce((acc, v) => acc + v, 0)).toBeCloseTo(100, 2)

    // Invalid/non-positive sizes fall back to equal shares
    expect(normalizeSizes([0, -5], 2)).toEqual([50, 50])

    // Unwraps single-child split, removes empty group, and enforces global tab uniqueness
    const single = normalizeDockLayout({
      type: "split",
      id: "s1",
      direction: "row",
      sizes: [50, 50],
      children: [
        { type: "group", id: "empty", tabs: [] },
        { type: "group", id: "only", tabs: ["x", "x"], activeTab: "missing" },
        { type: "group", id: "dup", tabs: ["x"] },
      ],
    })
    expect(single).toEqual({
      type: "group",
      id: "only",
      tabs: ["x"],
      activeTab: "x",
    })

    // Flattens nested same-direction split and scales sizes
    const nested = normalizeDockLayout({
      type: "split",
      id: "outer",
      direction: "row",
      sizes: [50, 50],
      children: [
        { type: "group", id: "g1", tabs: ["a"] },
        {
          type: "split",
          id: "inner",
          direction: "row",
          sizes: [40, 60],
          children: [
            { type: "group", id: "g2", tabs: ["b"] },
            { type: "group", id: "g3", tabs: ["c"] },
          ],
        },
      ],
    })
    expect(nested?.type).toBe("split")
    if (nested?.type === "split") {
      expect(nested.children).toHaveLength(3)
      expect(nested.sizes).toEqual([50, 20, 30])
    }
    expect(normalizeDockLayout(null)).toBeNull()

    // Split with only empty groups collapses to null
    expect(
      normalizeDockLayout({
        type: "split",
        id: "empty-split",
        direction: "row",
        sizes: [50, 50],
        children: [
          { type: "group", id: "e1", tabs: [] },
          { type: "group", id: "e2", tabs: [] },
        ],
      })
    ).toBeNull()
  })

  it("finds, lists, activates, reorders, moves, splits, and closes tabs cleanly", () => {
    expect(findGroupById(SAMPLE, "g2")?.tabs).toEqual(["c"])
    expect(findGroupById(SAMPLE, "missing")).toBeNull()
    expect(findGroupById(null, "g1")).toBeNull()
    expect(findGroupContainingTab(SAMPLE, "b")?.id).toBe("g1")
    expect(findGroupContainingTab(SAMPLE, "missing")).toBeNull()
    expect(findGroupContainingTab(null, "a")).toBeNull()
    expect(listGroups(SAMPLE).map((g) => g.id)).toEqual(["g1", "g2"])
    expect(listAllTabs(SAMPLE)).toEqual(["a", "b", "c"])

    const activated = activateTab(SAMPLE, "b")
    expect(findGroupById(activated, "g1")?.activeTab).toBe("b")
    expect(activateTab(null, "a")).toBeNull()

    const reordered = reorderTabInGroup(SAMPLE, "g1", 0, 1)
    expect(findGroupById(reordered, "g1")?.tabs).toEqual(["b", "a"])
    expect(reorderTabInGroup(SAMPLE, "g1", 0, 5)).toEqual(SAMPLE)
    expect(reorderTabInGroup(null, "g1", 0, 1)).toBeNull()

    // Move sole tab of g2 into g1 -> unwraps root split to just g1
    const merged = moveTabToGroup(SAMPLE, "c", "g1", 1)
    expect(merged?.type).toBe("group")
    expect(merged).toEqual({
      type: "group",
      id: "g1",
      tabs: ["a", "c", "b"],
      activeTab: "c",
    })

    // Move within same group reorders (both explicit index and default end)
    const movedWithin = moveTabToGroup(SAMPLE, "a", "g1", 1)
    expect(findGroupById(movedWithin, "g1")?.tabs).toEqual(["b", "a"])
    const movedToEnd = moveTabToGroup(SAMPLE, "a", "g1")
    expect(findGroupById(movedToEnd, "g1")?.tabs).toEqual(["b", "a"])
    expect(moveTabToGroup(SAMPLE, "a", "missing")).toEqual(SAMPLE)
    expect(moveTabToGroup(null, "a", "g1")).toBeNull()

    // Move inactive tab preserves source group's activeTab
    const movedInactive = moveTabToGroup(SAMPLE, "b", "g2")
    expect(findGroupById(movedInactive, "g1")?.activeTab).toBe("a")
    expect(findGroupById(movedInactive, "g2")?.activeTab).toBe("b")

    // Split g2 right with b (flattens into 3-child row split)
    const splitRight = splitGroupWithTab(SAMPLE, "g2", "b", "right", "g3", "s3")
    expect(splitRight?.type).toBe("split")
    if (splitRight?.type === "split") {
      expect(splitRight.direction).toBe("row")
      expect(splitRight.children).toHaveLength(3)
      expect(splitRight.sizes.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 2)
    }

    // Split g2 top with b (creates nested column split)
    const splitTop = splitGroupWithTab(SAMPLE, "g2", "b", "top", "g3", "s3")
    expect(splitTop?.type).toBe("split")
    if (splitTop?.type === "split") {
      const rightChild = splitTop.children[1]!
      expect(rightChild.type).toBe("split")
      if (rightChild.type === "split") {
        expect(rightChild.direction).toBe("column")
        expect(rightChild.children[0]!.id).toBe("g3")
      }
    }

    // Default generated IDs avoid collisions with existing tree IDs
    const colliding: DockNode = {
      type: "split",
      id: "split-1",
      direction: "row",
      sizes: [50, 50],
      children: [
        { type: "group", id: "group-1", tabs: ["a", "b"], activeTab: "a" },
        { type: "group", id: "group-2", tabs: ["c"], activeTab: "c" },
      ],
    }
    const afterSplit = splitGroupWithTab(colliding, "group-2", "b", "bottom")
    const groupIds = listGroups(afterSplit).map((g) => g.id)
    expect(new Set(groupIds).size).toBe(3)

    // No-op splitting single-tab group with itself
    const solo: DockNode = {
      type: "group",
      id: "solo",
      tabs: ["x"],
      activeTab: "x",
    }
    expect(splitGroupWithTab(solo, "solo", "x", "left")).toEqual(solo)
    expect(splitGroupWithTab(SAMPLE, "missing", "a", "left")).toEqual(SAMPLE)
    expect(splitGroupWithTab(null, "g1", "a", "left")).toBeNull()

    // Close sole tab in g2 -> unwraps split to g1; closing inactive tab preserves activeTab
    const afterClose = closeTab(SAMPLE, "c")
    expect(afterClose?.type).toBe("group")
    const afterCloseInactive = closeTab(SAMPLE, "b")
    expect(findGroupById(afterCloseInactive, "g1")?.activeTab).toBe("a")
    expect(closeTab(solo, "x")).toBeNull()
    expect(closeTab(null, "x")).toBeNull()
  })

  it("resizes split handles respecting minSize and preserving sum=100", () => {
    const resized = resizeSplit(SAMPLE, "root", 0, 25, 10)
    expect(resized).toMatchObject({
      type: "split",
      id: "root",
      direction: "row",
      sizes: [25, 75],
    })

    const clamped = resizeSplit(SAMPLE, "root", 0, 2, 15)
    expect(clamped).toMatchObject({
      type: "split",
      id: "root",
      direction: "row",
      sizes: [15, 85],
    })

    // Resize nested split traverses children
    const nested: DockNode = {
      type: "split",
      id: "outer",
      direction: "row",
      sizes: [50, 50],
      children: [
        { type: "group", id: "g1", tabs: ["a"], activeTab: "a" },
        {
          type: "split",
          id: "inner",
          direction: "column",
          sizes: [50, 50],
          children: [
            { type: "group", id: "g2", tabs: ["b"], activeTab: "b" },
            { type: "group", id: "g3", tabs: ["c"], activeTab: "c" },
          ],
        },
      ],
    }
    const nestedResized = resizeSplit(nested, "inner", 0, 30, 10)
    expect(nestedResized?.type).toBe("split")
    expect(
      nestedResized?.type === "split" &&
        nestedResized.children[1]?.type === "split"
        ? nestedResized.children[1].sizes
        : null
    ).toEqual([30, 70])

    expect(resizeSplit(SAMPLE, "root", 99, 50)).toEqual(SAMPLE)
    expect(resizeSplit(null, "root", 0, 50)).toBeNull()
  })

  it("detects edge and center drop zones and cycles 3+ groups/tabs both directions", () => {
    const rect = { left: 0, top: 0, width: 200, height: 100 }
    expect(detectDropZone(rect, 100, 50)).toBe("center")
    expect(detectDropZone(rect, 10, 50)).toBe("left")
    expect(detectDropZone(rect, 190, 50)).toBe("right")
    expect(detectDropZone(rect, 100, 5)).toBe("top")
    expect(detectDropZone(rect, 100, 95)).toBe("bottom")
    expect(detectDropZone({ left: 0, top: 0, width: 0, height: 0 }, 0, 0)).toBe(
      "center"
    )
    expect(detectDropZone(rect, Number.NaN, 50)).toBe("center")

    const threeGroups: DockNode = {
      type: "split",
      id: "root",
      direction: "row",
      sizes: [34, 33, 33],
      children: [
        { type: "group", id: "g1", tabs: ["t1", "t2", "t3"], activeTab: "t1" },
        { type: "group", id: "g2", tabs: ["t4"], activeTab: "t4" },
        { type: "group", id: "g3", tabs: ["t5"], activeTab: "t5" },
      ],
    }

    expect(cycleGroupId(threeGroups, "g1")).toBe("g2")
    expect(cycleGroupId(threeGroups, "g1", true)).toBe("g3")
    expect(cycleGroupId(threeGroups, null)).toBe("g1")
    expect(cycleGroupId(null, null)).toBeNull()

    const g1 = findGroupById(threeGroups, "g1")!
    expect(cycleTabInGroup(g1)).toBe("t2")
    expect(cycleTabInGroup(g1, true)).toBe("t3")
    expect(cycleTabInGroup({ type: "group", id: "e", tabs: ["x", "y"] })).toBe(
      "y"
    )
    expect(cycleTabInGroup({ type: "group", id: "e", tabs: [] })).toBeNull()
  })

  it("finds the tab a drop lands in front of", () => {
    const tabs = [
      { panelId: "a", center: 40 },
      { panelId: "b", center: 120 },
    ]
    expect(resolveTabInsertion(tabs, 10)).toBe("a")
    expect(resolveTabInsertion(tabs, 41)).toBe("b")
    expect(resolveTabInsertion(tabs, 121)).toBeNull()
    expect(resolveTabInsertion([], 0)).toBeNull()
  })

  it("recognizes drops that leave the layout as it is", () => {
    const tab = (groupId: string, beforePanelId: string | null) =>
      ({ type: "tab", groupId, beforePanelId }) as const
    const zone = (groupId: string, name: "center" | "left") =>
      ({ type: "zone", groupId, zone: name }) as const

    expect(isDockDropNoop(SAMPLE, "a", tab("g1", "a"))).toBe(true)
    expect(isDockDropNoop(SAMPLE, "a", tab("g1", "b"))).toBe(true)
    expect(isDockDropNoop(SAMPLE, "a", tab("g1", null))).toBe(false)
    expect(isDockDropNoop(SAMPLE, "b", tab("g1", null))).toBe(true)
    expect(isDockDropNoop(SAMPLE, "a", zone("g1", "center"))).toBe(true)
    expect(isDockDropNoop(SAMPLE, "a", zone("g1", "left"))).toBe(false)
    expect(isDockDropNoop(SAMPLE, "a", zone("g2", "center"))).toBe(false)
    expect(isDockDropNoop(SAMPLE, "c", zone("g2", "left"))).toBe(true)
    expect(isDockDropNoop(SAMPLE, "a", zone("unknown", "left"))).toBe(false)
  })

  it("applies tab and zone drops", () => {
    const tabsOf = (layout: DockNode | null) =>
      listGroups(layout).map((group) => group.tabs)

    expect(
      tabsOf(
        applyDockDrop(SAMPLE, "a", {
          type: "tab",
          groupId: "g1",
          beforePanelId: null,
        })
      )
    ).toEqual([["b", "a"], ["c"]])
    expect(
      tabsOf(
        applyDockDrop(SAMPLE, "b", {
          type: "tab",
          groupId: "g2",
          beforePanelId: "c",
        })
      )
    ).toEqual([["a"], ["b", "c"]])
    expect(
      tabsOf(
        applyDockDrop(SAMPLE, "a", {
          type: "zone",
          groupId: "g2",
          zone: "center",
        })
      )
    ).toEqual([["b"], ["c", "a"]])
    expect(
      tabsOf(
        applyDockDrop(SAMPLE, "a", {
          type: "zone",
          groupId: "g2",
          zone: "left",
        })
      )
    ).toEqual([["b"], ["a"], ["c"]])
  })
})
