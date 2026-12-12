import { afterEach, describe, expect, it, vi } from "vitest"

import {
  countInstall,
  installReport,
  installWeekKey,
  recentInstallWeeks,
  registryItemName,
} from "@/lib/install-count"

describe("registryItemName", () => {
  it("reads the item from every registry URL shape", () => {
    expect(registryItemName("/r/cron-input.json")).toBe("cron-input")
    expect(registryItemName("/r/new-york/cron-input.json")).toBe("cron-input")
    expect(registryItemName("/r/base-nova/cron-input.json")).toBe("cron-input")
    expect(registryItemName("/r/base/cron-input.json")).toBe("cron-input")
    expect(registryItemName("/r/styles/luma/shape.json")).toBe("shape")
  })

  it("skips the registry index and anything that is not an item", () => {
    expect(registryItemName("/r/registry.json")).toBeNull()
    expect(registryItemName("/r/not-a-component.json")).toBeNull()
    expect(registryItemName("/r/new-york/_total.json")).toBeNull()
    expect(registryItemName("/r/")).toBeNull()
    expect(registryItemName("/r/.json")).toBeNull()
    expect(registryItemName("/r/cron-input")).toBeNull()
  })
})

describe("installWeekKey", () => {
  it("files every day under the Monday that starts its UTC week", () => {
    expect(installWeekKey(new Date("2026-11-23T00:00:00Z"))).toBe(
      "installs:2026-11-23"
    )
    expect(installWeekKey(new Date("2026-11-28T12:00:00Z"))).toBe(
      "installs:2026-11-23"
    )
    expect(installWeekKey(new Date("2026-11-29T23:59:59Z"))).toBe(
      "installs:2026-11-23"
    )
    expect(installWeekKey(new Date("2026-11-30T00:00:00Z"))).toBe(
      "installs:2026-11-30"
    )
  })

  it("crosses month and year boundaries", () => {
    expect(installWeekKey(new Date("2027-01-01T08:00:00Z"))).toBe(
      "installs:2026-12-28"
    )
  })
})

describe("recentInstallWeeks", () => {
  it("lists the current week first, then each week before it", () => {
    expect(recentInstallWeeks(new Date("2026-12-02T10:00:00Z"), 3)).toEqual([
      "installs:2026-11-30",
      "installs:2026-11-23",
      "installs:2026-11-16",
    ])
  })
})

describe("installReport", () => {
  const weeks = ["installs:2026-11-30", "installs:2026-11-23"]

  it("lists items nothing depends on as components, busiest this week first", () => {
    const report = installReport(weeks, [
      [
        "cron-input",
        "3",
        "shape",
        "9",
        "theme",
        "2",
        "stepper",
        "1",
        "_total",
        "15",
      ],
      ["filter-builder", "2", "shape", "4", "removed-item", "1", "_total", "7"],
    ])

    expect(report.components).toEqual([
      { item: "cron-input", "2026-11-30": 3, "2026-11-23": 0, total: 3 },
      { item: "theme", "2026-11-30": 2, "2026-11-23": 0, total: 2 },
      { item: "stepper*", "2026-11-30": 1, "2026-11-23": 0, total: 1 },
      { item: "filter-builder", "2026-11-30": 0, "2026-11-23": 2, total: 2 },
      { item: "removed-item", "2026-11-30": 0, "2026-11-23": 1, total: 1 },
    ])
    expect(report.pulledIn).toEqual([
      { item: "shape", "2026-11-30": 9, "2026-11-23": 4, total: 13 },
    ])
    expect(report.totals).toEqual([
      { item: "components", "2026-11-30": 6, "2026-11-23": 3, total: 9 },
      { item: "pulled in", "2026-11-30": 9, "2026-11-23": 4, total: 13 },
      { item: "all", "2026-11-30": 15, "2026-11-23": 7, total: 22 },
    ])
  })

  it("shows zeros for weeks with no key yet", () => {
    expect(installReport(["installs:2026-11-30"], [null])).toEqual({
      components: [],
      pulledIn: [],
      totals: [
        { item: "components", "2026-11-30": 0, total: 0 },
        { item: "pulled in", "2026-11-30": 0, total: 0 },
        { item: "all", "2026-11-30": 0, total: 0 },
      ],
    })
  })
})

describe("countInstall", () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("does nothing without Redis credentials", async () => {
    vi.stubEnv("KV_REST_API_URL", "")
    vi.stubEnv("KV_REST_API_TOKEN", "")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)

    await countInstall("cron-input")

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("increments the item and the weekly total in one pipeline call", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://redis.example")
    vi.stubEnv("KV_REST_API_TOKEN", "secret")
    const fetchMock = vi.fn().mockResolvedValue(new Response("[]"))
    vi.stubGlobal("fetch", fetchMock)
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    await countInstall("cron-input", new Date("2026-11-28T12:00:00Z"))

    expect(errorSpy).not.toHaveBeenCalled()
    expect(fetchMock).toHaveBeenCalledWith("https://redis.example/pipeline", {
      method: "POST",
      headers: { Authorization: "Bearer secret" },
      body: JSON.stringify([
        ["HINCRBY", "installs:2026-11-23", "cron-input", 1],
        ["HINCRBY", "installs:2026-11-23", "_total", 1],
      ]),
    })
  })

  it("logs a network failure and still resolves", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://redis.example")
    vi.stubEnv("KV_REST_API_TOKEN", "secret")
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")))
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(countInstall("cron-input")).resolves.toBeUndefined()
    expect(errorSpy).toHaveBeenCalledWith(
      "install count for cron-input failed: network error"
    )
  })

  it("logs a rejected token and still resolves", async () => {
    vi.stubEnv("KV_REST_API_URL", "https://redis.example")
    vi.stubEnv("KV_REST_API_TOKEN", "wrong")
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 401 }))
    )
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {})

    await expect(countInstall("cron-input")).resolves.toBeUndefined()
    expect(errorSpy).toHaveBeenCalledWith(
      "install count for cron-input failed: 401"
    )
  })
})
