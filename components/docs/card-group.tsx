import {
  ComponentCard,
  type CatalogCard,
} from "@/components/docs/component-card"

export function CardGroup({
  id,
  label,
  description,
  cards,
  visibleSlugs,
}: {
  id: string
  label: string
  description: string
  cards: CatalogCard[]
  visibleSlugs: Set<string>
}) {
  const visibleCount = cards.filter(({ slug }) => visibleSlugs.has(slug)).length

  return (
    <section
      hidden={visibleCount === 0}
      aria-labelledby={`group-${id}`}
      className="flex flex-col gap-6"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline gap-3">
          <h2
            id={`group-${id}`}
            className="font-display text-3xl font-medium tracking-[-0.03em]"
          >
            {label}
          </h2>
          <span className="font-mono text-sm text-muted-foreground tabular-nums">
            {visibleCount}
          </span>
        </div>
        <p className="text-muted-foreground">{description}</p>
      </div>
      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((card) => (
          <li key={card.slug} hidden={!visibleSlugs.has(card.slug)}>
            <ComponentCard card={card} />
          </li>
        ))}
      </ul>
    </section>
  )
}
