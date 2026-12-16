import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AgentsSection } from "@/components/landing/agents-section"
import { CatalogBand } from "@/components/landing/catalog-band"
import { ClosingCta } from "@/components/landing/closing-cta"
import { CommunitySection } from "@/components/landing/community-section"
import { CopyCommand } from "@/components/landing/copy-command"
import { FlagshipSection } from "@/components/landing/flagship-section"
import { Hero } from "@/components/landing/hero"
import { InstallSection } from "@/components/landing/install-section"
import { buildAgentPrompt } from "@/lib/agent-docs/build-docs"
import { CATALOG, CATEGORIES, findEntry } from "@/lib/catalog"

const contributors = vi.hoisted(() => ({
  issues: [] as { number: number; title: string; url: string }[],
  community: [] as { login: string; contributions: number }[],
}))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock("@/lib/contributors", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/contributors")>()),
  fetchFirstIssues: async () => contributors.issues,
  fetchCommunity: async () => contributors.community,
}))

afterEach(() => {
  contributors.issues = []
  contributors.community = []
  window.localStorage.clear()
})

describe("Hero", () => {
  it("leads with the headline, the catalog count and the browse link", () => {
    render(<Hero />)

    expect(
      screen.getByRole("heading", { level: 1, name: /The components/ })
    ).toBeInTheDocument()
    expect(
      screen.getByText(new RegExp(`^${CATALOG.length} components for`))
    ).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: "Browse components" })
    ).toHaveAttribute("href", "/components")
  })

  it("names and links every part of the dashboard", () => {
    const name = findEntry("trace-waterfall")?.name
    render(<Hero />)

    expect(name).toBeTruthy()
    expect(screen.getByRole("link", { name })).toHaveAttribute(
      "href",
      "/components/trace-waterfall"
    )
    expect(screen.queryByRole("searchbox")).not.toBeInTheDocument()
  })
})

describe("CatalogBand", () => {
  it("links every category to the filtered components page", () => {
    render(<CatalogBand />)

    for (const category of CATEGORIES) {
      const total = CATALOG.filter(
        (entry) => entry.category === category.id
      ).length
      const link = screen.getByRole("link", {
        name: new RegExp(`^${total}\\s*${category.label}`),
      })

      expect(link).toHaveAttribute(
        "href",
        `/components?category=${category.id}`
      )
    }
  })

  it("names flagships first and counts the rest", () => {
    render(<CatalogBand />)

    const inputs = CATALOG.filter((entry) => entry.category === "inputs")
    const flagship = inputs.find((entry) => entry.isFlagship)
    const tile = screen.getByRole("link", { name: /Inputs/ }).closest("li")

    expect(tile).toHaveTextContent(
      new RegExp(`${flagship?.name}.*and ${inputs.length - 5} more`)
    )
  })
})

