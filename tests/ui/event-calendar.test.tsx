import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { describe, expect, it, vi } from "vitest"

import {
  EventCalendar,
  type CalendarEvent,
} from "@/registry/default/ui/event-calendar"

const ANCHOR_DATE = new Date("2026-11-12T12:00:00Z")

const EVENTS: CalendarEvent[] = [
  {
    id: "sprint",
    title: "Sprint launch",
    start: new Date("2026-11-09T00:00:00Z"),
    end: new Date("2026-11-12T00:00:00Z"),
    allDay: true,
    color: "chart-2",
  },
  {
    id: "standup",
    title: "Team standup",
    start: new Date("2026-11-12T09:00:00Z"),
    end: new Date("2026-11-12T10:30:00Z"),
    color: "primary",
  },
  {
    id: "overlap",
    title: "Design sync",
    start: new Date("2026-11-12T09:30:00Z"),
    end: new Date("2026-11-12T11:00:00Z"),
    color: "chart-1",
  },
  {
    id: "triage",
    title: "Bug triage",
    start: new Date("2026-11-12T13:00:00Z"),
    end: new Date("2026-11-12T14:00:00Z"),
    color: "warning",
  },
  {
    id: "deploy",
    title: "Prod deploy",
    start: new Date("2026-11-12T15:00:00Z"),
    end: new Date("2026-11-12T16:00:00Z"),
    color: "destructive",
  },
]

