"use client"

import { MentionTextarea } from "@/registry/default/ui/mention-textarea"

const TRIGGERS = {
  "@": [
    { value: "amara", label: "Amara Osei", description: "On call" },
    { value: "lukas", label: "Lukas Brandt", description: "Payments" },
    { value: "priya", label: "Priya Raman", description: "Support lead" },
  ],
  "#": [
    { value: "incident-482", label: "incident-482" },
    { value: "payments", label: "payments" },
  ],
}

export function MentionTextareaMentionColorPreview() {
  return (
    <div className="w-full max-w-md">
      <MentionTextarea
        aria-label="Handoff note"
        triggers={TRIGGERS}
        defaultValue="Handing #incident-482 to @amara for the night. Refunds are queued, @lukas will confirm the retry job in #payments before 9:00."
        mentionClassName="bg-chart-2/15 text-chart-2"
      />
    </div>
  )
}
