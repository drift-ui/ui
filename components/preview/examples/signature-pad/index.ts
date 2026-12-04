import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "png",
    title: "PNG export",
    description:
      'format="png" emits a transparent PNG data URL at twice the pad size instead of SVG markup.',
  },
  {
    id: "pen-color",
    title: "Pen color",
    description: "penColor accepts any CSS color, including theme variables.",
  },
  {
    id: "saved",
    title: "Saved signature",
    description:
      "A value the pad did not draw is shown as an image. Clear removes it so the signer can start again.",
  },
  {
    id: "disabled",
    title: "Disabled",
    description: "disabled dims the pad and ignores pointer input.",
  },
]
