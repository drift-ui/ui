import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "controlled",
    title: "Controlled with async saves",
    description:
      "Own the comments array and return a promise from onReply, onEdit or onDelete. The thread waits for it and keeps the draft if it rejects.",
  },
  {
    id: "resolved",
    title: "Resolved thread",
    description:
      "A resolved thread collapses to a summary row with Show thread and Reopen.",
  },
  {
    id: "read-only",
    title: "Read-only",
    description:
      "Leave out currentUser to show the thread without a composer, actions or reaction toggles.",
  },
]
