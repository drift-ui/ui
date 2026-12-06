"use client"

import * as React from "react"

import {
  VersionHistory,
  type VersionEntry,
} from "@/registry/default/ui/version-history"

const PROMPT_VERSIONS: VersionEntry[] = [
  {
    id: "p3",
    name: "v3 · Concise JSON",
    timestamp: "2026-11-29T11:20:00Z",
    author: { name: "Elena Rostova" },
    current: true,
  },
  {
    id: "p2",
    name: "v2 · Added citations",
    timestamp: "2026-11-28T16:45:00Z",
    author: { name: "Marcus Chen" },
  },
  {
    id: "p1",
    name: "v1 · Baseline",
    timestamp: "2026-11-27T10:00:00Z",
    author: { name: "Elena Rostova" },
  },
]

const REMOTE_BODIES: Record<string, string> = {
  p3: [
    "You are a support triage assistant.",
    "Return valid JSON with keys: category, priority, summary.",
    "Keep summary under 25 words.",
  ].join("\n"),
  p2: [
    "You are a support triage assistant.",
    "Return JSON with keys: category, priority, summary, sources.",
    "Always include at least one source citation.",
  ].join("\n"),
  p1: [
    "You are a helpful support assistant.",
    "Summarize the ticket and suggest a priority.",
  ].join("\n"),
}

export function VersionHistoryAsyncFetchPreview() {
  const fetchContent = React.useCallback(async (version: VersionEntry) => {
    await new Promise((resolve) => setTimeout(resolve, 120))
    return REMOTE_BODIES[version.id] ?? ""
  }, [])

  return (
    <VersionHistory
      versions={PROMPT_VERSIONS}
      getContent={fetchContent}
      defaultDiffMode="split"
      timeZone="UTC"
      className="max-w-4xl"
    />
  )
}
