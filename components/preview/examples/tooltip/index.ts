import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "disabled",
    title: "Explain a disabled action",
    description:
      "A disabled button gets no pointer or focus events, so the trigger is a focusable span around it. The tooltip says why the action is unavailable, and the span gives screen readers the same reason.",
  },
]
