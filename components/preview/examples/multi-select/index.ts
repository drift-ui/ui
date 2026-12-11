import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "max-selected",
    title: "Selection limit",
    description:
      "maxSelected disables the remaining options once the limit is reached and hides Select all.",
  },
  {
    id: "controlled",
    title: "Controlled",
    description:
      "value holds the selected option values, ready to send to your API.",
  },
  {
    id: "visible-chips",
    title: "Collapse long selections",
    description:
      "maxVisibleChips keeps the field on one line and rolls the rest into a +N count.",
  },
]
