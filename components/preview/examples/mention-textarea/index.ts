import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "controlled",
    title: "Controlled",
    description:
      "value is plain text with the trigger and value inserted, so reading mentions back is one regular expression.",
  },
  {
    id: "async-search",
    title: "Search as you type",
    description:
      "Pass a function instead of a list and it is called with the query and an AbortSignal. Older requests are aborted, so a slow answer never replaces a newer one. Type @fail to see the error state.",
  },
  {
    id: "custom-trigger",
    title: "Any trigger character",
    description:
      "triggers takes any character as a key, so / can open a command list.",
  },
]
