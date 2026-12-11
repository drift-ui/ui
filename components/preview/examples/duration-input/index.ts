import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "units",
    title: "Choose the units",
    description:
      "units sets which segments appear. Values stay in milliseconds whichever you pick.",
  },
  {
    id: "limits",
    title: "Limits and steps",
    description:
      "min and max clamp the total in milliseconds, and step sets how far arrow keys move a segment.",
  },
  {
    id: "form",
    title: "Forms",
    description: "name submits the milliseconds through a hidden input.",
  },
]
