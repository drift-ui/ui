import { ogTitleCard } from "@/components/seo/og-title-card"
import { SHOWCASE_STYLES } from "@/lib/style-tokens"

export const alt = "drift-ui docs: Themes"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function ThemesOpenGraphImage() {
  return ogTitleCard({
    breadcrumb: "Docs",
    title: "Themes",
    subtitle: `${SHOWCASE_STYLES.length} shadcn styles, any color theme, light and dark mode`,
    command: "npx shadcn add @drift-ui/theme",
  })
}
