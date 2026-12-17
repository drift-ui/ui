import { MentionTextarea } from "@/registry/default/ui/mention-textarea"

const TRIGGERS = {
  "/": [
    { value: "assign", label: "Assign", description: "Give this to someone" },
    { value: "label", label: "Label", description: "Add a label" },
    { value: "close", label: "Close", description: "Close the issue" },
  ],
}

export function MentionTextareaCustomTriggerPreview() {
  return (
    <div className="w-full max-w-md">
      <MentionTextarea
        aria-label="Issue comment"
        placeholder="Type / for commands"
        triggers={TRIGGERS}
      />
    </div>
  )
}
