import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "no-alpha",
    title: "Without opacity",
    description:
      "showAlpha={false} removes the opacity slider, so the value stays a six digit hex color.",
  },
  {
    id: "controlled",
    title: "Controlled",
    description:
      "Keep the hex in state with value and onValueChange to drive other parts of the screen.",
  },
  {
    id: "trigger",
    title: "Trigger style",
    description:
      "variant and size take the same values as Button and style the trigger.",
  },
]
