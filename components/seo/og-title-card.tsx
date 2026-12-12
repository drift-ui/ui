import { ImageResponse } from "next/og"

import { loadOgFonts, OgCommand, OgFrame } from "@/components/seo/og-frame"
import { OG_COLORS } from "@/components/seo/og-logo-mark"

export const OG_SIZE = { width: 1200, height: 630 }

export async function ogTitleCard({
  breadcrumb,
  title,
  subtitle,
  command,
}: {
  breadcrumb: string
  title: string
  subtitle: string
  command?: string
}) {
  return new ImageResponse(
    <OgFrame breadcrumb={breadcrumb}>
      <span
        style={{
          fontFamily: "Display",
          fontSize: 104,
          fontWeight: 500,
          lineHeight: 1,
          letterSpacing: -4,
        }}
      >
        {title}
      </span>
      <span
        style={{
          maxWidth: 940,
          marginTop: 24,
          marginBottom: command ? 34 : 0,
          fontSize: 32,
          lineHeight: 1.3,
          color: OG_COLORS.muted,
        }}
      >
        {subtitle}
      </span>
      {command && <OgCommand command={command} />}
    </OgFrame>,
    { ...OG_SIZE, fonts: await loadOgFonts() }
  )
}
