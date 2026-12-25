"use client"

import * as React from "react"

import {
  formatAbsoluteTime,
  formatRelativeTime,
  resolveUpdateInterval,
  toRelativeDate,
  type RelativeTimeInput,
} from "@/registry/default/lib/relative-time-utils"
import { cn } from "@/registry/default/lib/utils"

export type { RelativeTimeInput }

const MAX_TIMER_DELAY_MS = 2_147_483_647

function subscribeToNothing() {
  return () => {}
}

export interface RelativeTimeProps extends Omit<
  React.ComponentProps<"time">,
  "dateTime" | "children"
> {
  date: RelativeTimeInput
  locale?: string
  timeZone?: string
  updateInterval?: number
  numeric?: Intl.RelativeTimeFormatNumeric
}

function RelativeTime({
  date,
  locale,
  timeZone,
  updateInterval,
  numeric = "auto",
  title,
  className,
  ...props
}: RelativeTimeProps) {
  const isHydrated = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )

  const parsed = React.useMemo(() => toRelativeDate(date), [date])
  const parsedTime = parsed?.getTime() ?? null

  const [nowMs, setNowMs] = React.useState(() => Date.now())

  const intervalMs = React.useMemo(() => {
    if (parsedTime === null) return null
    return resolveUpdateInterval(
      new Date(parsedTime),
      new Date(nowMs),
      updateInterval
    )
  }, [parsedTime, nowMs, updateInterval])

  React.useEffect(() => {
    if (!isHydrated || intervalMs === null) return

    let timeoutId: number | undefined
    const schedule = (remaining: number) => {
      const delay = Math.min(remaining, MAX_TIMER_DELAY_MS)
      timeoutId = window.setTimeout(() => {
        const nextRemaining = remaining - delay
        if (nextRemaining > 0) {
          schedule(nextRemaining)
          return
        }
        setNowMs(Date.now())
        schedule(intervalMs)
      }, delay)
    }

    schedule(intervalMs)
    return () => {
      if (timeoutId !== undefined) {
        window.clearTimeout(timeoutId)
      }
    }
  }, [isHydrated, intervalMs])

  if (parsed === null) {
    return (
      <time
        data-slot="relative-time"
        title={title}
        className={cn("tabular-nums", className)}
        {...props}
      >
        —
      </time>
    )
  }

  const effectiveLocale = isHydrated ? locale : (locale ?? "en-US")
  const effectiveTimeZone = isHydrated ? timeZone : (timeZone ?? "UTC")
  const absoluteLabel = formatAbsoluteTime(
    parsed,
    effectiveLocale,
    effectiveTimeZone
  )
  const displayLabel = isHydrated
    ? formatRelativeTime(parsed, new Date(nowMs), locale, numeric)
    : absoluteLabel

  return (
    <time
      data-slot="relative-time"
      dateTime={parsed.toISOString()}
      title={title ?? absoluteLabel}
      suppressHydrationWarning
      className={cn("tabular-nums", className)}
      {...props}
    >
      {displayLabel}
    </time>
  )
}

export { RelativeTime }
