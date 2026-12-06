import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "basic",
    title: "Basic activity calendar",
    description:
      "Display daily activity levels over six months with a Monday week start.",
  },
  {
    id: "interactive",
    title: "Interactive day selection",
    description:
      "Controlled day selection revealing detailed counts and intensity level in a callout.",
  },
  {
    id: "thresholds",
    title: "Custom thresholds & units",
    description:
      "Map discrete count bands to intensity levels with custom units and summary formatting.",
  },
  {
    id: "tooltip",
    title: "Custom tooltip formatting",
    description:
      "Render a rich floating tooltip with intensity badges and activity breakdown on hover and focus.",
  },
]
