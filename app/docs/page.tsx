import type { Metadata } from "next"
import { ArrowRightIcon } from "lucide-react"

import { DocSection } from "@/components/docs/doc-section"
import { GuidePage } from "@/components/docs/guide-page"
import { IntentLink } from "@/components/intent-link"
import { CATALOG, CATEGORIES } from "@/lib/catalog"
import { createPageMetadata } from "@/lib/page-metadata"

export const metadata: Metadata = createPageMetadata({
  title: "Introduction",
  description:
    "What drift-ui is, how the shadcn CLI installs it, and how it picks a Radix or Base UI build for your project.",
  path: "/docs",
  imageBasePath: "/docs",
  imageAlt: "drift-ui docs: Introduction",
})

const SECTIONS = [
  { id: "how-it-works", label: "How it works" },
  { id: "libraries", label: "Radix or Base UI" },
  { id: "catalog", label: "What's in it" },
  { id: "agents", label: "Coding agents" },
]

export default function DocsPage() {
  return (
    <GuidePage
      title="Introduction"
      lead={`drift-ui is a registry of ${CATALOG.length} React components for the shadcn CLI: the inputs, trees, editors and workflow pieces that shadcn/ui doesn't ship. They run on Radix or Base UI, with React 19 and Tailwind v4.`}
      sections={SECTIONS}
      next={{ href: "/docs/installation", label: "Installation" }}
    >
      <DocSection id="how-it-works" title="How it works">
        <p>
          There is no package to install. The shadcn CLI copies a
          component&apos;s source into your project, next to the shadcn/ui
          components you already have, and installs what it depends on. From
          then on the code is yours to read and change.
        </p>
        <p>
          Components style themselves with the same tokens as shadcn/ui, so they
          follow your colors and radius. The ones under Primitives keep the
          shadcn/ui API, so you can skip any you already have.
        </p>
      </DocSection>

      <DocSection id="libraries" title="Radix or Base UI">
        <p>
          Every component has a Radix build and a Base UI build, and you
          don&apos;t choose between them by hand. The CLI reads the{" "}
          <code>style</code> in your <code>components.json</code>: a style that
          starts with <code>base-</code>, such as <code>base-nova</code>, gets
          Base UI and never installs <code>radix-ui</code>. Any other style gets
          Radix.
        </p>
        <p>
          Each component page has a switch at the top for reading the docs of
          either build.
        </p>
      </DocSection>

      <DocSection id="catalog" title="What's in it">
        <ul className="grid gap-3 sm:grid-cols-2">
          {CATEGORIES.map((category) => {
            const count = CATALOG.filter(
              (entry) => entry.category === category.id
            ).length

            return (
              <li key={category.id}>
                <IntentLink
                  href={`/components?category=${category.id}`}
                  className="group flex h-full flex-col gap-1.5 rounded-2xl border bg-card/40 p-5 transition-colors outline-none hover:border-foreground/25 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-display text-lg font-medium tracking-tight text-foreground">
                      {category.label}
                      <span className="ml-2 font-mono text-xs text-muted-foreground tabular-nums">
                        {count}
                      </span>
                    </span>
                    <ArrowRightIcon className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {category.description}
                  </span>
                </IntentLink>
              </li>
            )
          })}
        </ul>
      </DocSection>

      <DocSection id="agents" title="Coding agents">
        <p>
          <a href="/llms.txt">/llms.txt</a> indexes the registry, and{" "}
          <a href="/llms-full.txt">/llms-full.txt</a> has the install command,
          usage notes and examples for every component. With the shadcn MCP
          server set up, an agent can search and install components itself. Name
          the namespace when you ask, for example &ldquo;add
          @drift-ui/tags-input&rdquo;.
        </p>
      </DocSection>
    </GuidePage>
  )
}
