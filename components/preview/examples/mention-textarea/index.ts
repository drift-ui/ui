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
    id: "mention-color",
    title: "Mention color",
    description:
      "mentionClassName styles each mention, here in a chart token, while the textarea keeps its caret, selection and string value.",
  },
  {
    id: "custom-trigger",
    title: "Any trigger character",
    description:
      "triggers takes any character as a key, so / can open a command list.",
  },
]
