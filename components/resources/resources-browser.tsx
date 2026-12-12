"use client"

import type { ReactNode } from "react"

import { EmptyResults } from "@/components/docs/empty-results"
import { SearchField } from "@/components/docs/search-field"
import { SegmentedControl } from "@/components/docs/segmented-control"
import { useUrlFilters } from "@/lib/use-url-filters"

export type ResourceListing = {
  slug: string
  tags: readonly string[]
  searchText: string
  row: ReactNode
}

type Filters = { query: string; tag: string }

const ALL = "all"

function parseFilters(search: string, tags: readonly string[]): Filters {
  const params = new URLSearchParams(search)
  const tag = params.get("tag")

  return {
    query: params.get("q") ?? "",
    tag: tag && tags.includes(tag) ? tag : ALL,
  }
}

function filtersToParams({ query, tag }: Filters) {
  const params = new URLSearchParams()
  if (query) params.set("q", query)
  if (tag !== ALL) params.set("tag", tag)

  return params
}

export function ResourcesBrowser({
  tags,
  feature,
  listings,
}: {
  tags: readonly string[]
  feature: ReactNode
  listings: ResourceListing[]
}) {
  const [filters, setFilters] = useUrlFilters(
    (search) => parseFilters(search, tags),
    filtersToParams
  )
  const { query, tag: activeTag } = filters

  const normalizedQuery = query.trim().toLowerCase()
  const searched = listings.filter(({ searchText }) =>
    searchText.includes(normalizedQuery)
  )
  const matches = searched.filter(
    (listing) => activeTag === ALL || listing.tags.includes(activeTag)
  )
  const isFiltering = Boolean(normalizedQuery) || activeTag !== ALL

  const filterItems = [ALL, ...tags].map((tag) => ({
    value: tag,
    label: (
      <>
        {tag === ALL ? "All" : tag}
        <span className="hidden font-mono text-[11px] text-muted-foreground tabular-nums sm:inline">
          {tag === ALL
            ? searched.length
            : searched.filter((listing) => listing.tags.includes(tag)).length}
        </span>
      </>
    ),
  }))

  return (
    <div className="flex flex-col gap-8">
      <div className="top-[4.5rem] z-20 -mx-4 px-4 py-3 sm:sticky md:top-20 md:-mx-10 md:px-10">
        <div className="flex flex-col gap-1 rounded-2xl border bg-background/80 p-1.5 shadow-lg shadow-foreground/[0.04] backdrop-blur-xl transition-colors has-[input:focus-visible]:border-ring sm:flex-row sm:items-center sm:gap-2">
          <SearchField
            value={query}
            onValueChange={(next) => setFilters({ ...filters, query: next })}
            label="Search posts"
            className="sm:w-72 sm:shrink-0"
            inputClassName="h-10 rounded-xl border-0 bg-transparent shadow-none focus-visible:ring-0"
          />
          <span
            aria-hidden
            className="hidden h-6 w-px shrink-0 bg-border sm:block"
          />
          <SegmentedControl
            items={filterItems}
            value={activeTag}
            onValueChange={(next) => setFilters({ ...filters, tag: next })}
            label="Filter by tag"
            className="-m-1 min-w-0 [scrollbar-width:none] overflow-x-auto p-1 [&>button]:h-9 [&>button]:shrink-0 [&>button]:rounded-xl [&>button>*:first-child]:rounded-xl"
          />
          <span
            aria-hidden
            className="ml-auto hidden shrink-0 pr-3 font-mono text-xs text-muted-foreground tabular-nums xl:block"
          >
            {matches.length} of {listings.length}
          </span>
        </div>
      </div>
      <p role="status" className="sr-only">
        {matches.length === 1 ? "1 post" : `${matches.length} posts`}
      </p>
      {matches.length === 0 ? (
        <EmptyResults
          query={query}
          onReset={() => setFilters({ query: "", tag: ALL })}
          hint="Try a topic, like “students” or “accessibility”."
          resetLabel="Show all posts"
        />
      ) : (
        <>
          {!isFiltering && feature}
          <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {(isFiltering ? matches : matches.slice(1)).map(({ slug, row }) => (
              <li key={slug}>{row}</li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
