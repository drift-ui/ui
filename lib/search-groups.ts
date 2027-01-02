import type { SearchGroup } from "@/components/docs/docs-search"
import { CATALOG, CATEGORIES } from "@/lib/catalog"

export const SEARCH_GROUPS: SearchGroup[] = CATEGORIES.map((category) => ({
  id: category.id,
  label: category.label,
  entries: CATALOG.filter((entry) => entry.category === category.id).map(
    ({ slug, name, description }) => ({ slug, name, description })
  ),
}))
