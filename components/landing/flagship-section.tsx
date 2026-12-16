"use client"

import { useId, useState } from "react"
import { ArrowRightIcon } from "lucide-react"
import { LayoutGroup } from "motion/react"
import { Tabs as TabsPrimitive } from "radix-ui"

import { ActivePill } from "@/components/docs/active-pill"
import { Demo } from "@/components/docs/demo"
import { FlagshipSticker } from "@/components/docs/flagship-sticker"
import { LazyMount } from "@/components/docs/lazy-mount"
import { PreviewStage } from "@/components/docs/preview-stage"
import { IntentLink } from "@/components/intent-link"
import { SectionHeading } from "@/components/landing/section-heading"
import { CATALOG } from "@/lib/catalog"

const FLAGSHIPS = CATALOG.filter((entry) => entry.isFlagship)

export function FlagshipSection() {
  const groupId = useId()
  const [active, setActive] = useState(FLAGSHIPS[0]?.slug ?? "")

  if (FLAGSHIPS.length === 0) return null

  return (
    <section
      id="flagships"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 md:px-10 md:py-32"
    >
      <SectionHeading
        eyebrow="Flagships"
        title="The ones that take a sprint to build yourself"
        lead={`${FLAGSHIPS.length} components with the most behavior packed in: keyboard support, edge cases and state you would otherwise write by hand. Each one below is live, so try it.`}
      />
      <TabsPrimitive.Root
        value={active}
        onValueChange={setActive}
        orientation="vertical"
        className="mt-12 grid reveal gap-6 md:mt-16 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-8"
      >
        <LayoutGroup id={groupId}>
          <TabsPrimitive.List
            aria-label="Flagship components"
            className="-mx-1 flex scrollbar-none gap-1 overflow-x-auto px-1 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
          >
            {FLAGSHIPS.map((entry) => (
              <TabsPrimitive.Trigger
                key={entry.slug}
                value={entry.slug}
                aria-label={entry.name}
                aria-describedby={`${groupId}-${entry.slug}`}
                className="group relative isolate flex shrink-0 flex-col items-start gap-1 rounded-xl px-4 py-3 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 lg:shrink"
              >
                {entry.slug === active && (
                  <ActivePill
                    layoutId="flagship"
                    className="rounded-xl border bg-card"
                  />
                )}
                <span className="font-display text-lg font-medium tracking-tight whitespace-nowrap text-muted-foreground transition-colors group-hover:text-foreground group-data-[state=active]:text-foreground">
                  {entry.name}
                </span>
                <span
                  id={`${groupId}-${entry.slug}`}
                  className="hidden text-sm leading-relaxed text-muted-foreground lg:line-clamp-2"
                >
                  {entry.description}
                </span>
              </TabsPrimitive.Trigger>
            ))}
          </TabsPrimitive.List>
        </LayoutGroup>
        {FLAGSHIPS.map((entry) => (
          <TabsPrimitive.Content
            key={entry.slug}
            value={entry.slug}
            className="flex min-w-0 flex-col overflow-hidden rounded-3xl border bg-background shadow-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            <div className="flex items-center justify-between gap-4 border-b px-5 py-3 md:px-6">
              <span className="flex items-center gap-3">
                <span className="hidden font-mono text-xs text-muted-foreground sm:inline">
                  {entry.slug}
                </span>
                <FlagshipSticker className="text-[10px]" />
              </span>
              <IntentLink
                href={`/components/${entry.slug}`}
                className="group flex items-center gap-1.5 rounded-md text-sm font-medium text-brand outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
              >
                Docs and source
                <span className="sr-only"> for {entry.name}</span>
                <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
              </IntentLink>
            </div>
            <LazyMount className="flex min-h-80 w-full items-center-safe p-4 sm:min-h-[28rem] sm:p-8">
              <PreviewStage entry={entry}>
                <Demo demo={{ slug: entry.slug, library: "radix" }} />
              </PreviewStage>
            </LazyMount>
          </TabsPrimitive.Content>
        ))}
      </TabsPrimitive.Root>
    </section>
  )
}
