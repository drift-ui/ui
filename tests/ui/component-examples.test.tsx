import { existsSync, readdirSync } from "node:fs"
import { render } from "@testing-library/react"
import axe from "axe-core"
import { describe, expect, it } from "vitest"

import { loadDemo } from "@/components/docs/demo-loader"
import { AccountSecurityCard } from "@/components/showcase/cards/account-security-card"
import { CATALOG } from "@/lib/catalog"
import type { ComponentExample } from "@/lib/component-docs"
import { demoFilePath, type DemoRef } from "@/lib/demo-ref"

const FOLDERS = readdirSync("components/preview/examples")

function libraryDemo(slug: string, example?: string): DemoRef {
  const base: DemoRef = { slug, example, library: "base" }
  if (process.env.UI_PRIMITIVES === "base" && existsSync(demoFilePath(base))) {
    return base
  }

  return { slug, example, library: "radix" }
}

const LIBRARY_PREVIEWS = await Promise.all(
  CATALOG.map(
    async ({ slug }) => [slug, await loadDemo(libraryDemo(slug))] as const
  )
)

const EXAMPLES = (
  await Promise.all(
    FOLDERS.map(async (slug) => {
      const { examples }: { examples: ComponentExample[] } = await import(
        `@/components/preview/examples/${slug}/index.ts`
      )

      return Promise.all(
        examples.map(
          async ({ id }) =>
            [`${slug}/${id}`, await loadDemo(libraryDemo(slug, id))] as const
        )
      )
    })
  )
).flat()

function expectNoPrefilledPasswords(container: HTMLElement) {
  const passwords = container.querySelectorAll<HTMLInputElement>(
    'input[type="password"]'
  )

  expect([...passwords].map((input) => input.value).join("")).toBe("")
}

describe("component examples", () => {
  it("covers every catalog component", () => {
    expect([...FOLDERS].sort()).toEqual(
      CATALOG.map((entry) => entry.slug).sort()
    )
  })

  it.each(LIBRARY_PREVIEWS)(
    "%s preview gives browsers no password to save",
    (_, Preview) => {
      expectNoPrefilledPasswords(render(<Preview />).container)
    }
  )

  it("gives browsers no password to save in the showcase demos", () => {
    expectNoPrefilledPasswords(render(<AccountSecurityCard />).container)
  })

  it.each(EXAMPLES)("%s renders", async (_, Example) => {
    const { container } = render(<Example />)

    expect(container).not.toBeEmptyDOMElement()
    expectNoPrefilledPasswords(container)

    const { violations } = await axe.run(document.body, {
      rules: { region: { enabled: false } },
    })
    expect(
      violations.map(({ id, nodes }) => ({
        id,
        targets: nodes.map((node) => node.target.join(" ")),
      }))
    ).toEqual([])
  })
})
