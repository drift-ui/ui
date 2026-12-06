import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { loadDemo } from "@/components/docs/demo-loader"

function previews(id: string) {
  return Promise.all(
    (["radix", "base"] as const).map((library) =>
      loadDemo({ slug: "template-input", example: id, library })
    )
  )
}

const controlledPreviews = await previews("controlled")
const unknownVariablesPreviews = await previews("unknown-variables")

describe("TemplateInput examples", () => {
  it.each(controlledPreviews)(
    "keeps unknown and inherited names in the controlled preview",
    async (Preview) => {
      const user = userEvent.setup()
      render(<Preview />)
      const input = screen.getByRole("textbox", { name: "Email subject" })

      await user.clear(input)
      await user.type(input, "{{{{first_name}} {{{{toString}}")

      expect(screen.getByText("Preview: Noor {{toString}}")).toBeInTheDocument()
    }
  )

  it.each(unknownVariablesPreviews)(
    "clears the warning once every variable is known",
    async (Preview) => {
      const user = userEvent.setup()
      render(<Preview />)
      const input = screen.getByRole("textbox", { name: "Webhook payload" })

      await user.clear(input)
      await user.type(input, "{{{{repo}}")

      expect(screen.getByText("Every variable is known.")).toBeInTheDocument()
      expect(input).toHaveAttribute("aria-invalid", "false")
    }
  )
})
