import { PreviewCard } from "@/components/showcase/preview-card"
import {
  SHOWCASE_CARDS,
  UNSHOWCASED_ENTRIES,
} from "@/components/showcase/showcase-cards"

export function ShowcaseCanvas() {
  return (
    <div className="flex flex-col gap-4">
      <div className="columns-1 gap-4 *:mb-4 *:break-inside-avoid @2xl:columns-2 @5xl:columns-3 @[90rem]:columns-4">
        {SHOWCASE_CARDS.map(({ id, Card }) => (
          <Card key={id} />
        ))}
      </div>
      <div className="grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3 @[90rem]:grid-cols-4">
        {UNSHOWCASED_ENTRIES.map((entry) => (
          <PreviewCard key={entry.slug} entry={entry} />
        ))}
      </div>
    </div>
  )
}
