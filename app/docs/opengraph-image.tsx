import { ogTitleCard } from "@/components/seo/og-title-card"
import { CATALOG } from "@/lib/catalog"

export const alt = "drift-ui docs: Introduction"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function DocsOpenGraphImage() {
  return ogTitleCard({
    breadcrumb: "Docs",
    title: "Introduction",
    subtitle: `${CATALOG.length} components for the shadcn CLI, and how each one picks a Radix or Base UI build`,
  })
}
