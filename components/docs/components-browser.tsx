"use client"

import { CardGroup } from "@/components/docs/card-group"
import type { CatalogCard } from "@/components/docs/component-card"
import { EmptyResults } from "@/components/docs/empty-results"
import {
  RequestComponentCallout,
  RequestComponentLink,
} from "@/components/docs/request-component"
import { SearchField } from "@/components/docs/search-field"
import { SegmentedControl } from "@/components/docs/segmented-control"
import type { CATEGORIES } from "@/lib/catalog"
import { matchScore, searchWords } from "@/lib/component-search"
import { useUrlFilters } from "@/lib/use-url-filters"

type Category = (typeof CATEGORIES)[number]

const ALL = "all"

function matchesQuery(card: CatalogCard, words: string[]) {
  if (words.length === 0) return true

  return matchScore([card.name, card.slug, card.description], words) > 0
}

type Filters = { query: string; category: string }

function parseFilters(search: string, categories: Category[]): Filters {
  const params = new URLSearchParams(search)
  const category = params.get("category")

  return {
    query: params.get("q") ?? "",
    category: categories.find(({ id }) => id === category)?.id ?? ALL,
  }
}

function filtersToParams({ query, category }: Filters) {
  const params = new URLSearchParams()
  if (query) params.set("q", query)
  if (category !== ALL) params.set("category", category)

  return params
}

export function ComponentsBrowser({
  categories,
  cards,
}: {
  categories: Category[]
  cards: CatalogCard[]
}) {
  const [filters, setFilters] = useUrlFilters(
    (search) => parseFilters(search, categories),
    filtersToParams
  )
  const { query, category: activeCategory } = filters

  const words = searchWords(query)
  const searched = cards.filter((card) => matchesQuery(card, words))
  const visibleSlugs = new Set(
    searched
      .filter(
        (card) => activeCategory === ALL || card.category === activeCategory
      )
      .map((card) => card.slug)
  )

  const filterItems = [{ id: ALL, label: "All" }, ...categories].map(
    ({ id, label }) => ({
      value: id,
      label: (
        <>
          {label}
          <span className="hidden font-mono text-[11px] text-muted-foreground tabular-nums sm:inline">
            {id === ALL
              ? searched.length
              : searched.filter((card) => card.category === id).length}
          </span>
        </>
      ),
    })
  )

  function resetFilters() {
    setFilters({ query: "", category: ALL })
  }

  return (
    <div className="flex flex-col">
      <div className="top-28 z-20 -mx-4 px-4 py-3 sm:sticky md:-mx-10 md:px-10 lg:top-16 lg:mx-0 lg:px-0">
        <div className="flex flex-col gap-1 rounded-2xl border bg-background/80 p-1.5 shadow-lg shadow-foreground/[0.04] backdrop-blur-xl transition-colors has-[input:focus-visible]:border-ring sm:flex-row sm:items-center sm:gap-2">
          <SearchField
            value={query}
            onValueChange={(next) => setFilters({ ...filters, query: next })}
            className="sm:w-80 sm:shrink-0"
            inputClassName="h-10 rounded-xl border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <span
            aria-hidden
            className="hidden h-6 w-px shrink-0 bg-border sm:block"
          />
          <SegmentedControl
            items={filterItems}
            value={activeCategory}
            onValueChange={(next) => setFilters({ ...filters, category: next })}
            label="Filter by category"
            className="-m-1 [scrollbar-width:none] overflow-x-auto p-1 max-sm:justify-between [&>button]:h-9 [&>button]:rounded-xl max-sm:[&>button]:px-2 [&>button>*:first-child]:rounded-xl"
          />
          <span
            aria-hidden
            className="ml-auto hidden shrink-0 pr-3 font-mono text-xs text-muted-foreground tabular-nums lg:block"
          >
            {visibleSlugs.size} of {cards.length}
          </span>
        </div>
      </div>
      <p role="status" className="sr-only">
        {visibleSlugs.size === 1
          ? "1 component"
          : `${visibleSlugs.size} components`}
      </p>
      {visibleSlugs.size === 0 && (
        <div className="mt-8">
          <EmptyResults
            query={query}
            onReset={resetFilters}
            action={<RequestComponentLink name={query} />}
          />
        </div>
      )}
      <div className="mt-6 flex flex-col gap-16">
        {categories.map((category) => (
          <CardGroup
            key={category.id}
            id={category.id}
            label={category.label}
            description={category.description}
            cards={cards.filter((card) => card.category === category.id)}
            visibleSlugs={visibleSlugs}
          />
        ))}
      </div>
      {visibleSlugs.size > 0 && (
        <div className="mt-16">
          <RequestComponentCallout />
        </div>
      )}
    </div>
  )
}
