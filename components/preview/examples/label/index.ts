import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "required",
    title: "Required fields",
    description:
      "Mark the field required and hide the asterisk from screen readers, which announce required on their own.",
  },
  {
    id: "hint",
    title: "With a hint",
    description:
      "Connect helper text with aria-describedby so it is read with the field.",
  },
]
