"use client"

import * as React from "react"

import {
  EventCalendar,
  type CalendarEvent,
} from "@/registry/default/ui/event-calendar"

const INITIAL_DATE = new Date(2026, 10, 12, 9, 0)

const INITIAL_EVENTS: CalendarEvent[] = [
  {
    id: "sprint-planning",
    title: "Q4 Sprint Launch",
    start: new Date(2026, 10, 9, 0, 0),
    end: new Date(2026, 10, 12, 0, 0),
    allDay: true,
    color: "chart-2",
  },
  {
    id: "design-critique",
    title: "Design critique",
    start: new Date(2026, 10, 12, 9, 0),
    end: new Date(2026, 10, 12, 10, 30),
    color: "primary",
  },
  {
    id: "api-review",
    title: "API contract review",
    start: new Date(2026, 10, 12, 9, 30),
    end: new Date(2026, 10, 12, 11, 0),
    color: "chart-1",
  },
  {
    id: "release-prep",
    title: "Release checklist",
    start: new Date(2026, 10, 12, 13, 0),
    end: new Date(2026, 10, 12, 14, 0),
    color: "warning",
  },
  {
    id: "oncall-handoff",
    title: "On-call handoff",
    start: new Date(2026, 10, 12, 16, 0),
    end: new Date(2026, 10, 12, 16, 45),
    color: "chart-4",
  },
  {
    id: "deploy-window",
    title: "Production deploy",
    start: new Date(2026, 10, 14, 14, 0),
    end: new Date(2026, 10, 14, 15, 30),
    color: "destructive",
  },
]

export function EventCalendarPreview() {
  const [events, setEvents] = React.useState<CalendarEvent[]>(INITIAL_EVENTS)
  const [status, setStatus] = React.useState<string>(
    "Click a day or time slot to schedule an event, or click an event to inspect it."
  )

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <EventCalendar
        events={events}
        defaultDate={INITIAL_DATE}
        onEventClick={(event) => setStatus(`Selected event: ${event.title}`)}
        onSlotSelect={({ start, end, allDay }) => {
          const nextId = `draft-${events.length + 1}`
          const title = `Team event ${events.length + 1}`
          setEvents((current) => [
            ...current,
            { id: nextId, title, start, end, allDay, color: "chart-3" },
          ])
          setStatus(`Added ${title}`)
        }}
      />
      <p className="text-xs text-muted-foreground">{status}</p>
    </div>
  )
}
