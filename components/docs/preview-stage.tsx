import { cn } from "@/registry/default/lib/utils"
import type { CatalogEntry } from "@/lib/catalog"

export function PreviewStage({
  entry,
  className,
  children,
}: {
  entry: CatalogEntry
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-wrap items-center justify-center gap-3",
        entry.stageClassName,
        className
      )}
    >
      {children}
    </div>
  )
}
