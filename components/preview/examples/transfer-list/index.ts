import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "render-item",
    title: "Custom rows",
    description:
      "renderItem replaces the row's content, here adding a role badge beside the name.",
  },
  {
    id: "no-select-all",
    title: "Without select all",
    description:
      "showSelectAll={false} removes the header checkboxes, for lists where moving everything at once is a mistake.",
  },
  {
    id: "disabled",
    title: "Disabled",
    description:
      "disabled locks both panels and the move buttons, for people who can see the setting but not change it.",
  },
]
