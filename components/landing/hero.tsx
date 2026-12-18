import { ArrowRightIcon, StarIcon } from "lucide-react"

import { DriftWord } from "@/components/landing/drift-word"
import { HeroDashboard } from "@/components/landing/hero-dashboard"
import { NewPill } from "@/components/landing/new-pill"
import { SlotPattern } from "@/components/landing/slot-pattern"
import { IntentLink } from "@/components/intent-link"
import { CATALOG } from "@/lib/catalog"
import { siteConfig } from "@/lib/site-config"
import { Button } from "@/registry/default/ui/button"

export function Hero() {
  return (
    <section className="relative isolate overflow-x-clip">
      <SlotPattern className="absolute -top-18 left-0 -z-10 h-[calc(100%+--spacing(18))] w-full [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,black,transparent)] text-foreground/[0.05]" />
      <div
        aria-hidden
        className="absolute top-[28rem] left-1/2 -z-10 h-[36rem] w-[72rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--color-brand-solid),transparent)] opacity-[0.12] dark:opacity-20"
      />
      <div className="mx-auto max-w-7xl px-4 pt-16 md:px-10 md:pt-24">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-7 text-center">
          <NewPill className="rise" />
          <h1 className="rise font-display text-[clamp(2.75rem,6.4vw,5.5rem)] leading-[0.95] font-medium tracking-[-0.035em] text-balance">
            The components shadcn left <DriftWord>out</DriftWord>
          </h1>
          <p className="max-w-xl rise text-lg leading-relaxed text-muted-foreground [--rise-delay:120ms]">
            {CATALOG.length} components for the shadcn CLI. Every part of the
            screen below is one of them. Hover or tap one to see which.
          </p>
          <div className="flex rise flex-wrap justify-center gap-3 [--rise-delay:180ms]">
            <Button
              asChild
              size="lg"
              className="h-11 bg-brand-solid px-5 text-brand-solid-foreground hover:bg-brand-solid/90 active:scale-[0.98]"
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
              className="h-11 px-5 active:scale-[0.98]"
            >
              <a href={siteConfig.repo} target="_blank" rel="noreferrer">
                <StarIcon />
                Star on GitHub
              </a>
            </Button>
          </div>
        </div>
        <div className="relative mt-14 h-[38rem] rise overflow-hidden [mask-image:linear-gradient(to_bottom,black_62%,transparent)] pt-4 [--rise-delay:240ms] md:mt-20 md:h-[50rem]">
          <HeroDashboard />
        </div>
      </div>
    </section>
  )
}
