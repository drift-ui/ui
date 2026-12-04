import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "basic",
    title: "Resource lookup",
    description:
      "Inspect a standard GET API call with response caching, headers, and formatted JSON body.",
  },
  {
    id: "webhook",
    title: "Webhook delivery",
    description:
      "Inspect incoming webhooks with custom signature verification headers and plain text responses.",
  },
  {
    id: "error",
    title: "Validation error",
    description:
      "Review client error responses with status badge color mapping and field error details.",
  },
]
