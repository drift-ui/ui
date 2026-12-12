import type { Metadata } from "next"

import { ContributorWall } from "@/components/contributors/contributor-wall"
import { JoinSteps } from "@/components/contributors/join-steps"
import { MaintainerCard } from "@/components/contributors/maintainer-card"
import { RepoStats } from "@/components/contributors/repo-stats"
import { SectionHeading } from "@/components/landing/section-heading"
import { SiteFooter } from "@/components/landing/site-footer"
import { SiteNav } from "@/components/landing/site-nav"
import { SlotPattern } from "@/components/landing/slot-pattern"
import {
  fetchCommunity,
  fetchFirstIssues,
  fetchRepoStats,
  MAINTAINERS,
  STARS_BEFORE_STATS_SHOW,
} from "@/lib/contributors"
import { createPageMetadata } from "@/lib/page-metadata"
import {
  AvatarGroup,
  AvatarGroupItem,
} from "@/registry/default/ui/avatar-group"

export const metadata: Metadata = createPageMetadata({
  title: "Contributors",
  description:
    "The people behind drift-ui. Everyone whose pull request is merged gets a place on this page.",
  path: "/contributors",
})

export default async function ContributorsPage() {
  const [community, repoStats, firstIssues] = await Promise.all([
    fetchCommunity(),
    fetchRepoStats(),
    fetchFirstIssues(),
  ])

  return (
    <div className="relative isolate flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      <SlotPattern className="absolute inset-x-0 top-0 -z-10 h-[40rem] w-full [mask-image:radial-gradient(ellipse_60%_60%_at_50%_0%,black,transparent)] text-foreground/[0.05]" />
      <SiteNav floating />
      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-24 px-4 pt-16 pb-24 md:gap-32 md:px-10 md:pt-24 md:pb-32">
        <header className="mx-auto flex max-w-3xl flex-col items-center gap-7 text-center">
          <h1 className="rise font-display text-[clamp(3.5rem,9vw,7.5rem)] leading-[0.9] font-medium tracking-[-0.04em]">
            Hall of <span className="text-brand">Fame</span>
          </h1>
          <p className="max-w-xl rise text-lg leading-relaxed text-muted-foreground [--rise-delay:120ms]">
            The people who build drift-ui. Every merged pull request puts its
            author on this page.
          </p>
          <div className="flex rise flex-col items-center gap-5 [--rise-delay:180ms]">
            <AvatarGroup aria-label="Everyone on this page" max={12}>
              {[...MAINTAINERS, ...community].map((person) => (
                <AvatarGroupItem
                  key={person.login}
                  name={`@${person.login}`}
                  src={`https://avatars.githubusercontent.com/${person.login}?s=96`}
                  className="size-11"
                />
              ))}
            </AvatarGroup>
            {repoStats && repoStats.stars >= STARS_BEFORE_STATS_SHOW && (
              <RepoStats counts={repoStats} />
            )}
          </div>
        </header>

        <section className="grid reveal gap-10 md:grid-cols-12 md:gap-6">
          <div className="self-start md:sticky md:top-28 md:col-span-4">
            <SectionHeading
              title="Maintainers"
              lead="They review pull requests, triage issues and keep the registry shipping."
            />
          </div>
          <div className="grid gap-10 sm:grid-cols-2 sm:gap-6 md:col-span-8">
            {MAINTAINERS.map((maintainer) => (
              <MaintainerCard key={maintainer.login} maintainer={maintainer} />
            ))}
          </div>
        </section>

        <section className="flex reveal flex-col gap-10">
          <SectionHeading title="The wall" lead="Ranked by commits on main." />
          <ContributorWall community={community} />
        </section>

        <section id="join" className="flex reveal scroll-mt-24 flex-col gap-10">
          <SectionHeading
            title="Get on this page"
            lead="Three steps from an open issue to your name on the wall."
          />
          <JoinSteps issues={firstIssues} />
        </section>
      </main>
      <SiteFooter />
    </div>
  )
}
