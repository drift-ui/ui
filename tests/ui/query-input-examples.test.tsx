import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { loadDemo } from "@/components/docs/demo-loader"
import { QueryInputPreview as BaseUiQueryInputPreview } from "@/components/preview/base/query-input-preview"
import { QueryInputPreview } from "@/components/preview/query-input-preview"

function previews(id: string) {
  return Promise.all(
    (["radix", "base"] as const).map((library) =>
      loadDemo({ slug: "query-input", example: id, library })
    )
  )
}

const withFilterBuilderPreviews = await previews("with-filter-builder")

describe("QueryInput examples", () => {
  it.each([QueryInputPreview, BaseUiQueryInputPreview])(
    "filters the issue list and shows author names",
    async (Preview) => {
      const user = userEvent.setup()
      render(<Preview />)
      const input = screen.getByRole("combobox", { name: "Search issues" })

      expect(screen.getByText("Login page loops after SSO")).toBeInTheDocument()
      expect(screen.getByText("Noor Haddad")).toBeInTheDocument()

      await user.clear(input)
      await user.type(input, 'is:closed "login page"')
      expect(
        screen.getByText("Remember me checkbox on the login page")
      ).toBeInTheDocument()
      expect(
        screen.queryByText("Login page loops after SSO")
      ).not.toBeInTheDocument()

      await user.type(input, " nothing")
      expect(screen.getByText("No matching issues")).toBeInTheDocument()
    }
  )

  it.each(withFilterBuilderPreviews)(
    "rewrites the query when a chip is removed",
    async (Preview) => {
      const user = userEvent.setup()
      render(<Preview />)
      const input = screen.getByRole("combobox", { name: "Search accounts" })

      await user.click(
        screen.getByRole("button", { name: "Remove Status filter" })
      )

      expect(input).toHaveValue("seats:>10 acme")
    }
  )
})
