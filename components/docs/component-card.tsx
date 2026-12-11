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
      className={cn("group relative flex h-full flex-col gap-3", className)}
    >
      <div
        inert
        className="@container flex min-h-36 flex-1 items-center overflow-hidden rounded-[1.75rem] border bg-[radial-gradient(80%_70%_at_50%_0%,color-mix(in_oklab,var(--foreground)_5%,transparent),transparent)] p-6 transition-[border-color,background-color] duration-300 select-none group-hover:border-foreground/20 group-hover:bg-muted/30"
      >
        {card.thumbnail}
      </div>
      <div className="flex flex-col gap-1 px-1">
        <div className="flex items-center justify-between gap-4">
          <h3 className="flex items-center gap-2 font-medium">
            <IntentLink
              href={`/components/${card.slug}`}
              className="outline-none after:absolute after:inset-0 after:rounded-[1.75rem] focus-visible:after:ring-[3px] focus-visible:after:ring-ring/50"
            >
              {card.name}
            </IntentLink>
            {card.isFlagship && <FlagshipSticker className="text-[10px]" />}
            {card.isNew && <NewBadge />}
          </h3>
          <ArrowUpRightIcon className="size-4 -translate-x-1 translate-y-1 text-muted-foreground opacity-0 transition-[opacity,translate] duration-300 group-hover:translate-0 group-hover:opacity-100" />
        </div>
        <p className="line-clamp-2 text-sm text-muted-foreground">
          {card.description}
        </p>
      </div>
    </article>
  )
}
