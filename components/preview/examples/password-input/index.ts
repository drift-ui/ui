import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "sign-in",
    title: "Sign in",
    description:
      "For a returning user, skip the meter and set autoComplete to current-password so password managers fill it.",
  },
  {
    id: "custom-rules",
    title: "Your own rules",
    description:
      "getScore replaces the built-in scoring and labels replaces the words, one for each score from 0 to 4.",
  },
]
