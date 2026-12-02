import { VersionHistoryAsyncFetchPreview } from "@/components/preview/examples/version-history/async-fetch"
import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "async-fetch",
    title: "Async content loading & split diff",
    description:
      "Fetch revision bodies lazily with getContent and view side-by-side diffs.",
    Preview: VersionHistoryAsyncFetchPreview,
  },
]
