import type { Metadata } from "next"

import { DocSection } from "@/components/docs/doc-section"
import { GuidePage } from "@/components/docs/guide-page"
import { ShadcnCommand } from "@/components/docs/shadcn-command"
import { IntentLink } from "@/components/intent-link"
import { HandInstallSteps } from "@/components/landing/hand-install-steps"
import { createPageMetadata } from "@/lib/page-metadata"

export const metadata: Metadata = createPageMetadata({
  title: "Installation",
  description:
    "Add drift-ui components with the shadcn CLI, pick the Radix or Base UI build, and set up the theme and shape tokens.",
  path: "/docs/installation",
  imageBasePath: "/docs/installation",
  imageAlt: "drift-ui docs: Installation",
})

const SECTIONS = [
  { id: "add", label: "Add a component" },
  { id: "theme", label: "Theme" },
  { id: "libraries", label: "Radix or Base UI" },
  { id: "shape", label: "Shape tokens" },
  { id: "agents", label: "Coding agents" },
]

export default function InstallationPage() {
  return (
    <GuidePage
      title="Installation"
      lead={
        <>
          <code className="rounded-md bg-muted px-1.5 py-0.5 font-mono text-[0.85em]">
            @drift-ui
          </code>{" "}
          is listed in the shadcn registry directory, so the CLI already knows
          the namespace. You need a project with React 19 and Tailwind v4.
        </>
      }
      sections={SECTIONS}
      next={{ href: "/docs/themes", label: "Themes" }}
    >
      <DocSection id="add" title="Add a component">
        <HandInstallSteps />
      </DocSection>

      <DocSection id="theme" title="Theme">
        <p>
          The theme adds neutral color tokens for light and dark mode, with AA
          contrast for secondary text.
        </p>
        <ShadcnCommand args="add @drift-ui/theme" />
      </DocSection>

      <DocSection id="libraries" title="Radix or Base UI">
        <p>
          The CLI picks a build from the <code>style</code> in your{" "}
          <code>components.json</code>. A <code>base-</code> style such as{" "}
          <code>base-nova</code> gets the Base UI build, which never installs{" "}
          <code>radix-ui</code>, and any other style gets Radix.
        </p>
        <p>
          A <code>@drift-ui</code> entry under <code>registries</code> in{" "}
          <code>components.json</code> overrides the directory. If you
          registered the older <code>/r/{"{name}"}.json</code> URL, you will
          keep getting Radix until you delete that entry.
        </p>
      </DocSection>

      <DocSection id="shape" title="Shape tokens">
        <p>
          Components that need control height, corner and shadow tokens depend
          on <code>@drift-ui/shape</code>, which adds them to the{" "}
          <code>@theme inline</code> block in your CSS. A shadcn create style
          such as <code>radix-nova</code> or <code>base-lyra</code> gets the
          matching values, and any other style, including <code>new-york</code>,
          gets Vega. <IntentLink href="/docs/themes">Themes</IntentLink> lists
          every style.
        </p>
        <p>
          To switch styles later, change <code>style</code> in{" "}
          <code>components.json</code> and add the shape tokens again.
        </p>
        <ShadcnCommand args="add @drift-ui/shape" />
      </DocSection>

      <DocSection id="agents" title="Coding agents">
        <p>
          To let a coding agent search and install components, set up the shadcn
          MCP server in a project that has a <code>components.json</code>. It
          works with Claude Code, Cursor, VS Code, Codex and OpenCode.
        </p>
        <ShadcnCommand args="mcp init --client claude" />
        <p>
          The server only searches registries in <code>components.json</code> by
          default, so name the namespace when you ask, for example &ldquo;search
          @drift-ui for a date picker&rdquo;.
        </p>
      </DocSection>
    </GuidePage>
  )
}
