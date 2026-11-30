import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { EventCalendarPreview } from "@/components/preview/event-calendar-preview"
import { EventCalendarCompactOverflowPreview } from "@/components/preview/examples/event-calendar/compact-overflow"
import { EventCalendarWeekOverlapPreview } from "@/components/preview/examples/event-calendar/week-overlap"

describe("EventCalendar previews", () => {
  it("creates events on slot select and selects clicked events in EventCalendarPreview", async () => {
    const user = userEvent.setup()
    render(<EventCalendarPreview />)

    await user.click(screen.getByRole("button", { name: /Design critique/ }))
    expect(
      screen.getByText("Selected event: Design critique")
    ).toBeInTheDocument()

    const emptyDay = document.querySelector<HTMLElement>(
      '[data-day-key="2026-11-20"]'
    )!
    await user.click(emptyDay)
    expect(screen.getByText("Added Team event 7")).toBeInTheDocument()
  })

  it("tracks clicked event in EventCalendarWeekOverlapPreview", async () => {
    const user = userEvent.setup()
    render(<EventCalendarWeekOverlapPreview />)

    await user.click(screen.getByRole("button", { name: /Customer triage/ }))
    expect(screen.getByText("Selected:").closest("p")).toHaveTextContent(
      /^Selected: Customer triage$/
    )
  })

  it("opens overflow popover and selects event in EventCalendarCompactOverflowPreview", async () => {
    const user = userEvent.setup()
    render(<EventCalendarCompactOverflowPreview />)

    await user.click(
      screen.getByRole("button", {
        name: "Show 2 more events for 2026-11-18",
      })
    )
    await user.click(screen.getByRole("button", { name: /Launch readiness/ }))
    expect(screen.getByText("Opened event:").closest("p")).toHaveTextContent(
      /^Opened event: Launch readiness$/
    )
  })
})
