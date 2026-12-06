"use client"

import * as React from "react"

import {
  VersionHistory,
  type VersionEntry,
} from "@/registry/default/ui/version-history"

const INITIAL_VERSIONS: VersionEntry[] = [
  {
    id: "v4",
    name: "Production release",
    timestamp: "2026-11-28T15:40:00Z",
    author: { name: "Noor Haddad" },
    description: "Enabled rate limiting and strict CORS headers.",
    current: true,
    content: [
      "service: api-gateway",
      "replicas: 4",
      "timeoutMs: 3000",
      "rateLimitPerMin: 120",
      "corsStrict: true",
      "logLevel: info",
    ].join("\n"),
  },
  {
    id: "v3",
    name: "Staging soak",
    timestamp: "2026-11-28T12:15:00Z",
    author: { name: "Tomasz Wierzba" },
    description: "Raised replica count from 2 to 4 after load test.",
    content: [
      "service: api-gateway",
      "replicas: 4",
      "timeoutMs: 3000",
      "rateLimitPerMin: 60",
      "corsStrict: false",
      "logLevel: info",
    ].join("\n"),
  },
  {
    id: "v2",
    timestamp: "2026-11-27T18:05:00Z",
    author: { name: "Maya Patel" },
    description: "Lowered request timeout to 3s and switched to info logs.",
    content: [
      "service: api-gateway",
      "replicas: 2",
      "timeoutMs: 3000",
      "rateLimitPerMin: 60",
      "corsStrict: false",
      "logLevel: info",
    ].join("\n"),
  },
  {
    id: "v1",
    name: "Initial draft",
    timestamp: "2026-11-26T09:30:00Z",
    author: { name: "Noor Haddad" },
    content: [
      "service: api-gateway",
      "replicas: 2",
      "timeoutMs: 5000",
      "corsStrict: false",
      "logLevel: debug",
    ].join("\n"),
  },
]

export function VersionHistoryPreview() {
  const [versions, setVersions] =
    React.useState<VersionEntry[]>(INITIAL_VERSIONS)
  const [restoredLabel, setRestoredLabel] = React.useState<string | null>(null)

  function handleRestore(version: VersionEntry) {
    const label = version.name ?? version.id
    setRestoredLabel(label)
    setVersions((prev) => {
      const nextId = `v${prev.length + 1}`
      return [
        {
          id: nextId,
          name: `Restored from ${label}`,
          timestamp: new Date("2026-11-28T16:00:00Z"),
          author: version.author,
          content: version.content,
          current: true,
        },
        ...prev.map((item) => ({ ...item, current: false })),
      ]
    })
  }

  return (
    <div className="flex w-full max-w-4xl flex-col gap-2">
      <VersionHistory
        versions={versions}
        timeZone="UTC"
        onRestore={handleRestore}
      />
      {restoredLabel && (
        <p className="text-xs text-muted-foreground">
          Restored:{" "}
          <span className="font-medium text-foreground">{restoredLabel}</span>
        </p>
      )}
    </div>
  )
}
