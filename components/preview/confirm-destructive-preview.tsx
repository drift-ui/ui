"use client"

import * as React from "react"

import { Button } from "@/registry/default/ui/button"
import { ConfirmDestructive } from "@/registry/default/ui/confirm-destructive"

export function ConfirmDestructivePreview() {
  const [deleted, setDeleted] = React.useState(false)

  async function deleteProject() {
    await new Promise((resolve) => setTimeout(resolve, 350))
    setDeleted(true)
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <ConfirmDestructive
        title="Delete project"
        description="This will permanently delete acme-prod, all deployments, and environment variables."
        resourceName="acme-prod"
        onConfirm={deleteProject}
      >
        <Button variant="destructive" disabled={deleted}>
          {deleted ? "Project deleted" : "Delete project"}
        </Button>
      </ConfirmDestructive>
      {deleted && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Project acme-prod deleted.</span>
          <button
            type="button"
            onClick={() => setDeleted(false)}
            className="font-medium text-foreground underline underline-offset-4"
          >
            Reset
          </button>
        </div>
      )}
    </div>
  )
}
