import { ogTitleCard } from "@/components/seo/og-title-card"

export const alt = "drift-ui docs: Installation"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function InstallationOpenGraphImage() {
  return ogTitleCard({
    breadcrumb: "Docs",
    title: "Installation",
    subtitle: "React 19, Tailwind v4 and the shadcn CLI. No registry setup.",
    command: "npx shadcn add @drift-ui/tags-input",
  })
}
