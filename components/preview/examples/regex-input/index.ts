import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "default",
    title: "Default",
    description:
      "Pattern input with flag toggles, live match highlight, and count badge.",
  },
  {
    id: "capture-groups",
    title: "Capture groups",
    description: "Inspect named capture groups per match.",
  },
  {
    id: "log-filter",
    title: "Log filter",
    description:
      "Match severity levels and extract messages from real-world server logs.",
  },
]
