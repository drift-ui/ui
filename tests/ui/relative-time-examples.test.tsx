import { render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { examples } from "@/components/preview/examples/relative-time"
import { RelativeTimeLocalesPreview } from "@/components/preview/examples/relative-time/locales"
import { RelativeTimePreview } from "@/components/preview/relative-time-preview"

describe("RelativeTime previews", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("renders activity timestamps in RelativeTimePreview", () => {
    render(<RelativeTimePreview />)
    expect(screen.getByText("Production deploy")).toBeInTheDocument()
    expect(screen.getByText("Project created")).toBeInTheDocument()
    expect(document.querySelectorAll("time[datetime]")).toHaveLength(4)
  })

  it("renders multiple locales in RelativeTimeLocalesPreview", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date("2026-12-22T12:00:00Z"))

    render(<RelativeTimeLocalesPreview />)
    expect(screen.getByText("English (auto)")).toBeInTheDocument()
    expect(screen.getByText("yesterday")).toBeInTheDocument()
    expect(screen.getByText("1 day ago")).toBeInTheDocument()
    expect(screen.getByText("Deutsch")).toBeInTheDocument()
    expect(screen.getByText("gestern")).toBeInTheDocument()
    expect(screen.getByText("hier")).toBeInTheDocument()
    expect(screen.getByText("昨日")).toBeInTheDocument()
    expect(document.querySelectorAll("time[datetime]")).toHaveLength(5)
    expect(examples).toHaveLength(1)
  })
})
