import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "decimals",
    title: "Decimals",
    description:
      "step sets the increment and formatOptions the display, so a CPU limit reads 0.50 rather than 0.5.",
  },
  {
    id: "controlled",
    title: "Controlled",
    description:
      "The value is a number, or null when the field is empty, so you can tell blank from zero.",
  },
  {
    id: "form",
    title: "Forms",
    description:
      "name submits the raw number through a hidden input, whatever the display format.",
  },
]
