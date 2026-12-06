import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "default-filters",
    title: "Starting filters",
    description:
      "defaultValue opens with filters applied, for saved views. Each filter is { id, fieldId, operator, value }.",
  },
  {
    id: "controlled",
    title: "Controlled",
    description:
      "value and onValueChange give you the filters as data to store in the URL or send to an API.",
  },
  {
    id: "groups",
    title: "Nested AND/OR groups",
    description:
      "FilterGroup supports nested groups of conditions with conjunction switching between AND and OR.",
  },
  {
    id: "date-and-multi",
    title: "Date ranges and multi-select",
    description:
      "Date fields support before, after, and between using Calendar. Select fields support is any of and is none of.",
  },
  {
    id: "url-state",
    title: "URL serialization",
    description:
      "serializeFilters and parseFilters provide human-readable, URL-safe round-tripping for search parameters.",
  },
]
