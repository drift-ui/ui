import { describe, expect, it } from "vitest"

import {
  DEFAULT_UPDATE_INTERVAL_MS,
  formatAbsoluteTime,
  formatRelativeTime,
  resolveUpdateInterval,
  SLOW_UPDATE_INTERVAL_MS,
  toRelativeDate,
} from "@/registry/default/lib/relative-time-utils"

const NOW = new Date("2026-12-22T12:00:00Z")

describe("relative-time-utils", () => {
  it("parses Date, ISO string, and numeric timestamps and rejects invalid input", () => {
    const iso = "2026-12-22T11:57:00Z"
    expect(toRelativeDate(iso)?.toISOString()).toBe("2026-12-22T11:57:00.000Z")
    expect(toRelativeDate(new Date(iso))?.toISOString()).toBe(
      "2026-12-22T11:57:00.000Z"
    )
    expect(toRelativeDate(Date.parse(iso))?.toISOString()).toBe(
      "2026-12-22T11:57:00.000Z"
    )
    expect(toRelativeDate("not-a-date")).toBeNull()
  })

  it("formats past, present, future, and localized relative times with fixed now", () => {
    expect(
      formatRelativeTime(new Date("2026-12-22T11:59:40Z"), NOW, "en-US")
    ).toBe("now")
    expect(
      formatRelativeTime(new Date("2026-12-22T11:57:00Z"), NOW, "en-US")
    ).toBe("3 minutes ago")
    expect(
      formatRelativeTime(new Date("2026-12-22T14:00:00Z"), NOW, "en-US")
    ).toBe("in 2 hours")
    expect(
      formatRelativeTime(new Date("2026-12-21T12:00:00Z"), NOW, "en-US", "auto")
    ).toBe("yesterday")
    expect(
      formatRelativeTime(
        new Date("2026-12-21T12:00:00Z"),
        NOW,
        "en-US",
        "always"
      )
    ).toBe("1 day ago")
    expect(
      formatRelativeTime(new Date("2026-12-22T11:55:00Z"), NOW, "de")
    ).toContain("5")
  })

  it("formats absolute times and falls back cleanly on invalid timezone", () => {
    expect(
      formatAbsoluteTime(new Date("2026-12-22T09:30:00Z"), "en-US", "UTC")
    ).toContain("Dec 22, 2026")
    expect(
      formatAbsoluteTime(
        new Date("2026-12-22T09:30:00Z"),
        "en-US",
        "Invalid/Zone"
      )
    ).toContain("Dec 22, 2026")
  })

  it("selects adaptive or explicit update intervals", () => {
    const recent = new Date("2026-12-22T11:50:00Z")
    const old = new Date("2026-12-20T11:50:00Z")

    expect(resolveUpdateInterval(recent, NOW)).toBe(DEFAULT_UPDATE_INTERVAL_MS)
    expect(resolveUpdateInterval(old, NOW)).toBe(SLOW_UPDATE_INTERVAL_MS)
    expect(resolveUpdateInterval(recent, NOW, 30_000)).toBe(30_000)
    expect(resolveUpdateInterval(recent, NOW, 0)).toBeNull()
    expect(resolveUpdateInterval(recent, NOW, Number.NaN)).toBeNull()
  })
})
