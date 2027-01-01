import { describe, expect, it } from "vitest"

import {
  activateTab,
  closeTab,
  cycleGroupId,
  cycleTabInGroup,
  detectDropZone,
  findGroupById,
  findGroupContainingTab,
  listAllTabs,
  listGroups,
  moveTabToGroup,
  normalizeDockLayout,
  normalizeSizes,
  reorderTabInGroup,
  resizeSplit,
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
  it("normalizes sizes to sum to 100 and collapses invalid/nested splits", () => {
    expect(normalizeSizes([], 0)).toEqual([])
    expect(normalizeSizes([50], 1)).toEqual([100])
    const s = normalizeSizes([1, 1, 1], 3)
    expect(s.reduce((acc, v) => acc + v, 0)).toBeCloseTo(100, 2)

    // Unwraps single-child split & removes empty group
    const single = normalizeDockLayout({
      type: "split",
      id: "s1",
      direction: "row",
      sizes: [50, 50],
      children: [
        { type: "group", id: "empty", tabs: [] },
        { type: "group", id: "only", tabs: ["x", "x"], activeTab: "missing" },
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
  })

  it("finds, lists, activates, reorders, moves, splits, and closes tabs cleanly", () => {
    expect(findGroupById(SAMPLE, "g2")?.tabs).toEqual(["c"])
    expect(findGroupById(SAMPLE, "missing")).toBeNull()
    expect(findGroupContainingTab(SAMPLE, "b")?.id).toBe("g1")
    expect(findGroupContainingTab(SAMPLE, "missing")).toBeNull()
    expect(listGroups(SAMPLE).map((g) => g.id)).toEqual(["g1", "g2"])
    expect(listAllTabs(SAMPLE)).toEqual(["a", "b", "c"])

    const activated = activateTab(SAMPLE, "b")
    expect(findGroupById(activated, "g1")?.activeTab).toBe("b")

    const reordered = reorderTabInGroup(SAMPLE, "g1", 0, 1)
    expect(findGroupById(reordered, "g1")?.tabs).toEqual(["b", "a"])
    expect(reorderTabInGroup(SAMPLE, "g1", 0, 5)).toEqual(SAMPLE)

    // Move sole tab of g2 into g1 -> unwraps root split to just g1
    const merged = moveTabToGroup(SAMPLE, "c", "g1", 1)
    expect(merged?.type).toBe("group")
    if (merged?.type === "group") {
      expect(merged.tabs).toEqual(["a", "c", "b"])
      expect(merged.activeTab).toBe("c")
    }

    // Move within same group reorders
    const movedWithin = moveTabToGroup(SAMPLE, "a", "g1", 1)
    expect(findGroupById(movedWithin, "g1")?.tabs).toEqual(["b", "a"])
    expect(moveTabToGroup(SAMPLE, "a", "missing")).toEqual(SAMPLE)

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

    // No-op splitting single-tab group with itself
    const solo: DockNode = {
      type: "group",
      id: "solo",
      tabs: ["x"],
      activeTab: "x",
    }
    expect(splitGroupWithTab(solo, "solo", "x", "left")).toEqual(solo)

    // Close sole tab in g2 -> unwraps split to g1
    const afterClose = closeTab(SAMPLE, "c")
    expect(afterClose?.type).toBe("group")
    expect(closeTab(solo, "x")).toBeNull()
  })

  it("resizes split handles respecting minSize and preserving sum=100", () => {
    const resized = resizeSplit(SAMPLE, "root", 0, 25, 10)
    if (resized?.type === "split") {
      expect(resized.sizes).toEqual([25, 75])
    }
    const clamped = resizeSplit(SAMPLE, "root", 0, 2, 15)
    if (clamped?.type === "split") {
      expect(clamped.sizes).toEqual([15, 85])
    }
    expect(resizeSplit(SAMPLE, "root", 99, 50)).toEqual(SAMPLE)
    expect(resizeSplit(null, "root", 0, 50)).toBeNull()
  })

  it("detects edge and center drop zones and cycles groups/tabs", () => {
    const rect = { left: 0, top: 0, width: 200, height: 100 }
    expect(detectDropZone(rect, 100, 50)).toBe("center")
    expect(detectDropZone(rect, 10, 50)).toBe("left")
    expect(detectDropZone(rect, 190, 50)).toBe("right")
    expect(detectDropZone(rect, 100, 5)).toBe("top")
    expect(detectDropZone(rect, 100, 95)).toBe("bottom")
    expect(detectDropZone({ left: 0, top: 0, width: 0, height: 0 }, 0, 0)).toBe(
      "center"
    )

    expect(cycleGroupId(SAMPLE, "g1")).toBe("g2")
    expect(cycleGroupId(SAMPLE, "g1", true)).toBe("g2")
    expect(cycleGroupId(SAMPLE, null)).toBe("g1")
    expect(cycleGroupId(null, null)).toBeNull()

    const g1 = findGroupById(SAMPLE, "g1")!
    expect(cycleTabInGroup(g1)).toBe("b")
    expect(cycleTabInGroup(g1, true)).toBe("b")
    expect(cycleTabInGroup({ type: "group", id: "e", tabs: [] })).toBeNull()
  })
})
