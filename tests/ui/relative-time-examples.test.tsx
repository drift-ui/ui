import { act, fireEvent, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { examples } from "@/components/preview/examples/relative-time"
import { RelativeTimeLastSyncedPreview } from "@/components/preview/examples/relative-time/last-synced"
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
    expect(examples.map(({ id }) => id)).toEqual(["locales", "last-synced"])
  })

  it("counts up and resets the last synced time", () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date("2026-12-22T12:00:00Z"))

    const { container, unmount } = render(<RelativeTimeLastSyncedPreview />)
    const time = container.querySelector("time")!
    expect(time).toHaveAttribute("datetime", "2026-12-22T12:00:00.000Z")

    act(() => vi.advanceTimersByTime(2000))
    expect(time).toHaveTextContent("2 seconds ago")

    fireEvent.click(screen.getByRole("button", { name: "Sync now" }))
    expect(time).toHaveAttribute("datetime", "2026-12-22T12:00:02.000Z")
    expect(time).toHaveTextContent("in 0 seconds")

    act(() => vi.advanceTimersByTime(1000))
    expect(time).toHaveTextContent("1 second ago")
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it("renders a stable fallback before hydration", () => {
    const html = renderToString(<RelativeTimeLastSyncedPreview />)

    expect(html).toContain("just now")
    expect(html).not.toContain("<time")
  })
})
