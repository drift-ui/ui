import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "binary",
    title: "Binary units",
    description:
      "BINARY_BYTE_UNITS steps by 1024, for operating system quantities.",
  },
  {
    id: "custom-units",
    title: "Your own units",
    description:
      "A unit is { id, label, factor }. min and max stay in the base unit, and step moves the number on screen.",
  },
  {
    id: "form",
    title: "Forms",
    description: "name submits the base value through a hidden input.",
  },
]
