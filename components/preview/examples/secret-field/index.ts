import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "reveal-all",
    title: "Reveal all",
    description:
      "Pass revealed and onRevealedChange to drive several fields from one button. Copy still gives the full value while a field is masked.",
  },
  {
    id: "visible-chars",
    title: "Visible characters",
    description:
      "visibleChars sets how many characters stay readable at the end of a masked secret: raise it to tell similar keys apart, or set it to 0 to hide the whole value.",
  },
]
