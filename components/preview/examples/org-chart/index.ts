import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "compact",
    title: "Stacked teams",
    description:
      "compact stacks two or more neighboring reports who manage nobody in a column, so wide teams stay narrow. Switch it off to compare.",
  },
  {
    id: "accounts",
    title: "Accounts with different card sizes",
    description:
      "nodeSize takes a function, so a parent company can have a taller card than its subsidiaries. The expanded list is controlled, and the buttons above the chart open and close every level.",
  },
  {
    id: "large",
    title: "5,000 people",
    description:
      "Only the cards near the viewport are in the DOM. Search for an employee number such as 4321 and press Enter: the managers above open and the chart moves to the match.",
  },
]
