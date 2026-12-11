"use client"

import * as React from "react"

import { Input } from "@/registry/default/ui/input"
import { Label } from "@/registry/default/ui/label"
import { UnsavedChangesBar } from "@/registry/default/ui/unsaved-changes-bar"

interface ProfileState {
  displayName: string
  email: string
}

const INITIAL_PROFILE: ProfileState = {
  displayName: "Noor Haddad",
  email: "noor@acme.dev",
}

export function UnsavedChangesBarPreview() {
  const [saved, setSaved] = React.useState<ProfileState>(INITIAL_PROFILE)
  const [draft, setDraft] = React.useState<ProfileState>(INITIAL_PROFILE)
  const [saving, setSaving] = React.useState(false)

  const dirty =
    draft.displayName !== saved.displayName || draft.email !== saved.email

  function handleSave() {
    setSaving(true)
    window.setTimeout(() => {
      setSaved(draft)
      setSaving(false)
    }, 300)
  }

  function handleDiscard() {
    setDraft(saved)
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="unsaved-display-name">Display name</Label>
        <Input
          id="unsaved-display-name"
          value={draft.displayName}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, displayName: event.target.value }))
          }
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="unsaved-email">Email</Label>
        <Input
          id="unsaved-email"
          type="email"
          value={draft.email}
          onChange={(event) =>
            setDraft((prev) => ({ ...prev, email: event.target.value }))
          }
        />
      </div>
      <UnsavedChangesBar
        placement="container"
        dirty={dirty}
        saving={saving}
        onSave={handleSave}
        onDiscard={handleDiscard}
      />
    </div>
  )
}
