import { render, screen, within } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { ContributorWall } from "@/components/contributors/contributor-wall"
import { DocsLayout } from "@/components/docs/docs-layout"
import { GuidePage } from "@/components/docs/guide-page"
import { ShadcnCommand } from "@/components/docs/shadcn-command"
import { SiteNav } from "@/components/landing/site-nav"
import { CATALOG } from "@/lib/catalog"

vi.mock("next/navigation", () => ({
  useParams: () => ({}),
  usePathname: () => "/docs",
  useRouter: () => ({ push: vi.fn() }),
}))

beforeEach(() => {
  HTMLElement.prototype.scrollTo = vi.fn()
})

afterEach(() => {
  delete (HTMLElement.prototype as Partial<HTMLElement>).scrollTo
  window.localStorage.clear()
})

describe("DocsLayout", () => {
  it("wraps the page in the docs sidebar and the site footer", () => {
    render(
      <DocsLayout>
        <p>Page body</p>
      </DocsLayout>
    )

    expect(screen.getByText("Page body")).toBeInTheDocument()
    const sidebar = screen.getAllByRole("navigation", { name: "Docs" }).at(-1)
    expect(
      within(sidebar!).getByRole("link", { name: "Introduction" })
    ).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("contentinfo")).toBeInTheDocument()
  })

  it("marks flagship components in the sidebar", () => {
    render(
      <DocsLayout>
        <p>Page body</p>
      </DocsLayout>
    )

    const sidebar = screen.getAllByRole("navigation", { name: "Docs" }).at(-1)
    const flagships = CATALOG.filter((entry) => entry.isFlagship)
    expect(flagships.length).toBeGreaterThan(0)
    for (const entry of flagships) {
      expect(
        within(sidebar!).getByRole("link", {
          name: (name) =>
            name
              .replace(/\s/g, "")
              .startsWith(`${entry.name}(flagship)`.replace(/\s/g, "")),
        })
      ).toBeInTheDocument()
    }
    expect(
      sidebar!.querySelectorAll('[data-slot="flagship-mark"]')
    ).toHaveLength(flagships.length)
  })
})

describe("GuidePage", () => {
  it("renders the title, the lead and a link to the next page", () => {
    render(
      <GuidePage
        title="Installation"
        lead="Three steps."
        sections={[{ id: "add", label: "Add a component" }]}
        next={{ href: "/components", label: "All components" }}
      >
        <section id="add">Steps</section>
      </GuidePage>
    )

    expect(
      screen.getByRole("heading", { level: 1, name: "Installation" })
    ).toBeInTheDocument()
    expect(screen.getByText("Three steps.")).toBeInTheDocument()
    expect(
      screen.getByRole("link", { name: /All components/ })
    ).toHaveAttribute("href", "/components")
  })
})

describe("ShadcnCommand", () => {
  it("builds the command for the chosen package manager", () => {
    window.localStorage.setItem("drift-ui:package-manager", "pnpm")
    render(<ShadcnCommand args="add @drift-ui/theme" />)

    expect(
      screen.getByRole("button", {
        name: "Copy pnpm dlx shadcn@latest add @drift-ui/theme",
      })
    ).toBeInTheDocument()
  })
})

describe("SiteNav", () => {
  it("floats as a rounded bar when asked", () => {
    render(<SiteNav floating />)

    expect(screen.getByRole("banner").firstElementChild).toHaveClass(
      "rounded-2xl"
    )
  })
})

describe("ContributorWall", () => {
  it("ranks the community and leaves the remaining seats open", () => {
    const { container } = render(
      <ContributorWall
        community={[{ login: "octocat", type: "User", contributions: 3 }]}
      />
    )

    expect(screen.getByRole("link", { name: /@octocat/ })).toHaveAttribute(
      "href",
      "https://github.com/octocat"
    )
    expect(screen.getAllByText("Open seat")).toHaveLength(4)
    expect(container.querySelector('[data-rank="01"]')).toBeInTheDocument()
  })
})
