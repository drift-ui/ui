import { ArrowRightIcon } from "lucide-react"

import {
  OnThisPage,
  OnThisPageDisclosure,
  type PageSection,
} from "@/components/docs/on-this-page"
import { IntentLink } from "@/components/intent-link"

export function GuidePage({
  title,
  lead,
  sections,
  next,
  children,
}: {
  title: string
  lead: React.ReactNode
  sections: PageSection[]
  next: { href: string; label: string }
  children: React.ReactNode
}) {
  return (
    <div className="xl:grid xl:grid-cols-[minmax(0,1fr)_10rem] xl:gap-12">
      <main className="flex max-w-3xl min-w-0 flex-col gap-14">
        <header className="flex flex-col gap-4">
          <h1 className="font-display text-4xl leading-[1.05] font-medium tracking-[-0.04em] md:text-5xl">
            {title}
          </h1>
          <p className="text-lg leading-relaxed text-muted-foreground">
            {lead}
          </p>
        </header>
        <OnThisPageDisclosure sections={sections} className="-mt-6 xl:hidden" />
        <div className="flex flex-col gap-14 leading-relaxed text-foreground/85 [&_:is(p,li)_a]:text-brand [&_:is(p,li)_a]:underline [&_:is(p,li)_a]:underline-offset-4 [&_:not(pre)>code]:rounded-md [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-1.5 [&_:not(pre)>code]:py-0.5 [&_:not(pre)>code]:font-mono [&_:not(pre)>code]:text-[0.85em] [&_:not(pre)>code]:whitespace-nowrap">
          {children}
        </div>
        <IntentLink
          href={next.href}
          rel="next"
          className="group ml-auto flex w-full flex-col items-end gap-1.5 rounded-2xl border p-5 text-right transition-colors outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:w-1/2"
        >
          <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
            Next
            <ArrowRightIcon className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
          <span className="font-medium">{next.label}</span>
        </IntentLink>
      </main>
      <aside className="hidden xl:block">
        <OnThisPage sections={sections} />
      </aside>
    </div>
  )
}
