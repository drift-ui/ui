import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "parsed-output",
    title: "What it parses",
    description:
      "On text and select fields, a comma list becomes is-any-of. On text fields, *text* becomes contains. On number and date fields, > and < compare, and a..b is a date range. Anything that is not a known key stays in the free text.",
  },
  {
    id: "with-filter-builder",
    title: "Next to a filter builder",
    description:
      "Both components use the Filter type, so they can share one filters array. Typing updates the chips, and editing a chip rewrites the query with formatQuery.",
  },
]
