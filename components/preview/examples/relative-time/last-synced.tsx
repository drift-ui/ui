"use client"

import * as React from "react"

import { Button } from "@/registry/default/ui/button"
import { RelativeTime } from "@/registry/default/ui/relative-time"

function subscribeToNothing() {
  return () => {}
}

export function RelativeTimeLastSyncedPreview() {
  const [syncedAt, setSyncedAt] = React.useState(() => Date.now())
  const isHydrated = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )

  return (
    <div className="flex w-full max-w-sm items-center justify-between gap-4 rounded-card border bg-card p-card text-sm shadow-card">
      <div className="flex min-w-0 flex-col gap-1">
        <p className="font-medium text-foreground">Customer analytics</p>
        <p className="text-muted-foreground">
          Last synced{" "}
          {isHydrated ? (
            <RelativeTime
              date={syncedAt}
              updateInterval={1000}
              numeric="always"
              locale="en-US"
            />
          ) : (
            "just now"
          )}
        </p>
      </div>
      <Button type="button" size="sm" onClick={() => setSyncedAt(Date.now())}>
        Sync now
      </Button>
    </div>
  )
}
