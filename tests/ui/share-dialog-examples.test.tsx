import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { ShareDialogLinkAccessPreview } from "@/components/preview/examples/share-dialog/link-access"
import { ShareDialogPreview } from "@/components/preview/share-dialog-preview"

describe("ShareDialog previews", () => {
  it("invites a member and updates summary in ShareDialogPreview", async () => {
    const user = userEvent.setup()
    render(<ShareDialogPreview />)

    await user.click(screen.getByRole("button", { name: "Share" }))
    const dialog = screen.getByRole("dialog")

    const input = within(dialog).getByPlaceholderText("Add emails...")
    await user.type(input, "alex@acme.dev{Enter}")
    await user.click(within(dialog).getByRole("button", { name: "Invite" }))
    await user.click(within(dialog).getByRole("button", { name: "Done" }))

    await waitFor(() =>
      expect(screen.getByText(/4 members/)).toBeInTheDocument()
    )
  })

  it("renders ShareDialogLinkAccessPreview with public link role", async () => {
    const user = userEvent.setup()
    render(<ShareDialogLinkAccessPreview />)

    await user.click(screen.getByRole("button", { name: "Anyone with link" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByLabelText("Link access")).toHaveValue("anyone")
    expect(within(dialog).getByLabelText("Link role")).toHaveValue("viewer")
  })
})
