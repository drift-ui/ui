import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "validate",
    title: "Validation",
    description:
      "Return false from validate to reject a tag. Here only email addresses are accepted.",
  },
  {
    id: "add-on-blur",
    title: "Add on blur",
    description:
      "addOnBlur keeps what was typed when focus leaves the field, so a half entered tag is not lost on submit.",
  },
  {
    id: "duplicates",
    title: "Allow duplicates",
    description:
      "Tags are unique by default. allowDuplicates accepts repeats, which helps when order matters, such as a list of pipeline steps.",
  },
]
