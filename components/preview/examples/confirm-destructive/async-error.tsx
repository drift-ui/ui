"use client"

import * as React from "react"

import { Button } from "@/registry/default/ui/button"
import { ConfirmDestructive } from "@/registry/default/ui/confirm-destructive"

export function ConfirmDestructiveAsyncErrorPreview() {
  const [attempts, setAttempts] = React.useState(0)
  const [revoked, setRevoked] = React.useState(false)

  async function revokeApiKey() {
    await new Promise((resolve) => setTimeout(resolve, 250))
    setAttempts((count) => count + 1)
    if (attempts === 0) {
      throw new Error(
        "Could not revoke key: active webhook still depends on it."
      )
    }
    setRevoked(true)
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <ConfirmDestructive
        title="Revoke production key"
        description="Requests using prod_live_98a1 will immediately fail with 401."
        resourceName="prod_live_98a1"
        confirmLabel="Revoke key"
        pendingLabel="Revoking..."
        onConfirm={revokeApiKey}
      >
        <Button variant="destructive" disabled={revoked}>
          {revoked ? "Key revoked" : "Revoke API key"}
        </Button>
      </ConfirmDestructive>
      {revoked && (
        <p className="text-xs text-muted-foreground">
          API key prod_live_98a1 revoked.
        </p>
      )}
    </div>
  )
}
