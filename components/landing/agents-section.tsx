import { ArrowUpRightIcon } from "lucide-react"

import { buildAgentPrompt } from "@/lib/agent-docs/build-docs"
import { CopyCommand } from "@/components/landing/copy-command"
import { CopyTextButton } from "@/components/landing/copy-text-button"
import { SectionHeading } from "@/components/landing/section-heading"
import { SlotPattern } from "@/components/landing/slot-pattern"

const AGENT_FILES = [
  { href: "/llms.txt", label: "llms.txt", detail: "Component index" },
  {
    href: "/llms-full.txt",
    label: "llms-full.txt",
    detail: "Props, usage notes and examples",
  },
  {
    href: "/r/registry.json",
    label: "registry.json",
    detail: "Every item, machine readable",
  },
]

export function AgentsSection() {
  const prompt = buildAgentPrompt()

  return (
    <section
      id="agents"
      className="mx-auto max-w-7xl scroll-mt-24 px-4 pb-24 md:px-10 md:pb-32"
    >
      <div className="relative isolate grid reveal gap-10 overflow-hidden rounded-3xl border bg-card/40 p-6 md:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14 lg:p-14">
        <SlotPattern className="absolute inset-0 -z-10 size-full [mask-image:linear-gradient(to_right,black,transparent_45%)] text-foreground/[0.06]" />
        <div className="flex min-w-0 flex-col gap-8">
          <SectionHeading
            title="Let your agent install them"
            lead="Claude Code, Cursor, Codex or any agent with a terminal can read the whole registry and install only what the task needs."
          />
          <div className="flex flex-col gap-3">
            <CopyTextButton
              text={prompt}
              label="Copy prompt"
              className="h-10 w-fit px-4"
            />
            <CopyCommand
              command="npx shadcn@latest mcp init --client claude"
              className="w-full bg-background/60"
            />
          </div>
          <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {AGENT_FILES.map((file) => (
              <li key={file.href}>
                <a
                  href={file.href}
                  title={file.detail}
                  className="group flex items-center gap-1.5 rounded-sm font-mono text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
                >
                  {file.label}
                  <span className="sr-only">: {file.detail}</span>
                  <ArrowUpRightIcon
                    aria-hidden
                    className="size-3.5 transition-colors group-hover:text-brand"
                  />
                </a>
              </li>
            ))}
          </ul>
        </div>
        <figure className="relative min-w-0 self-stretch overflow-hidden rounded-2xl border bg-background/80 shadow-xl shadow-brand-solid/10">
          <figcaption className="border-b px-5 py-3 text-xs text-muted-foreground">
            The prompt you paste
          </figcaption>
          <pre className="max-h-80 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)] px-5 py-4 font-mono text-[12.5px] leading-relaxed whitespace-pre-wrap text-foreground/85">
            {prompt}
          </pre>
        </figure>
      </div>
    </section>
  )
}
