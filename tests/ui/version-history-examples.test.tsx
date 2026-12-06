import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { VersionHistoryAsyncFetchPreview } from "@/components/preview/examples/version-history/async-fetch"
import { VersionHistoryPreview } from "@/components/preview/version-history-preview"

describe("VersionHistory previews", () => {
  it("restores a selected version after confirmation in VersionHistoryPreview", async () => {
    const user = userEvent.setup()
    render(<VersionHistoryPreview />)

    await user.click(screen.getByRole("button", { name: "Restore" }))
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Restore version",
      })
    )

    expect(screen.getByText("Restored:").closest("p")).toHaveTextContent(
      /^Restored: Staging soak$/
    )
  })

  it("loads async content in VersionHistoryAsyncFetchPreview", async () => {
    render(<VersionHistoryAsyncFetchPreview />)

    await waitFor(() => {
      expect(
        screen.getByRole("table", { name: "Version comparison diff" })
      ).toHaveTextContent("Keep summary under 25 words.")
    })
  })
})
