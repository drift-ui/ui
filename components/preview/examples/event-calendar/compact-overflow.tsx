"use client"

import * as React from "react"

import {
  EventCalendar,
  type CalendarEvent,
} from "@/registry/default/ui/event-calendar"

const MONTH_ANCHOR = new Date(2026, 10, 18)

const MONTH_EVENTS: CalendarEvent[] = [
  {
    id: "freeze",
    title: "Release freeze",
    start: new Date(2026, 10, 14, 0, 0),
    end: new Date(2026, 10, 19, 0, 0),
    allDay: true,
    color: "chart-5",
  },
  {
    id: "retro",
    title: "Sprint retro",
    start: new Date(2026, 10, 18, 10, 0),
    end: new Date(2026, 10, 18, 11, 0),
    color: "primary",
  },
  {
    id: "sec-audit",
    title: "Security audit",
    start: new Date(2026, 10, 18, 13, 0),
    end: new Date(2026, 10, 18, 14, 30),
    color: "destructive",
  },
  {
    id: "launch-sync",
    title: "Launch readiness",
    start: new Date(2026, 10, 18, 15, 0),
    end: new Date(2026, 10, 18, 16, 0),
    color: "chart-2",
  },
]

export function EventCalendarCompactOverflowPreview() {
  const [clickedEvent, setClickedEvent] = React.useState<string | null>(null)

  return (
    <div className="flex w-full max-w-4xl flex-col gap-3">
      <EventCalendar
        events={MONTH_EVENTS}
        defaultView="month"
        defaultDate={MONTH_ANCHOR}
        maxEventsPerDay={2}
        onEventClick={(event) => setClickedEvent(event.title)}
      />
      {clickedEvent && (
        <p className="text-xs text-muted-foreground">
          Opened event:{" "}
          <span className="font-medium text-foreground">{clickedEvent}</span>
        </p>
      )}
    </div>
  )
}
