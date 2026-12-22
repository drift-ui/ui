"use client"

import { RelativeTime } from "@/registry/default/ui/relative-time"

const SAMPLE_DATE = "2026-12-20T09:30:00Z"

const LOCALES = [
  { label: "English (auto)", locale: "en-US", numeric: "auto" as const },
  { label: "English (always)", locale: "en-US", numeric: "always" as const },
  { label: "Deutsch", locale: "de", numeric: "auto" as const },
  { label: "Français", locale: "fr", numeric: "auto" as const },
  { label: "日本語", locale: "ja", numeric: "auto" as const },
]

export function RelativeTimeLocalesPreview() {
  return (
    <dl className="w-full max-w-sm divide-y rounded-box border bg-card text-sm">
      {LOCALES.map((item) => (
        <div
          key={item.label}
          className="flex items-center justify-between gap-4 px-3.5 py-2"
        >
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd>
            <RelativeTime
              date={SAMPLE_DATE}
              locale={item.locale}
              numeric={item.numeric}
              timeZone="UTC"
              className="font-medium text-foreground"
            />
          </dd>
        </div>
      ))}
    </dl>
  )
}