describe("FlagshipSection", () => {
  const flagships = CATALOG.filter((entry) => entry.isFlagship)

  function docsLink(name = "") {
    return screen.getByRole("link", { name: `Docs and source for ${name}` })
  }

  it("gives every flagship a tab and links the selected one", async () => {
    const user = userEvent.setup()
    const last = flagships.at(-1)
    render(<FlagshipSection />)

    expect(
      screen.getAllByRole("tab").map((tab) => tab.getAttribute("aria-label"))
    ).toEqual(flagships.map((entry) => entry.name))
    expect(docsLink(flagships[0]?.name)).toHaveAttribute(
      "href",
      `/components/${flagships[0]?.slug}`
    )

    await user.click(screen.getByRole("tab", { name: last?.name }))

    expect(screen.getByRole("tab", { name: last?.name })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    expect(docsLink(last?.name)).toHaveAttribute(
      "href",
      `/components/${last?.slug}`
    )
    expect(
      screen.getAllByRole("link", { name: /^Docs and source/ })
    ).toHaveLength(1)
  })

  it("moves between flagships with the arrow keys", async () => {
    const user = userEvent.setup()
    const [first, second] = flagships
    render(<FlagshipSection />)

    await user.click(screen.getByRole("tab", { name: first?.name }))
    await user.keyboard("{ArrowDown}")

    expect(screen.getByRole("tab", { name: second?.name })).toHaveFocus()
    expect(screen.getByRole("tab", { name: second?.name })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    expect(docsLink(second?.name)).toBeInTheDocument()
  })

  it("puts each preview inside the showcase theme scope", () => {
    const { container } = render(<FlagshipSection />)

    expect(
      container.querySelectorAll('[role="tabpanel"] [data-theme-scope]')
    ).toHaveLength(1)
  })

  it("describes each tab with its catalog description", () => {
    render(<FlagshipSection />)

    for (const entry of flagships) {
      expect(
        screen.getByRole("tab", { name: entry.name })
      ).toHaveAccessibleDescription(entry.description)
    }
  })
})

describe("InstallSection", () => {
  it("rewrites every command for the chosen package manager", async () => {
    const user = userEvent.setup()
    render(<InstallSection />)

    expect(
      screen.getByRole("button", { name: /Copy npx shadcn@latest init/ })
    ).toBeInTheDocument()

    await user.click(screen.getByRole("radio", { name: "pnpm" }))

    expect(
      screen.getByRole("button", { name: /Copy pnpm dlx shadcn@latest init/ })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("button", {
        name: /Copy pnpm dlx shadcn@latest add @drift-ui\/tags-input/,
      })
    ).toBeInTheDocument()
  })
})

describe("AgentsSection", () => {
  it("copies the agent prompt and links the machine-readable docs", async () => {
    const user = userEvent.setup()
    render(<AgentsSection />)

    await user.click(screen.getByRole("button", { name: "Copy prompt" }))

    expect(await navigator.clipboard.readText()).toBe(buildAgentPrompt())
    expect(
      screen.getByRole("link", { name: /llms-full\.txt/ })
    ).toHaveAttribute("href", "/llms-full.txt")
    expect(
      screen.getByRole("button", {
        name: "Copy npx shadcn@latest mcp init --client claude",
      })
    ).toBeInTheDocument()
  })
})

describe("CopyCommand", () => {
  it("copies the full command from the icon-only button", async () => {
    const user = userEvent.setup()
    render(<CopyCommand iconOnly command="npx shadcn add @drift-ui/rating" />)

    const button = screen.getByRole("button", {
      name: "Copy npx shadcn add @drift-ui/rating",
    })
    expect(button).not.toHaveTextContent("npx")

    await user.click(button)

    expect(await navigator.clipboard.readText()).toBe(
      "npx shadcn add @drift-ui/rating"
    )
    expect(screen.getByRole("status")).toHaveTextContent("Copied to clipboard")
  })
})

describe("ClosingCta", () => {
  it("links to the catalog and the component request template", () => {
    render(<ClosingCta />)

    expect(
      screen.getByRole("link", { name: "Browse components" })
    ).toHaveAttribute("href", "/components")
    expect(screen.getByRole("link", { name: /Request one/ })).toHaveAttribute(
      "href",
      "https://github.com/drift-ui/ui/issues/new?template=component_request.yml"
    )
  })
})

describe("CommunitySection", () => {
  it("lists good first issues beside both maintainers", async () => {
    contributors.issues = [
      { number: 126, title: "Add confirm-destructive", url: "https://x/126" },
    ]
    contributors.community = [{ login: "someone", contributions: 3 }]
    render(await CommunitySection())

    expect(screen.getByRole("link", { name: /#126/ })).toHaveAttribute(
      "href",
      "https://x/126"
    )
    expect(screen.getByRole("link", { name: /Gautam Anand/ })).toHaveAttribute(
      "href",
      "https://github.com/localhostd3veloper"
    )
    expect(
      screen.getByRole("link", { name: /Syed Fahad Junaid/ })
    ).toHaveAttribute("href", "https://github.com/syedfahadjunaid")
    expect(
      screen.getByRole("link", { name: /3 people have shipped code/ })
    ).toHaveAttribute("href", "/contributors")
  })

  it("points at all open issues when no first issue is free", async () => {
    render(await CommunitySection())

    const empty = screen.getByText(/No good first issues to show/)
    expect(within(empty).getByRole("link")).toHaveAttribute(
      "href",
      "https://github.com/drift-ui/ui/issues"
    )
  })
})
