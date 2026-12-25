import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { FormulaInputCustomFunctionsPreview } from "@/components/preview/examples/formula-input/custom-functions"
import { FormulaInputSyntaxTreePreview } from "@/components/preview/examples/formula-input/syntax-tree"
import { FormulaInputPreview } from "@/components/preview/formula-input-preview"

describe("FormulaInput examples", () => {
  it("lists the errors, then the result type once they are fixed", async () => {
    const user = userEvent.setup()
    render(<FormulaInputPreview />)
    const input = screen.getByRole("textbox", { name: "Monthly total" })

    expect(screen.getByRole("listitem")).toHaveTextContent(
      "Cannot add number and string"
    )
    await user.clear(input)
    expect(screen.getByText("Type a formula")).toBeInTheDocument()
    await user.type(input, "seats * 2")
    expect(screen.getByText("Returns a number")).toBeInTheDocument()
    expect(screen.queryByRole("listitem")).not.toBeInTheDocument()
  })

  it("checks calls to a custom function", async () => {
    const user = userEvent.setup()
    render(<FormulaInputCustomFunctionsPreview />)
    const input = screen.getByRole("textbox", { name: "Value in US dollars" })

    expect(input).toBeValid()
    await user.clear(input)
    await user.type(input, "CONVERT(1, 2")
    expect(input).toHaveAccessibleDescription(
      "2 errors: CONVERT takes at least 3 arguments, got 2. CONVERT expects a string for from, got a number"
    )
  })

  it("prints the tree", () => {
    render(<FormulaInputSyntaxTreePreview />)

    expect(screen.getByLabelText("Parsed result")).toHaveTextContent(
      '"kind": "call", "name": "ROUND"'
    )
  })
})
