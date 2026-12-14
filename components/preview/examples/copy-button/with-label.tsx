"use client"

import * as React from "react"

import { CopyButton } from "@/registry/default/ui/copy-button"

export function CopyButtonWithLabelPreview() {
  const [status, setStatus] = React.useState("Nothing copied yet")

  return (
    <div className="grid justify-items-start gap-2">
      <CopyButton
        value="sk_live_51Mz8Qk2xPa1b2"
        variant="outline"
        size="sm"
        onCopy={() => setStatus("Key copied")}
        onError={() => setStatus("Could not reach the clipboard")}
      >
        Copy key
      </CopyButton>
      <p className="text-sm text-muted-foreground">{status}</p>
    </div>
  )
}
