import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it } from "vitest"

import {
  StyleLibraryControl,
  StyleValueField,
} from "@/components/docs/style-value-field"
import { readRememberedLibrary } from "@/lib/primitive-library"

afterEach(() => {
  document.cookie = "drift-ui-primitives=; max-age=0; path=/"
})

describe("StyleValueField", () => {
  it("shows the Base UI value until Radix is chosen, then remembers it", async () => {
    const user = userEvent.setup()
    render(
      <>
        <StyleLibraryControl />
        <StyleValueField styleId="maia" />
      </>
    )

    expect(screen.getByText('"base-maia"')).toBeInTheDocument()

    await user.click(screen.getByRole("radio", { name: "Radix UI" }))

    expect(screen.getByText('"radix-maia"')).toBeInTheDocument()
    expect(readRememberedLibrary(document.cookie)).toBe("radix")
  })

  it("copies the style value and announces it", async () => {
    const user = userEvent.setup()
    render(<StyleValueField styleId="lyra" />)

    await user.click(screen.getByRole("button", { name: "Copy base-lyra" }))

    expect(await navigator.clipboard.readText()).toBe("base-lyra")
    expect(screen.getByRole("status")).toHaveTextContent("Copied base-lyra")
  })
})

describe("readRememberedLibrary", () => {
  it("falls back to Base UI for a missing or unknown value", () => {
    expect(readRememberedLibrary("")).toBe("base")
    expect(readRememberedLibrary("drift-ui-primitives=vue")).toBe("base")
    expect(readRememberedLibrary("a=1; drift-ui-primitives=radix")).toBe(
      "radix"
    )
    expect(readRememberedLibrary("a=1;drift-ui-primitives=radix")).toBe(
      "radix"
    )
  })
})
