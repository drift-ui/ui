import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "vertical",
    title: "Vertical",
    description:
      'orientation="vertical" stacks the steps, which leaves room for longer titles and fits a sidebar.',
  },
  {
    id: "free-navigation",
    title: "Free navigation",
    description:
      "Without linear, every step stays clickable, for settings people can fill in any order.",
  },
  {
    id: "custom-controls",
    title: "Custom controls",
    description:
      "useStepper reads and sets the step from any component inside Stepper, for a progress label or a jump back to the start.",
  },
]
