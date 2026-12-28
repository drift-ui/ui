import { MAINTAINERS, type Maintainer } from "@/lib/contributors"

export const RESOURCE_TAGS = [
  "Accessibility",
  "Coding agents",
  "Contributing",
  "drift-ui",
  "Open source",
  "Students",
] as const

export type ResourceTag = (typeof RESOURCE_TAGS)[number]

export type ResourceOutlineItem = {
  id: string
  label: string
}

export type Resource = {
  slug: string
  title: string
  description: string
  publishedAt: string
  readMinutes: number
  author: Maintainer
  tags: ResourceTag[]
  tldr: string[]
  image?: { src: string; alt: string }
}

const [GAUTAM_ANAND] = MAINTAINERS

export const RESOURCES: Resource[] = [
  {
    slug: "cutting-isr-reads",
    title: "Cutting Vercel ISR reads on our docs site",
    description:
      "Links that prefetched on scroll, pages that expired hourly and four copies of each social image. What we changed on drift-ui.dev, and what it costs.",
    publishedAt: "2026-12-28",
    readMinutes: 4,
    author: GAUTAM_ANAND,
    tags: ["drift-ui"],
    tldr: [
      "Vercel bills an ISR read when the CDN has no copy of a page, in units of 8 KB.",
      "Scrolling the blocks page sent 57 prefetch requests. Links now wait for hover, focus or touch, and it sends none.",
      "One GitHub request put two pages on an hourly timer. They now refresh once a day.",
      "We don’t have a new monthly total yet, so we can’t say how much each change saved.",
    ],
    image: {
      src: "/images/resources/cutting-isr-reads.png",
      alt: "A list of prefetch requests for component pages from one scroll of the blocks page, with a blue card labelled 57 to 0, beside the headline One scroll. 57 requests.",
    },
  },
  {
    slug: "coloring-mentions-in-a-textarea",
    title: "Coloring @mentions inside a plain textarea",
    description:
      "A textarea can’t style part of its text. How drift-ui colors mentions with a mirrored copy behind it, and what that meant for IME input and screen readers.",
    publishedAt: "2026-12-18",
    readMinutes: 5,
    author: GAUTAM_ANAND,
    tags: ["Accessibility", "drift-ui"],
    tldr: [
      "A copy of the text with each mention in a span sits behind the textarea, whose own text is transparent.",
      "Both share one class list, including scrollbar-gutter: stable, and the copy follows the textarea’s scroll position.",
      "mentionClassName should only set colors. Padding or a bolder font moves the text away from the caret.",
      "During IME composition the textarea shows its own text, and screen readers now hear suggestion counts and removed mentions.",
    ],
    image: {
      src: "/images/resources/coloring-mentions-in-a-textarea.png",
      alt: "An empty dashed textarea with only a caret above a card showing the same text with colored @ and # mentions, labelled aria-hidden mirror, beside the headline Same text. Two layers.",
    },
  },
  {
    slug: "caching-ci-builds",
    title: "What caching our CI build saved, and what it cost",
    description:
      "A nine-line cache step made the Next.js build in drift-ui’s CI 10 seconds faster and each run 9 seconds slower. The numbers, and where the time goes.",
    publishedAt: "2026-11-17",
    readMinutes: 4,
    author: GAUTAM_ANAND,
    tags: ["Contributing", "drift-ui"],
    tldr: [
      "Caching .next/cache cut Turbopack’s compile from 11.7 to 4.3 seconds and the build step from 38 to 28.",
      "35 of 39 runs restored a cache. The four misses all came within 20 minutes of the merge.",
      "Every run uploads a new cache of about 376 MB, which takes 15 seconds, so each run ends up about 9 seconds slower.",
      "Saving the cache only from main should fix that. We haven’t made that change yet.",
    ],
    image: {
      src: "/images/resources/caching-ci-builds.png",
      alt: "A CI job's step times with the build at 28 seconds and a new 15 second cache save step, with a blue card labelled +9s per run, beside the headline Faster build. Slower run.",
    },
  },
  {
    slug: "radix-and-base-ui",
    title: "One registry for Radix and Base UI",
    description:
      "The same shadcn add command installs a Radix or a Base UI build of every drift-ui component. How the registry picks one, and how we test both.",
    publishedAt: "2026-11-12",
    readMinutes: 5,
    author: GAUTAM_ANAND,
    tags: ["Contributing", "drift-ui"],
    tldr: [
      "The shadcn CLI fills your project’s style into the registry URL, and any base- style gets the Base UI build.",
      "Only 13 files have a Base UI copy. The Base UI registry is generated from registry.json, so there’s one manifest to edit.",
      "drift’s own props stay the same on both libraries, so StepperNext still takes asChild on Base UI.",
      "The component tests run once per library, and a test fails if the Base UI build mentions radix-ui.",
    ],
    image: {
      src: "/images/resources/radix-and-base-ui.png",
      alt: "One shadcn add command resolving to the Base UI build for a base-nova project and the Radix build for radix-nova and new-york, with a blue card labelled Same command, beside the headline One command. Two libraries.",
    },
  },
  {
    slug: "what-goes-into-one-component",
    title: "What goes into one drift-ui component",
    description:
      "The trace waterfall installs as two files. Its pull request changed 16. A walk through each one, and the six bugs review caught before merge.",
    publishedAt: "2026-11-09",
    readMinutes: 5,
    author: GAUTAM_ANAND,
    tags: ["Contributing", "drift-ui"],
    tldr: [
      "Users install two files. The pull request also touched the registry manifest, docs, agent docs, the keyboard map, tests and the README.",
      "Pure logic in a lib file meant 15 of the 22 tests needed no rendering.",
      "Review found six bugs, including a two-span parent loop that emptied the whole tree.",
      "Insert into every list alphabetically, because a test fails if you append.",
    ],
    image: {
      src: "/images/resources/what-goes-into-one-component.png",
      alt: "A pull request listing trace waterfall files with their added lines, and a blue card labelled 16 files changed, beside the headline Two files to install. Sixteen to ship.",
    },
  },
  {
    slug: "fixing-our-accessibility-tree",
    title: "How we fixed the accessibility tree on drift-ui",
    description:
      "Lighthouse gave our home page 88 for Accessibility. What failed, how we fixed it across 74 component pages, and which numbers didn’t move.",
    publishedAt: "2026-11-01",
    readMinutes: 5,
    author: GAUTAM_ANAND,
    tags: ["Accessibility", "drift-ui"],
    tldr: [
      "Accessibility went from 88 to 100 and Agentic Browsing from 2 of 3 to 3 of 3 on the live site.",
      "Most fixes were names: use sr-only instead of hidden, and don’t let aria-label replace visible text.",
      "Performance stayed at 59 to 76 on cloud machines, and Largest Contentful Paint went up in three regions.",
      "A score of 100 doesn’t cover everything. One real bug we fixed isn’t counted in the score at all.",
    ],
    image: {
      src: "/images/resources/accessibility-tree-fix.png",
      alt: "An accessibility tree listing a tab, two buttons and a textbox, with a blue card labelled Well-formed drifting onto it, beside the headline Lighthouse said 88. The tree said why.",
    },
  },
  {
    slug: "college-students-guide",
    title: "A college student’s guide to open source",
    description:
      "A week-by-week plan that fits around classes and exams, plus student benefits, resume wording and the dates worth putting in your calendar.",
    publishedAt: "2026-10-18",
    readMinutes: 4,
    author: GAUTAM_ANAND,
    tags: ["Open source", "Students"],
    tldr: [
      "Two or three hours a week across one semester can get a pull request merged.",
      "Keep midterm weeks free, and if you can’t finish a claimed issue, say so on the issue.",
      "Claim your GitHub student benefits in week one.",
      "On your resume, link the merged pull request and say what changed.",
    ],
    image: {
      src: "/images/resources/college-students-guide.png",
      alt: "A fourteen-week semester grid with two free weeks and a blue card labelled Merged drifting into the final slot, beside the headline One semester, one merged PR.",
    },
  },
  {
    slug: "using-a-coding-agent",
    title: "How to use a coding agent on an open source issue",
    description:
      "What an agent can do on your contribution, what stays with you, and how drift-ui sets agents up with AGENTS.md.",
    publishedAt: "2026-10-05",
    readMinutes: 3,
    author: GAUTAM_ANAND,
    tags: ["Coding agents", "Contributing"],
    tldr: [
      "Check the project’s AI policy first. Zig bans LLM use, and drift-ui allows agents.",
      "Point the agent at AGENTS.md and keep the decisions, like picking and claiming an issue, for yourself.",
      "Read the whole diff before you push, and answer review comments yourself.",
    ],
    image: {
      src: "/images/resources/using-a-coding-agent.png",
      alt: "A terminal running the work-on-issue command and stopping to ask for review, with a blue card labelled Your review, beside the headline The agent writes, you own the PR.",
    },
  },
  {
    slug: "what-a-maintainer-checks",
    title: "What a maintainer checks in your first PR",
    description:
      "The checks a pull request goes through on drift-ui, shown on a real one: the issue link, the scope, the tests and the known gaps.",
    publishedAt: "2026-09-22",
    readMinutes: 3,
    author: GAUTAM_ANAND,
    tags: ["Contributing", "drift-ui"],
    tldr: [
      "Link an issue, stay inside its scope, and explain what the diff can’t show.",
      "Give numbers for any new dependency, test keyboard use, and make sure CI passes.",
      "List what you didn’t do. You won’t lose points for naming a gap.",
    ],
    image: {
      src: "/images/resources/what-a-maintainer-checks.png",
      alt: "A pull request checklist with every item ticked and a blue card labelled Ready to merge, beside the headline Answer the review before it starts.",
    },
  },
  {
    slug: "what-is-open-source",
    title: "What open source is and how to contribute",
    description:
      "A guide for students: what open source means, how a pull request works from fork to merge, and why Hacktoberfest stopped counting pull requests in 2026.",
    publishedAt: "2026-09-09",
    readMinutes: 6,
    author: GAUTAM_ANAND,
    tags: ["Contributing", "Open source", "Students"],
    tldr: [
      "Open source means the license lets anyone use, study, change and share the code. A public repo with no license doesn’t count.",
      "A contribution works the same way on most GitHub projects: find an issue, fork, branch, open a pull request and answer the review.",
      "You don’t have to write code. Docs, translations, bug reports and triage all help.",
      "Hacktoberfest stopped counting pull requests in 2026, so “four PRs for a T-shirt” advice is out of date.",
    ],
    image: {
      src: "/images/resources/what-is-open-source.png",
      alt: "A one-line README fix shown as a diff, with a blue card labelled Merged drifting onto it, beside the headline Your first pull request can be one line.",
    },
  },
  {
    slug: "building-drift-ui-in-the-open",
    title: "Building drift-ui in the open",
    description:
      "How an idea between two flatmates became an open source component registry, and why we want first-time contributors working on it.",
    publishedAt: "2026-08-27",
    readMinutes: 1,
    author: GAUTAM_ANAND,
    tags: ["drift-ui", "Open source"],
    tldr: [
      "drift-ui started as an idea between two flatmates, and the repo went public on October 31.",
      "It’s an MIT-licensed registry of components shadcn/ui doesn’t have.",
      "We’re building it in the open so people can learn on real code, and first-time contributors are welcome.",
    ],
    image: {
      src: "/images/resources/building-drift-ui-in-the-open.png",
      alt: "A grid of drift-ui components with one empty slot and a blue card labelled Your first PR drifting into it, beside the headline The next one is yours to build.",
    },
  },
]

const DATE_FORMAT = new Intl.DateTimeFormat("en", {
  dateStyle: "long",
  timeZone: "UTC",
})

export function resourcePath(slug: string) {
  return `/resources/${slug}`
}

export function resourceTagPath(tag: ResourceTag) {
  return `/resources?tag=${encodeURIComponent(tag)}`
}

export function resourceSearchText({
  title,
  description,
  author,
  tags,
  tldr,
}: Resource) {
  return [title, description, author.name, author.login, ...tags, ...tldr]
    .join(" ")
    .toLowerCase()
}

export function findResource(slug: string) {
  return RESOURCES.find((resource) => resource.slug === slug)
}

export function formatResourceDate(publishedAt: string) {
  return DATE_FORMAT.format(new Date(publishedAt))
}

export function headingId(heading: string) {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
}

export function nextResource(slug: string) {
  const index = RESOURCES.findIndex((resource) => resource.slug === slug)
  const next = RESOURCES[(index + 1) % RESOURCES.length]

  return next.slug === slug ? undefined : next
}
