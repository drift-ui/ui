import { ArrowRightIcon } from "lucide-react"

import { IntentLink } from "@/components/intent-link"
import { CATALOG } from "@/lib/catalog"
import { cn } from "@/registry/default/lib/utils"

const NEW_ENTRIES = CATALOG.filter((entry) => entry.isNew).sort((a, b) =>
  b.added.localeCompare(a.added)
)

export function NewPill({ className }: { className?: string }) {
  const [newest, ...rest] = NEW_ENTRIES
  if (!newest) return null

  return (
    <IntentLink
      href={`/components/${newest.slug}`}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full border bg-background/70 py-1 pr-3 pl-1 text-sm backdrop-blur-sm transition-colors hover:border-foreground/25",
        className
      )}
    >
      <span className="rounded-full bg-brand-solid px-2 py-0.5 text-xs font-medium text-brand-solid-foreground">
        New
      </span>
      <span>
        {newest.name}
        {rest.length > 0 && (
          <span className="text-muted-foreground"> and {rest.length} more</span>
        )}
      </span>
      <ArrowRightIcon className="size-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
    </IntentLink>
  )
}
