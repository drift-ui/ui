import type { Metadata } from "next"
import { ArrowUpRightIcon } from "lucide-react"

import { DocSection } from "@/components/docs/doc-section"
import { GuidePage } from "@/components/docs/guide-page"
import { ShadcnCommand } from "@/components/docs/shadcn-command"
import {
  StyleLibraryControl,
  StyleValueField,
} from "@/components/docs/style-value-field"
import { IntentLink } from "@/components/intent-link"
import { createPageMetadata } from "@/lib/page-metadata"
import { THEME_PRESETS } from "@/lib/showcase-presets"
import { SHARE_PARAM, encodeShare } from "@/lib/showcase-share"
import {
  NO_SHADOW,
  SHADOW_MD,
  SHADOW_SM,
  SHOWCASE_STYLES,
  STYLE_TOKENS,
  type ShowcaseStyle,
} from "@/lib/style-tokens"
import { EMPTY_THEME } from "@/lib/theme-css"

export const metadata: Metadata = createPageMetadata({
  title: "Themes",
  description:
    "drift-ui works with every shadcn create style and any shadcn color theme. See the shape of each style and how colors and dark mode carry over.",
  path: "/docs/themes",
  imageBasePath: "/docs/themes",
  imageAlt: "drift-ui docs: Themes",
})

const SECTIONS = [
  { id: "styles", label: "Styles" },
  { id: "colors", label: "Colors" },
  { id: "dark-mode", label: "Dark mode" },
  { id: "try", label: "Try a theme" },
]

function styleVars(style: ShowcaseStyle) {
  return Object.fromEntries(
    STYLE_TOKENS.map((token) => [`--drift-${token}`, style.tokens[token]])
  ) as React.CSSProperties
}

function playgroundHref(style: ShowcaseStyle) {
  const code = encodeShare({ theme: EMPTY_THEME, style })
  return code ? `/themes?${SHARE_PARAM}=${code}` : "/themes"
}

const SHADOW_NAMES: Record<string, string> = {
  [NO_SHADOW]: "None",
  [SHADOW_SM]: "Small",
  [SHADOW_MD]: "Medium",
}

function spacingPx(value: string) {
  return `${Number(value.match(/\* (\d+)/)?.[1]) * 4}px`
}

function StyleCard({ style }: { style: ShowcaseStyle }) {
  const specs = [
    { label: "Control", value: spacingPx(style.tokens["spacing-control"]) },
    { label: "Padding", value: spacingPx(style.tokens["spacing-card"]) },
    {
      label: "Shadow",
      value: SHADOW_NAMES[style.tokens["shadow-card"]] ?? "Custom",
    },
  ]

  return (
    <article
      style={styleVars(style)}
      className="group relative flex h-full flex-col gap-6 rounded-card border bg-card p-card text-card-foreground shadow-card transition-colors hover:border-foreground/30 has-[a:focus-visible]:ring-[3px] has-[a:focus-visible]:ring-ring/50"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h3 className="font-display text-xl font-medium tracking-tight">
            <IntentLink
              href={playgroundHref(style)}
              className="outline-none after:absolute after:inset-0"
            >
              {style.label}
            </IntentLink>
          </h3>
          <p className="text-sm text-muted-foreground">{style.description}</p>
        </div>
        <ArrowUpRightIcon className="size-4 shrink-0 text-muted-foreground transition-[color,translate] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-foreground" />
      </div>
      <div className="mt-auto">
        <StyleValueField styleId={style.id} />
      </div>
      <dl className="grid grid-cols-3 gap-3 border-t pt-4 text-xs">
        {specs.map((spec) => (
          <div key={spec.label} className="flex flex-col gap-0.5">
            <dt className="text-muted-foreground">{spec.label}</dt>
            <dd className="font-mono tabular-nums">{spec.value}</dd>
          </div>
        ))}
      </dl>
    </article>
  )
}

export default function ThemesDocsPage() {
  return (
    <GuidePage
      title="Themes"
      lead={`Every component reads the same tokens as shadcn/ui, so drift-ui follows whatever theme your project already has. It supports all ${SHOWCASE_STYLES.length} shadcn create styles, any color theme, and light and dark mode.`}
      sections={SECTIONS}
      next={{ href: "/components", label: "All components" }}
    >
      <DocSection id="styles" title="Styles">
        <p>
          A style sets how tall controls are, how round their corners are and
          whether cards cast a shadow. Components get these from{" "}
          <code>@drift-ui/shape</code>, and the CLI serves the values for the{" "}
          <code>style</code> in your <code>components.json</code>. Each style
          works with both builds: <code>radix-nova</code> and{" "}
          <code>base-nova</code> get the same shape.
        </p>
        <StyleLibraryControl />
        <ul className="grid gap-4 sm:grid-cols-2">
          {SHOWCASE_STYLES.map((style) => (
            <li key={style.id}>
              <StyleCard style={style} />
            </li>
          ))}
        </ul>
        <p>
          Older styles such as <code>new-york</code> and <code>default</code>{" "}
          get Vega, which matches the classic shadcn/ui sizes. After you change{" "}
          <code>style</code>, add the shape tokens again to pick up the new
          values.
        </p>
        <ShadcnCommand args="add @drift-ui/shape" />
      </DocSection>

      <DocSection id="colors" title="Colors">
        <p>
          Components only use shadcn/ui color tokens such as{" "}
          <code>--primary</code>, <code>--muted</code>, <code>--border</code>{" "}
          and <code>--ring</code>, and never hard-code a color. Any theme that
          sets those tokens works, whether it comes from the shadcn/ui themes
          page, a theme generator or your own <code>globals.css</code>. The{" "}
          <code>--radius</code> you set scales every corner as well.
        </p>
        <p>
          If you don&apos;t have a theme yet, <code>@drift-ui/theme</code> adds
          neutral tokens for light and dark mode, with AA contrast for secondary
          text.
        </p>
        <ShadcnCommand args="add @drift-ui/theme" />
        <p>
          The playground has {THEME_PRESETS.length} color presets to start from:
        </p>
        <ul className="flex flex-wrap gap-2">
          {THEME_PRESETS.map((preset) => (
            <li
              key={preset.id}
              className="flex items-center gap-2 rounded-full border px-3 py-1 text-sm"
            >
              <span
                aria-hidden
                className="size-3 rounded-full border border-foreground/10 bg-primary"
                style={{
                  backgroundColor: preset.theme.light["--primary"],
                }}
              />
              {preset.label}
            </li>
          ))}
        </ul>
      </DocSection>

      <DocSection id="dark-mode" title="Dark mode">
        <p>
          Components switch with the <code>.dark</code> class, the same way
          shadcn/ui does, so <code>next-themes</code> or any setup that toggles
          that class works without changes. Colors come from the tokens in your{" "}
          <code>.dark</code> block.
        </p>
      </DocSection>

      <DocSection id="try" title="Try a theme">
        <p>
          The <IntentLink href="/themes">themes playground</IntentLink> renders
          every component at once. Pick a style, a color preset and a radius, or
          paste the theme from your own <code>globals.css</code>. The page
          address updates as you pick a style and preset, so you can share it.
        </p>
      </DocSection>
    </GuidePage>
  )
}
