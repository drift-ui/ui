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
    expect(toRelativeDate("2026-12-22T11:57:00")?.toISOString()).toBe(
      "2026-12-22T11:57:00.000Z"
    )
    expect(toRelativeDate("2024-02-29T11:57:00")?.toISOString()).toBe(
      "2024-02-29T11:57:00.000Z"
    )
    expect(toRelativeDate("2026-02-29T11:57:00")).toBeNull()
    expect(toRelativeDate("2026-04-31")).toBeNull()
    expect(toRelativeDate("not-a-date")).toBeNull()
  })

  it("formats past, present, future, and localized relative times with fixed now", () => {
    expect(
      formatRelativeTime(new Date("2026-12-22T11:59:40Z"), NOW, "en-US")
    ).toBe("now")
    expect(
      formatRelativeTime(
        new Date("2026-12-22T11:59:30Z"),
        NOW,
        "en-US",
        "always"
      )
    ).toBe("30 seconds ago")
    expect(
      formatRelativeTime(
        new Date("2026-12-22T12:00:30Z"),
        NOW,
        "en-US",
        "always"
      )
    ).toBe("in 30 seconds")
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
    ).toBe("vor 5 Minuten")
    expect(
      formatRelativeTime(
        new Date("2026-12-22T11:55:00Z"),
        NOW,
        "invalid_locale!!"
      )
    ).toBe("5 minutes ago")
  })

  it("formats absolute times and preserves valid options on fallback", () => {
    expect(
      formatAbsoluteTime(new Date("2026-12-22T09:30:00Z"), "en-US", "UTC")
    ).toBe("Dec 22, 2026, 9:30 AM")
    expect(
      formatAbsoluteTime(
        new Date("2026-12-22T09:30:00Z"),
        "en-US",
        "Invalid/Zone"
      )
    ).toBe("Dec 22, 2026, 9:30 AM")
    expect(
      formatAbsoluteTime(new Date("2026-12-22T09:30:00Z"), "de", "Invalid/Zone")
    ).toBe("22.12.2026, 09:30")
    expect(
      formatAbsoluteTime(
        new Date("2026-12-22T09:30:00Z"),
        "invalid_locale!!",
        "UTC"
      )
    ).toBe("Dec 22, 2026, 9:30 AM")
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
