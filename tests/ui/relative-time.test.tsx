import { act, render, screen } from "@testing-library/react"
import axe from "axe-core"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"

import { RelativeTime } from "@/registry/default/ui/relative-time"

describe("RelativeTime", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it("renders a semantic <time> element with dateTime, full-date title, and forwards props", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date("2026-12-22T12:03:00Z"))

    render(
      <RelativeTime
        date="2026-12-22T12:00:00Z"
        locale="en-US"
        timeZone="UTC"
        className="text-muted-foreground"
        data-testid="rel-time"
      />
    )

    const el = screen.getByTestId("rel-time")
    expect(el.tagName).toBe("TIME")
    expect(el).toHaveAttribute("dateTime", "2026-12-22T12:00:00.000Z")
    expect(el.getAttribute("title")).toContain("Dec 22, 2026")
    expect(el).toHaveClass("text-muted-foreground")
    expect(el).toHaveTextContent("3 minutes ago")
  })

  it("accepts Date, numeric timestamp, and renders fallback for invalid dates", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date("2026-12-22T12:05:00Z"))

    const target = new Date("2026-12-22T12:00:00Z")
    const { rerender } = render(<RelativeTime date={target} locale="en-US" />)
    expect(screen.getByText("5 minutes ago")).toBeInTheDocument()

    rerender(<RelativeTime date={target.getTime()} locale="en-US" />)
    expect(screen.getByText("5 minutes ago")).toBeInTheDocument()

    rerender(<RelativeTime date="invalid-date" />)
    expect(screen.getByText("—")).toBeInTheDocument()
  })

  it("refreshes on interval and clears timer on unmount", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date("2026-12-22T12:00:00Z"))

    const clearTimeoutSpy = vi.spyOn(window, "clearTimeout")

    const { unmount } = render(
      <RelativeTime
        date="2026-12-22T12:00:00Z"
        locale="en-US"
        updateInterval={30_000}
      />
    )

    expect(screen.getByText("now")).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(screen.getByText("1 minute ago")).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(60_000)
    })
    expect(screen.getByText("2 minutes ago")).toBeInTheDocument()

    unmount()
    expect(clearTimeoutSpy).toHaveBeenCalled()
    clearTimeoutSpy.mockRestore()
  })

  it("supports custom locale, numeric='always', and disabled interval", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date("2026-12-22T12:00:00Z"))
    const setTimeoutSpy = vi.spyOn(window, "setTimeout")

    render(
      <RelativeTime
        date="2026-12-21T12:00:00Z"
        locale="de"
        numeric="always"
        updateInterval={0}
      />
    )

    expect(screen.getByText("vor 1 Tag")).toBeInTheDocument()
    expect(setTimeoutSpy).not.toHaveBeenCalled()
    setTimeoutSpy.mockRestore()
  })

  it("caps individual setTimeout delays for very large updateInterval values", () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    vi.setSystemTime(new Date("2026-12-22T12:00:00Z"))
    const setTimeoutSpy = vi.spyOn(window, "setTimeout")

    const { unmount } = render(
      <RelativeTime
        date="2026-12-22T12:00:00Z"
        locale="en-US"
        updateInterval={3_000_000_000}
      />
    )

    expect(setTimeoutSpy).toHaveBeenCalledWith(
      expect.any(Function),
      2_147_483_647
    )

    act(() => {
      vi.advanceTimersByTime(2_147_483_647)
    })

    expect(setTimeoutSpy).toHaveBeenCalledWith(
      expect.any(Function),
      3_000_000_000 - 2_147_483_647
    )
    unmount()
    setTimeoutSpy.mockRestore()
  })

  it("renders deterministic UTC absolute time during SSR", () => {
    const html = renderToString(<RelativeTime date="2026-12-22T09:30:00Z" />)
    expect(html).toContain('dateTime="2026-12-22T09:30:00.000Z"')
    expect(html).toContain("Dec 22, 2026, 9:30 AM")
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(
      <RelativeTime date="2026-12-22T12:00:00Z" locale="en-US" />
    )
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
