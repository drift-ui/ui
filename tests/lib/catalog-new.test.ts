import { describe, expect, it } from "vitest"

import { isRecentlyAdded } from "@/lib/catalog"

const now = Date.parse("2026-12-12")

describe("isRecentlyAdded", () => {
  it("is new within 14 days of the added date", () => {
    expect(isRecentlyAdded("2026-12-12", now)).toBe(true)
    expect(isRecentlyAdded("2026-11-29", now)).toBe(true)
  })

  it("stops being new after 14 days", () => {
    expect(isRecentlyAdded("2026-11-28", now)).toBe(false)
  })
})
