"use client"

import { RelativeTime } from "@/registry/default/ui/relative-time"

const EVENTS = [
  {
    label: "Production deploy",
    actor: "Noor Haddad",
    date: "2026-12-22T16:48:00Z",
  },
  {
    label: "Schema migration",
    actor: "Tomasz Wierzba",
    date: "2026-12-22T14:20:00Z",
  },
  {
    label: "Audit log exported",
    actor: "Maya Patel",
    date: "2026-12-19T09:30:00Z",
  },
  {
    label: "Project created",
    actor: "Elena Rostova",
    date: "2026-11-28T09:30:00Z",
  },
] as const

export function RelativeTimePreview() {
  return (
    <ul className="w-full max-w-md divide-y rounded-box border bg-card text-sm">
      {EVENTS.map((event) => (
        <li
          key={event.label}
          className="flex items-center justify-between gap-4 px-3.5 py-2.5"
        >
          <div className="min-w-0">
            <p className="truncate font-medium text-foreground">
              {event.label}
            </p>
            <p className="truncate text-xs text-muted-foreground">
              {event.actor}
            </p>
          </div>
          <RelativeTime
            date={event.date}
            className="shrink-0 text-xs text-muted-foreground"
          />
        </li>
      ))}
    </ul>
  )
}
