import { ArrowRightIcon } from "lucide-react"

import { Button } from "@/registry/default/ui/button"
import { componentRequestUrl } from "@/components/docs/request-component"
import { SlotPattern } from "@/components/landing/slot-pattern"
import { IntentLink } from "@/components/intent-link"

export function ClosingCta() {
  return (
    <section className="mx-auto max-w-7xl px-4 pb-24 md:px-10 md:pb-32">
      <div className="relative isolate flex reveal flex-col gap-8 overflow-hidden rounded-3xl bg-brand-solid p-8 text-brand-solid-foreground md:flex-row md:items-end md:justify-between md:p-14">
        <SlotPattern className="absolute inset-0 -z-10 size-full [mask-image:linear-gradient(to_left,black,transparent_70%)] text-brand-solid-foreground/10" />
        <h2 className="font-display text-[clamp(2rem,3.6vw,3rem)] leading-[1.05] font-medium tracking-[-0.035em] text-balance">
          Missing a component?
          <br />
          It might be here.
        </h2>
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            asChild
            size="lg"
            className="h-11 bg-brand-solid-foreground px-5 text-brand-solid hover:bg-brand-solid-foreground/90 active:scale-[0.98]"
          >
            <IntentLink href="/components">
              Browse components
              <ArrowRightIcon />
            </IntentLink>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="h-11 border-brand-solid-foreground/40 bg-transparent px-5 text-brand-solid-foreground shadow-none hover:bg-brand-solid-foreground/10 hover:text-brand-solid-foreground active:scale-[0.98] dark:border-brand-solid-foreground/40 dark:bg-transparent dark:hover:bg-brand-solid-foreground/10"
          >
            <a href={componentRequestUrl()} target="_blank" rel="noreferrer">
              Request one
              <span className="sr-only"> (opens GitHub in a new tab)</span>
            </a>
          </Button>
        </div>
      </div>
    </section>
  )
}
