import type { Metadata } from "next"

import { alt } from "./opengraph-image"
import { SiteFooter } from "@/components/landing/site-footer"
import { SiteNav } from "@/components/landing/site-nav"
import { SlotPattern } from "@/components/landing/slot-pattern"
import {
  ResourceCard,
  ResourceFeature,
} from "@/components/resources/resource-card"
import { ResourcesBrowser } from "@/components/resources/resources-browser"
import { createPageMetadata } from "@/lib/page-metadata"
import { RESOURCE_TAGS, RESOURCES, resourceSearchText } from "@/lib/resources"

export const metadata: Metadata = createPageMetadata({
  title: "Open source guides for first-time contributors",
  description:
    "Guides from the drift-ui maintainers on open source, first pull requests, coding agents and building a component registry.",
  path: "/resources",
  imageBasePath: "/resources",
  imageAlt: alt,
})

export default function ResourcesPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <SiteNav floating />
      <main className="relative isolate mx-auto flex w-full max-w-7xl flex-1 flex-col gap-8 px-4 pt-14 pb-28 md:px-10 md:pt-20">
        <SlotPattern className="absolute inset-x-0 top-0 -z-10 h-96 w-full [mask-image:radial-gradient(ellipse_70%_80%_at_0%_0%,black,transparent)] text-foreground/[0.05]" />
        <header className="flex flex-col items-start gap-5">
          <h1 className="max-w-4xl rise font-display text-[clamp(2.75rem,6vw,4.5rem)] leading-[0.95] font-medium tracking-[-0.04em] text-balance">
            Posts from the <span className="whitespace-nowrap">drift-ui</span>{" "}
            maintainers
          </h1>
          <p className="max-w-[52ch] rise text-lg leading-relaxed text-muted-foreground [--rise-delay:80ms]">
            How the registry gets made, and how to make your first open source
            contribution.
          </p>
        </header>

        <ResourcesBrowser
          tags={RESOURCE_TAGS}
          feature={<ResourceFeature resource={RESOURCES[0]} />}
          listings={RESOURCES.map((resource) => ({
            slug: resource.slug,
            tags: resource.tags,
            searchText: resourceSearchText(resource),
            row: <ResourceCard resource={resource} />,
          }))}
        />
      </main>
      <SiteFooter />
    </div>
  )
}
