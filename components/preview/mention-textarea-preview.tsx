import { MentionTextarea } from "@/registry/default/ui/mention-textarea"

const MENTION_TRIGGERS = {
  "@": [
    { value: "noor", label: "Noor Haddad", description: "Platform" },
    { value: "kofi", label: "Kofi Mensah", description: "Design" },
    { value: "ilse", label: "Ilse Marchetti", description: "Support" },
    { value: "tomasz", label: "Tomasz Wierzba", description: "Billing" },
  ],
  "#": [
    { value: "incidents", label: "incidents" },
    { value: "releases", label: "releases" },
    { value: "design-review", label: "design-review" },
  ],
}

export function MentionTextareaPreview() {
  return (
    <>
      <div className="w-full max-w-md">
        <MentionTextarea
          aria-label="Comment"
          placeholder="Type @ to mention someone or # for a channel"
          triggers={MENTION_TRIGGERS}
        />
      </div>
    </>
  )
}
