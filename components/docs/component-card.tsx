import { ArrowUpRightIcon } from "lucide-react"

import { cn } from "@/registry/default/lib/utils"
import { IntentLink } from "@/components/intent-link"
import { FlagshipSticker } from "@/components/docs/flagship-sticker"
import { NewBadge } from "@/components/docs/new-badge"

export type CatalogCard = {
  slug: string
  name: string
  description: string
  category: string
  isNew?: boolean
  isFlagship?: boolean
  thumbnail: React.ReactNode
}

export function ComponentCard({
  card,
  className,
}: {
  card: CatalogCard
  className?: string
}) {
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card/40 transition-colors duration-300 hover:border-foreground/25 has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50",
        className
      )}
    >
      <div
        inert
        className="@container flex h-64 items-center-safe overflow-hidden bg-[radial-gradient(80%_70%_at_50%_0%,color-mix(in_oklab,var(--foreground)_5%,transparent),transparent)] [mask-image:linear-gradient(to_bottom,black_80%,transparent)] p-5 select-none"
      >
        {card.thumbnail}
      </div>
      <div className="mt-auto flex flex-col gap-1 border-t px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <h3 className="flex items-center gap-2 font-medium">
            <IntentLink
              href={`/components/${card.slug}`}
              className="outline-none after:absolute after:inset-0"
            >
              {card.name}
            </IntentLink>
            {card.isFlagship && <FlagshipSticker className="text-[10px]" />}
            {card.isNew && <NewBadge />}
          </h3>
          <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground transition-[color,translate] duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
        </div>
        <p className="line-clamp-1 text-sm text-muted-foreground">
          {card.description}
        </p>
      </div>
    </article>
  )
}
