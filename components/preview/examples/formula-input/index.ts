import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "custom-functions",
    title: "Your own functions",
    description:
      "Add to defaultFunctions, or replace it. Each function declares its parameters and what it returns, and autocomplete, argument hints and type checking follow from that. Fields with spaces in their name are written in braces.",
  },
  {
    id: "syntax-tree",
    title: "What it parses",
    description:
      "onParse returns the syntax tree, the errors and the result type, so your app can evaluate or store it. The tree is still there when the formula has an error.",
  },
]
