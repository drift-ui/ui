"use client"

import * as React from "react"
import Link from "next/link"

import { Button } from "@/registry/default/ui/button"
import { Input } from "@/registry/default/ui/input"
import { Label } from "@/registry/default/ui/label"
import { UnsavedChangesBar } from "@/registry/default/ui/unsaved-changes-bar"

export function UnsavedChangesBarNextjsNavigationPreview() {
  const [savedTitle, setSavedTitle] = React.useState("Q4 Release Notes")
  const [title, setTitle] = React.useState(savedTitle)
  const [blockedHref, setBlockedHref] = React.useState<string | null>(null)
  const [navigatedHref, setNavigatedHref] = React.useState<string | null>(null)

  const dirty = title !== savedTitle

  function handleSave() {
    setSavedTitle(title)
    setBlockedHref(null)
    setNavigatedHref(null)
  }

  function handleDiscard() {
    setTitle(savedTitle)
    setBlockedHref(null)
    setNavigatedHref(null)
  }

  function handleLinkClick(
    event: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    if (
      !dirty ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      event.button !== 0
    ) {
      return
    }
    event.preventDefault()
    setBlockedHref(href)
  }

  return (
    <div className="relative mx-auto flex min-h-64 w-full max-w-md flex-col gap-4 pb-20">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Document editor</span>
        <Link
          href="/components"
          onClick={(event) => handleLinkClick(event, "/components")}
          className="font-medium text-foreground underline underline-offset-4"
        >
          Back to components
        </Link>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="nextjs-doc-title">Title</Label>
        <Input
          id="nextjs-doc-title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </div>

      {blockedHref && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-control border bg-muted/40 px-3 py-2 text-xs"
        >
          <span>Leave without saving changes?</span>
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setBlockedHref(null)}
            >
              Stay
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={() => {
                const target = blockedHref
                setBlockedHref(null)
                setTitle(savedTitle)
                setNavigatedHref(target)
              }}
            >
              Leave
            </Button>
          </div>
        </div>
      )}

      {navigatedHref && (
        <p className="text-xs text-muted-foreground">
          Navigated to{" "}
          <span className="font-mono text-foreground">{navigatedHref}</span>
        </p>
      )}

      <UnsavedChangesBar
        placement="container"
        dirty={dirty}
        onSave={handleSave}
        onDiscard={handleDiscard}
      />
    </div>
  )
}
