import { ArrowUpRightIcon } from "lucide-react"

import { CATALOG, CATEGORIES, type CategoryId } from "@/lib/catalog"
import { CategoryExample } from "@/components/landing/category-example"
import { SectionHeading } from "@/components/landing/section-heading"
import { SlotPattern } from "@/components/landing/slot-pattern"
import { IntentLink } from "@/components/intent-link"
import { cn } from "@/registry/default/lib/utils"

const NAMES_PER_CATEGORY = 5

const CELL_CLASS: Record<CategoryId, string> = {
  inputs: "md:col-span-2 lg:row-span-2",
  structure: "",
  workflow: "",
  primitives: "md:col-span-2 lg:col-span-3",
}

const TILE_CLASS: Record<CategoryId, string> = {
  inputs: "bg-card/40",
  structure: "bg-card/60",
  workflow: "bg-muted/40",
  primitives: "border-dashed bg-transparent",
}

const ROWS = CATEGORIES.map((category) => {
  const entries = CATALOG.filter((entry) => entry.category === category.id)
  const flagshipsFirst = [
    ...entries.filter((entry) => entry.isFlagship),
    ...entries.filter((entry) => !entry.isFlagship),
  ]

  return {
    ...category,
    total: entries.length,
    named: flagshipsFirst.slice(0, NAMES_PER_CATEGORY),
  }
})

export function CatalogBand() {
  return (
    <section
      id="catalog"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 py-24 md:px-10 md:py-32"
    >
      <SectionHeading
        title="Browse by category"
        lead={`${CATALOG.length} components across ${CATEGORIES.length} categories. Every one has a live preview, its source and install steps.`}
      />
      <ul className="mt-12 grid reveal gap-4 md:mt-16 md:grid-cols-2 lg:grid-cols-3">
        {ROWS.map((row) => {
          const isFeature = row.id === "inputs"
          const isStrip = row.id === "primitives"

          return (
            <li
              key={row.id}
              className={cn(
                "group relative isolate flex flex-col gap-5 overflow-hidden rounded-2xl border p-5 transition-colors hover:border-brand/50 has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50 md:p-7",
                isStrip && "lg:flex-row lg:items-center lg:gap-10",
                CELL_CLASS[row.id],
                TILE_CLASS[row.id]
              )}
            >
              {isFeature && (
                <SlotPattern className="absolute inset-0 -z-10 size-full [mask-image:linear-gradient(to_top_left,black,transparent_60%)] text-foreground/[0.06]" />
              )}
              <div
                className={cn(
                  "flex flex-col gap-2",
                  isStrip && "lg:w-64 lg:shrink-0"
                )}
              >
                <IntentLink
                  href={`/components?category=${row.id}`}
                  className="flex items-baseline gap-3 outline-none after:absolute after:inset-0 after:content-['']"
                >
                  <span
                    className={cn(
                      "font-display font-medium tracking-[-0.04em] tabular-nums",
                      isFeature
                        ? "text-6xl text-brand md:text-7xl"
                        : "text-4xl text-foreground/80"
                    )}
                  >
                    {row.total}
                  </span>
                  <span className="font-display text-xl font-medium tracking-tight">
                    {row.label}
                  </span>
                </IntentLink>
                <p
                  className={cn(
                    "max-w-sm text-sm leading-relaxed text-muted-foreground",
                    isFeature && "text-base"
                  )}
                >
                  {row.description}
                </p>
              </div>
              <div
                inert
                className={cn(
                  "pointer-events-none rounded-xl border bg-background/80 p-4 shadow-sm",
                  isFeature && "md:p-5",
                  isStrip && "lg:flex-1"
                )}
              >
                <CategoryExample category={row.id} />
              </div>
              {(isFeature || isStrip) && (
                <div
                  className={cn(
                    "mt-auto flex flex-wrap gap-2",
                    isStrip && "lg:mt-0 lg:mr-8 lg:w-80 lg:shrink-0"
                  )}
                >
                  {row.named.map((entry) => (
                    <span
                      key={entry.slug}
                      className="rounded-full border bg-background/60 px-3 py-1 text-sm"
                    >
                      {entry.name}
                    </span>
                  ))}
                  {row.total > row.named.length && (
                    <span className="px-1 py-1 text-sm text-muted-foreground">
                      and {row.total - row.named.length} more
                    </span>
                  )}
                </div>
              )}
              <ArrowUpRightIcon
                aria-hidden
                className="pointer-events-none absolute top-5 right-5 size-5 text-muted-foreground transition-[color,translate] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-brand md:top-7 md:right-7"
              />
            </li>
          )
        })}
      </ul>
    </section>
  )
}
