import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "controlled",
    title: "Controlled",
    description:
      "The value is the template string itself, so any template engine can render it. This one fills in sample values with a regular expression.",
  },
  {
    id: "unknown-variables",
    title: "Unknown variables",
    description:
      "Variables that are not in the list get a wavy underline. findUnknownVariables returns their names, so a form can block saving until they are fixed.",
  },
]
