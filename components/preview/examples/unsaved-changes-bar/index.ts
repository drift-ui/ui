import { UnsavedChangesBarNextjsPreview } from "@/components/preview/examples/unsaved-changes-bar/nextjs-navigation"
import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "nextjs-navigation",
    title: "Guarding Next.js App Router navigation",
    description:
      "Intercept Link clicks while dirty to prompt before navigating away, while UnsavedChangesBar handles browser tab closes via beforeunload.",
    Preview: UnsavedChangesBarNextjsPreview,
  },
]
