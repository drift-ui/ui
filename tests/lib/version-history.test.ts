import { describe, expect, it } from "vitest"

import {
  formatVersionTimestamp,
  getDefaultSelectedIds,
  initialsOf,
  resolveComparisonPair,
  resolveCurrentVersion,
  sortVersionsNewestFirst,
  summarizeVersionDiff,
  toggleVersionSelection,
  toVersionDate,
  type VersionEntry,
} from "@/registry/default/lib/version-history-utils"

const SAMPLE_VERSIONS: VersionEntry[] = [
  {
    id: "v1",
    name: "Initial",
    timestamp: "2026-11-26T10:00:00Z",
    author: { name: "Noor Haddad" },
    content: "line 1\nline 2",
  },
  {
    id: "v3",
    name: "Release",
    timestamp: "2026-11-28T15:00:00Z",
    author: { name: "Tomasz Wierzba" },
    current: true,
    content: "line 1\nline 2 updated\nline 3",
  },
  {
    id: "v2",
    timestamp: "2026-11-27T12:00:00Z",
    author: { name: "Maya Patel" },
    content: "line 1\nline 2 updated",
  },
]

describe("version-history-utils", () => {
  it("parses valid and invalid timestamps", () => {
    expect(toVersionDate("2026-11-28T15:00:00Z")?.toISOString()).toBe(
      "2026-11-28T15:00:00.000Z"
    )
    expect(toVersionDate(new Date("2026-11-28T15:00:00Z"))).toBeInstanceOf(Date)
    expect(toVersionDate(1_700_000_000_000)).toBeInstanceOf(Date)
    expect(toVersionDate("not-a-date")).toBeNull()
  })

  it("sorts versions newest first and breaks ties with current flag", () => {
    const sorted = sortVersionsNewestFirst(SAMPLE_VERSIONS)
    expect(sorted.map((v) => v.id)).toEqual(["v3", "v2", "v1"])

    const tied: VersionEntry[] = [
      { id: "a", timestamp: "2026-11-28T15:00:00Z", author: { name: "A" } },
      {
        id: "b",
        timestamp: "2026-11-28T15:00:00Z",
        author: { name: "B" },
        current: true,
      },
      { id: "c", timestamp: "invalid", author: { name: "C" } },
      { id: "d", timestamp: "1969-12-31T23:59:59Z", author: { name: "D" } },
    ]
    expect(sortVersionsNewestFirst(tied).map((v) => v.id)).toEqual([
      "b",
      "a",
      "d",
      "c",
    ])
  })

  it("resolves current version and default selection", () => {
    expect(resolveCurrentVersion([])).toBeNull()
    expect(resolveCurrentVersion(SAMPLE_VERSIONS)?.id).toBe("v3")

    const noFlag = SAMPLE_VERSIONS.map((v) => ({ ...v, current: undefined }))
    expect(resolveCurrentVersion(noFlag)?.id).toBe("v3")

    expect(getDefaultSelectedIds([])).toEqual([])
    expect(getDefaultSelectedIds([SAMPLE_VERSIONS[1]])).toEqual(["v3"])
    expect(getDefaultSelectedIds(SAMPLE_VERSIONS)).toEqual(["v2"])
  })

  it("toggles single and multi-version selection cleanly", () => {
    expect(toggleVersionSelection(["v2"], "v1", false)).toEqual(["v1"])
    expect(toggleVersionSelection([], "v2", true)).toEqual(["v2"])
    expect(toggleVersionSelection(["v2"], "v2", true)).toEqual(["v2"])
    expect(toggleVersionSelection(["v2"], "v1", true)).toEqual(["v2", "v1"])
    expect(toggleVersionSelection(["v2", "v1"], "v2", true)).toEqual(["v1"])
    expect(toggleVersionSelection(["v2", "v1"], "v3", true)).toEqual([
      "v1",
      "v3",
    ])
  })

  it("resolves comparison pairs for 0, 1, or 2 selected versions", () => {
    expect(resolveComparisonPair([], ["v1"])).toEqual({
      selectedIds: [],
      baseVersion: null,
      targetVersion: null,
    })
    expect(resolveComparisonPair(SAMPLE_VERSIONS, ["missing"])).toEqual({
      selectedIds: [],
      baseVersion: null,
      targetVersion: null,
    })

    const single = resolveComparisonPair(SAMPLE_VERSIONS, ["v1"])
    expect(single.baseVersion?.id).toBe("v1")
    expect(single.targetVersion?.id).toBe("v3")

    // Passing newer first still orders older -> newer
    const pair = resolveComparisonPair(SAMPLE_VERSIONS, ["v2", "v1"])
    expect(pair.baseVersion?.id).toBe("v1")
    expect(pair.targetVersion?.id).toBe("v2")
  })

  it("formats initials, timestamps, and diff summaries", () => {
    expect(initialsOf("")).toBe("?")
    expect(initialsOf("Noor")).toBe("NO")
    expect(initialsOf("Noor Haddad")).toBe("NH")

    expect(formatVersionTimestamp("bad")).toBe("")
    expect(
      formatVersionTimestamp("2026-11-28T15:00:00Z", "en-US", "UTC")
    ).toContain("Nov 28")
    expect(
      formatVersionTimestamp("2026-11-28T15:00:00Z", "en-US", "Invalid/Zone")
    ).toContain("Nov 28")

    expect(summarizeVersionDiff("a\nb", "a\nc\nd")).toEqual({
      added: 2,
      removed: 1,
      unchanged: 1,
    })
  })
})
