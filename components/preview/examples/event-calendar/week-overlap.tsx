"use client"

import * as React from "react"

import {
  EventCalendar,
  type CalendarEvent,
} from "@/registry/default/ui/event-calendar"

const WEEK_ANCHOR = new Date("2026-11-11T14:00:00Z")

const WEEK_EVENTS: CalendarEvent[] = [
  {
    id: "offsite",
    title: "Team offsite",
    start: new Date("2026-11-09T05:00:00Z"),
    end: new Date("2026-11-11T05:00:00Z"),
    allDay: true,
    color: "chart-2",
  },
  {
    id: "standup",
    title: "Engineering standup",
    start: new Date("2026-11-11T14:00:00Z"),
    end: new Date("2026-11-11T16:00:00Z"),
    color: "primary",
  },
  {
    id: "triage",
    title: "Customer triage",
    start: new Date("2026-11-11T14:30:00Z"),
    end: new Date("2026-11-11T15:30:00Z"),
    color: "chart-1",
  },
  {
    id: "docs-sync",
    title: "Docs sync",
    start: new Date("2026-11-11T15:30:00Z"),
    end: new Date("2026-11-11T16:30:00Z"),
    color: "chart-4",
  },
  {
    id: "oncall",
    title: "Overnight on-call",
    start: new Date("2026-11-13T03:00:00Z"),
    end: new Date("2026-11-13T08:00:00Z"),
    color: "warning",
  },
]

export function EventCalendarWeekOverlapPreview() {
  const [selectedTitle, setSelectedTitle] = React.useState<string | null>(null)

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <EventCalendar
        events={WEEK_EVENTS}
        defaultView="week"
        defaultDate={WEEK_ANCHOR}
        weekStartsOn={1}
        timeZone="America/New_York"
        onEventClick={(event) => setSelectedTitle(event.title)}
      />
      {selectedTitle && (
        <p className="text-xs text-muted-foreground">
          Selected:{" "}
          <span className="font-medium text-foreground">{selectedTitle}</span>
        </p>
      )}
    </div>
  )
}
