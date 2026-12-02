import { EventCalendarCompactOverflowPreview } from "@/components/preview/examples/event-calendar/compact-overflow"
import { EventCalendarWeekOverlapPreview } from "@/components/preview/examples/event-calendar/week-overlap"
import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "week-overlap",
    title: "Week view with overlapping events",
    description:
      "Render overlapping timed events side by side in columns alongside an all-day band in a specific time zone.",
    Preview: EventCalendarWeekOverlapPreview,
  },
  {
    id: "compact-overflow",
    title: "Multi-day spans and overflow popover",
    description:
      "Span multi-day events across week boundaries and collapse extra events on busy days into a popover.",
    Preview: EventCalendarCompactOverflowPreview,
  },
]
