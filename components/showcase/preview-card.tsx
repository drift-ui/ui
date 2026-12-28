import { IntentLink } from "@/components/intent-link"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/registry/default/ui/card"
import { Demo } from "@/components/docs/demo"
import { LazyMount } from "@/components/docs/lazy-mount"
import { PreviewStage } from "@/components/docs/preview-stage"
import type { CatalogEntry } from "@/lib/catalog"

export function PreviewCard({ entry }: { entry: CatalogEntry }) {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>
          <IntentLink
            href={`/components/${entry.slug}`}
            className="hover:underline"
          >
            {entry.name}
          </IntentLink>
        </CardTitle>
        <CardDescription>{entry.description}</CardDescription>
      </CardHeader>
      <CardContent>
        <LazyMount className="min-h-36">
          <PreviewStage entry={entry}>
            <Demo demo={{ slug: entry.slug, library: "radix" }} />
          </PreviewStage>
        </LazyMount>
      </CardContent>
    </Card>
  )
}
