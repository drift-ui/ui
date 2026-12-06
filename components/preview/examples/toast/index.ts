import type { ComponentExample } from "@/lib/component-docs"

export const examples: ComponentExample[] = [
  {
    id: "undo",
    title: "Undo instead of confirm",
    description:
      "Archive or delete a conversation and it leaves the list at once. The real action waits in onCommit, which runs when the toast times out, is swiped away or closed, or the page unloads. Send that request with fetch keepalive: true or navigator.sendBeacon so it still arrives when the tab is closing. Undo, or ⌘Z on a Mac and Ctrl+Z elsewhere, restores it, and onCommit never runs. Hover or focus the toasts to pause the countdown.",
  },
  {
    id: "types",
    title: "Types and actions",
    description:
      "Each type gets its own icon color from the theme. Errors are announced assertively, and an action gives the reader something to do next.",
  },
  {
    id: "promise",
    title: "Follow a promise",
    description:
      "One toast moves from loading to success or error as the promise settles. The production deploy fails on purpose.",
  },
  {
    id: "progress",
    title: "Upload progress",
    description:
      "toast.progress shows a determinate bar and stays up until you replace it. Call it again with the same id to move the bar, then swap in a success toast with that id.",
  },
  {
    id: "merge",
    title: "Merge repeated toasts",
    description:
      "Toasts that share an id (a key on Base UI) merge into one with a count, and the timer restarts on every repeat.",
  },
  {
    id: "reading-time",
    title: "Time to read",
    description:
      "Without a duration, a toast stays up longer the more text it has and never less than the Toaster default, so a long error does not vanish mid-sentence.",
  },
  {
    id: "inbox",
    title: "Keep it in the inbox",
    description:
      "Toasts with persist land in the notification inbox when they close. onToastPersist hands you an InboxNotification to add to the list.",
  },
]
