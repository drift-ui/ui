import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "on-complete",
    title: "Remember completion",
    description:
      "onComplete runs after Finish on the last step, so you can record that someone has seen the tour.",
  },
  {
    id: "controlled-step",
    title: "Controlled step",
    description:
      "step and onStepChange tell you where someone is, for analytics or to change the page as the tour moves.",
  },
]
