import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "with-icon",
    title: "With an icon",
    description:
      "Add a lucide icon as a child. The gap and icon size come from Button.",
  },
  {
    id: "sizes",
    title: "Sizes",
    description:
      "size takes sm, default, lg or icon. Give icon buttons an aria-label.",
  },
  {
    id: "loading",
    title: "Loading",
    description:
      "There is no loading prop. Disable the button and swap in a spinner while the work runs.",
  },
  {
    id: "as-link",
    title: "As a link",
    description:
      "asChild passes the button styles to your own link, so navigation stays an anchor. In Base UI the same thing is the render prop with nativeButton={false}.",
  },
]
