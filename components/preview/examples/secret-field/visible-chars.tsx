"use client"

import { SecretField } from "@/registry/default/ui/secret-field"

const FIELDS = [
  {
    id: "api-key",
    label: "API key (visibleChars={6})",
    value: "example-api-key-7f3a9c",
    visibleChars: 6,
  },
  {
    id: "signing-secret",
    label: "Signing secret (default, 4)",
    value: "example-signing-secret-b2e4",
    visibleChars: undefined,
  },
  {
    id: "database-password",
    label: "Database password (visibleChars={0})",
    value: "example-database-password",
    visibleChars: 0,
  },
]

export function SecretFieldVisibleCharsPreview() {
  return (
    <div className="grid w-full max-w-sm gap-3">
      {FIELDS.map((field) => (
        <div key={field.id} className="grid gap-1.5">
          <span
            id={`visible-chars-${field.id}`}
            className="text-sm font-medium"
          >
            {field.label}
          </span>
          <SecretField
            aria-labelledby={`visible-chars-${field.id}`}
            value={field.value}
            visibleChars={field.visibleChars}
          />
        </div>
      ))}
    </div>
  )
}