describe("EventCalendar", () => {
  it("renders month grid with WAI-ARIA roles, spanning multi-day bar, and +N more popover", async () => {
    const user = userEvent.setup()
    const onEventClick = vi.fn()
    const onSlotSelect = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        locale="en-US"
        maxEventsPerDay={2}
        onEventClick={onEventClick}
        onSlotSelect={onSlotSelect}
      />
    )

    expect(
      screen.getByRole("grid", { name: "Event calendar" })
    ).toBeInTheDocument()
    expect(screen.getByText("November 2026")).toBeInTheDocument()

    // Multi-day event spans 3 columns across Mon..Wed
    const sprintBtn = screen.getByRole("button", { name: /Sprint launch/ })
    expect(sprintBtn.closest('[role="gridcell"]')).toHaveAttribute(
      "aria-colspan",
      "3"
    )

    await user.click(sprintBtn)
    expect(onEventClick).toHaveBeenCalledTimes(1)
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "sprint" })
    )
    expect(onSlotSelect).not.toHaveBeenCalled()

    // Nov 12 has 4 events with maxEventsPerDay=2 -> "+2 more"
    const moreTrigger = screen.getByRole("button", {
      name: "Show 2 more events for 2026-11-12",
    })
    expect(moreTrigger).toHaveTextContent("+2 more")
    await user.click(moreTrigger)

    const prodDeployInPopover = screen.getByRole("button", {
      name: /Prod deploy/,
    })
    await user.click(prodDeployInPopover)
    expect(onEventClick).toHaveBeenCalledTimes(2)
    expect(onEventClick).toHaveBeenLastCalledWith(
      expect.objectContaining({ id: "deploy" })
    )

    // Clicking an empty day cell triggers onSlotSelect
    const emptyCell = document.querySelector<HTMLElement>(
      '[data-day-key="2026-11-20"]'
    )!
    await user.click(emptyCell)
    expect(onSlotSelect).toHaveBeenCalledTimes(1)
    expect(onSlotSelect).toHaveBeenCalledWith(
      expect.objectContaining({ allDay: true })
    )
  })

  it("switches views, navigates months and weeks, and supports controlled props", async () => {
    const user = userEvent.setup()
    const onViewChange = vi.fn()
    const onDateChange = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        locale="en-US"
        onViewChange={onViewChange}
        onDateChange={onDateChange}
      />
    )

    await user.click(screen.getByRole("button", { name: "Next month" }))
    expect(screen.getByText("December 2026")).toBeInTheDocument()
    expect(onDateChange).toHaveBeenCalledTimes(1)

    await user.click(screen.getByRole("button", { name: "Previous month" }))
    expect(screen.getByText("November 2026")).toBeInTheDocument()

    const expectedCurrentMonth = new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date())

    await user.click(screen.getByRole("button", { name: "Today" }))
    expect(onDateChange).toHaveBeenCalledTimes(3)
    expect(screen.getByText(expectedCurrentMonth)).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Week" }))
    expect(onViewChange).toHaveBeenCalledWith("week")
    expect(screen.getByRole("button", { name: "Week" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
  })

  it("renders week view with all-day band, side-by-side overlapping timed events, and slot clicks", async () => {
    const user = userEvent.setup()
    const onEventClick = vi.fn()
    const onSlotSelect = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        view="week"
        defaultDate={ANCHOR_DATE}
        weekStartsOn={1}
        timeZone="UTC"
        locale="en-US"
        hourCycle={24}
        onEventClick={onEventClick}
        onSlotSelect={onSlotSelect}
      />
    )

    const headers = screen.getAllByRole("columnheader")
    expect(headers[1]).toHaveTextContent("Mon")

    expect(
      screen.getByRole("rowheader", { name: "All day" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: /Sprint launch/ })
    ).toBeInTheDocument()

    // Overlapping events sit side-by-side (left: 0% vs left: 50%)
    const standupBtn = document.querySelector<HTMLElement>(
      '[data-event-id="standup"]'
    )!
    const overlapBtn = document.querySelector<HTMLElement>(
      '[data-event-id="overlap"]'
    )!
    expect(standupBtn.style.left).toBe("0%")
    expect(overlapBtn.style.left).toBe("50%")

    await user.click(overlapBtn)
    expect(onEventClick).toHaveBeenCalledTimes(1)
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "overlap" })
    )

    const slot = document.querySelector<HTMLElement>(
      '[data-week-slot="2026-11-12-10"]'
    )!
    await user.click(slot)
    expect(onSlotSelect).toHaveBeenCalledTimes(1)
    const arg = onSlotSelect.mock.calls[0][0]
    expect(arg.start.toISOString()).toBe("2026-11-12T10:00:00.000Z")
    expect(arg.end.toISOString()).toBe("2026-11-12T11:00:00.000Z")
  })

  it("navigates month grid with arrow keys, Home, End, PageUp, PageDown, Enter, and Space", async () => {
    const user = userEvent.setup()
    const onSlotSelect = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        locale="en-US"
        onSlotSelect={onSlotSelect}
      />
    )

    const initialCell = document.querySelector<HTMLElement>(
      '[data-day-key="2026-11-12"]'
    )!
    initialCell.focus()
    expect(initialCell).toHaveFocus()

    await user.keyboard("{ArrowRight}")
    expect(document.querySelector('[data-day-key="2026-11-13"]')).toHaveFocus()

    await user.keyboard("{ArrowLeft}")
    expect(initialCell).toHaveFocus()

    await user.keyboard("{ArrowDown}")
    expect(document.querySelector('[data-day-key="2026-11-19"]')).toHaveFocus()

    await user.keyboard("{ArrowUp}")
    expect(initialCell).toHaveFocus()

    await user.keyboard("{Home}")
    expect(document.querySelector('[data-day-key="2026-11-08"]')).toHaveFocus()

    await user.keyboard("{End}")
    expect(document.querySelector('[data-day-key="2026-11-14"]')).toHaveFocus()

    await user.keyboard("{Enter}")
    expect(onSlotSelect).toHaveBeenCalledTimes(1)

    await user.keyboard("{PageDown}")
    expect(screen.getByText("December 2026")).toBeInTheDocument()
    expect(document.querySelector('[data-day-key="2026-12-14"]')).toHaveFocus()

    await user.keyboard("{PageUp}")
    expect(screen.getByText("November 2026")).toBeInTheDocument()

    await user.keyboard(" ")
    expect(onSlotSelect).toHaveBeenCalledTimes(2)
  })

  it("navigates week grid slots with arrow keys, Home, End, PageUp, PageDown, and Enter", async () => {
    const user = userEvent.setup()
    const onSlotSelect = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        view="week"
        defaultDate={ANCHOR_DATE}
        weekStartsOn={0}
        timeZone="UTC"
        locale="en-US"
        onSlotSelect={onSlotSelect}
      />
    )

    const startSlot = document.querySelector<HTMLElement>(
      '[data-week-slot="2026-11-12-8"]'
    )!
    startSlot.focus()
    expect(startSlot).toHaveFocus()

    await user.keyboard("{ArrowRight}")
    expect(
      document.querySelector('[data-week-slot="2026-11-13-8"]')
    ).toHaveFocus()

    await user.keyboard("{ArrowDown}")
    expect(
      document.querySelector('[data-week-slot="2026-11-13-9"]')
    ).toHaveFocus()

    await user.keyboard("{ArrowUp}")
    expect(
      document.querySelector('[data-week-slot="2026-11-13-8"]')
    ).toHaveFocus()

    await user.keyboard("{End}")
    expect(
      document.querySelector('[data-week-slot="2026-11-14-8"]')
    ).toHaveFocus()

    await user.keyboard("{ArrowRight}")
    // Crossing week boundary advances week and focuses Sunday Nov 15
    expect(
      document.querySelector('[data-week-slot="2026-11-15-8"]')
    ).toHaveFocus()

    // Move focus off Sunday first to ensure {Home} actually navigates
    await user.keyboard("{ArrowRight}")
    expect(
      document.querySelector('[data-week-slot="2026-11-16-8"]')
    ).toHaveFocus()

    await user.keyboard("{Home}")
    expect(
      document.querySelector('[data-week-slot="2026-11-15-8"]')
    ).toHaveFocus()

    await user.keyboard("{PageUp}")
    expect(
      document.querySelector('[data-week-slot="2026-11-08-8"]')
    ).toHaveFocus()

    await user.keyboard("{PageDown}")
    expect(
      document.querySelector('[data-week-slot="2026-11-15-8"]')
    ).toHaveFocus()

    await user.keyboard("{ArrowLeft}")
    expect(
      document.querySelector('[data-week-slot="2026-11-14-8"]')
    ).toHaveFocus()

    await user.keyboard("{Enter}")
    expect(onSlotSelect).toHaveBeenCalledTimes(1)

    await user.keyboard(" ")
    expect(onSlotSelect).toHaveBeenCalledTimes(2)

    await user.click(screen.getByRole("button", { name: "Previous week" }))
    expect(
      document.querySelector('[data-week-slot="2026-11-07-8"]')
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Next week" }))
    expect(
      document.querySelector('[data-week-slot="2026-11-14-8"]')
    ).toBeInTheDocument()
  })

  it("respects timeZone day boundaries and forwards className/props", () => {
    // 2026-11-12T03:00Z is Nov 11 at 10 PM in America/New_York
    render(
      <EventCalendar
        events={[
          {
            id: "tz-event",
            title: "Late evening call",
            start: new Date("2026-11-12T03:00:00Z"),
            end: new Date("2026-11-12T04:00:00Z"),
          },
        ]}
        defaultDate={ANCHOR_DATE}
        timeZone="America/New_York"
        locale="en-US"
        className="custom-calendar-class"
        data-testid="calendar-root"
      />
    )

    expect(screen.getByTestId("calendar-root")).toHaveClass(
      "custom-calendar-class"
    )
    const nov11Row = document
      .querySelector<HTMLElement>('[data-day-key="2026-11-11"]')!
      .closest<HTMLElement>('[role="rowgroup"]')!
    expect(
      within(nov11Row).getByRole("button", { name: /Late evening call/ })
    ).toBeInTheDocument()
  })

  it("passes axe accessibility checks in month and week views", async () => {
    const { container, rerender } = render(
      <EventCalendar
        events={EVENTS}
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        locale="en-US"
      />
    )
    const monthResults = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(monthResults.violations).toEqual([])

    rerender(
      <EventCalendar
        events={EVENTS}
        view="week"
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        locale="en-US"
      />
    )
    const weekResults = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(weekResults.violations).toEqual([])
  })

  it("respects explicit today prop for highlighting and Today navigation without aria-selected", async () => {
    const user = userEvent.setup()
    const onDateChange = vi.fn()
    const customToday = new Date("2027-04-14T12:00:00Z")

    render(
      <EventCalendar
        defaultDate={new Date("2026-11-12T12:00:00Z")}
        today={customToday}
        timeZone="UTC"
        onDateChange={onDateChange}
      />
    )

    const cell = document.querySelector('[data-day-key="2026-11-12"]')
    expect(cell).not.toHaveAttribute("aria-selected")

    await user.click(screen.getByRole("button", { name: "Today" }))
    expect(screen.getByText("April 2027")).toBeInTheDocument()
    expect(
      document.querySelector('[data-day-key="2027-04-14"]')
    ).toHaveAttribute("aria-current", "date")
    expect(
      document.querySelector('[data-day-key="2027-04-14"]')
    ).not.toHaveAttribute("aria-selected")
  })

  it("handles month view event bar clicks and slot selections", async () => {
    const user = userEvent.setup()
    const onEventClick = vi.fn()
    const onSlotSelect = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        onEventClick={onEventClick}
        onSlotSelect={onSlotSelect}
      />
    )

    await user.click(screen.getByRole("button", { name: /Sprint launch/ }))
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "sprint" })
    )

    const emptyCell = document.querySelector<HTMLElement>(
      '[data-day-key="2026-11-20"]'
    )!
    await user.click(emptyCell)
    expect(onSlotSelect).toHaveBeenCalledWith(
      expect.objectContaining({ allDay: true })
    )
  })

  it("handles month view overflow popover interactions", async () => {
    const user = userEvent.setup()
    const onEventClick = vi.fn()

    render(
      <EventCalendar
        events={EVENTS}
        defaultDate={ANCHOR_DATE}
        timeZone="UTC"
        maxEventsPerDay={2}
        onEventClick={onEventClick}
      />
    )

    const moreBtn = screen.getByRole("button", {
      name: /Show \d+ more events? for 2026-11-12/,
    })
    await user.click(moreBtn)

    const dialog = screen.getByRole("dialog")
    expect(dialog).toBeInTheDocument()

    const item = within(dialog).getByRole("button", { name: /Standup/i })
    await user.click(item)
    expect(onEventClick).toHaveBeenCalledWith(
      expect.objectContaining({ id: "standup" })
    )
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
  })
})
