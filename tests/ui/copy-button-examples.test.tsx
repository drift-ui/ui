import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { CopyButtonWithLabelPreview } from "@/components/preview/examples/copy-button/with-label"

describe("CopyButton examples", () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it("reports a successful copy in the with-label example", async () => {
    const user = userEvent.setup()
    render(<CopyButtonWithLabelPreview />)
    expect(screen.getByText("Nothing copied yet")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Copy key" }))

    await waitFor(() =>
      expect(screen.getByText("Key copied")).toBeInTheDocument()
    )
  })

  it("reports a blocked clipboard in the with-label example", async () => {
    const user = userEvent.setup()
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("blocked")
    )
    render(<CopyButtonWithLabelPreview />)

    await user.click(screen.getByRole("button", { name: "Copy key" }))

    await waitFor(() =>
      expect(
        screen.getByText("Could not reach the clipboard")
      ).toBeInTheDocument()
    )
  })
})
