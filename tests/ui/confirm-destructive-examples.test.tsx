import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { ConfirmDestructivePreview } from "@/components/preview/confirm-destructive-preview"
import { ConfirmDestructiveAsyncErrorPreview } from "@/components/preview/examples/confirm-destructive/async-error"

describe("ConfirmDestructive previews", () => {
  it("deletes project and resets in ConfirmDestructivePreview", async () => {
    const user = userEvent.setup()
    render(<ConfirmDestructivePreview />)

    await user.click(screen.getByRole("button", { name: "Delete project" }))
    const dialog = screen.getByRole("alertdialog")
    await user.type(within(dialog).getByRole("textbox"), "acme-prod")
    await user.click(within(dialog).getByRole("button", { name: "Delete" }))

    await waitFor(() =>
      expect(screen.getByText("Project acme-prod deleted.")).toBeInTheDocument()
    )

    await user.click(screen.getByRole("button", { name: "Reset" }))
    expect(screen.getByRole("button", { name: "Delete project" })).toBeEnabled()
  })

  it("shows error on first attempt and succeeds on retry in ConfirmDestructiveAsyncErrorPreview", async () => {
    const user = userEvent.setup()
    render(<ConfirmDestructiveAsyncErrorPreview />)

    await user.click(screen.getByRole("button", { name: "Revoke API key" }))
    const dialog = screen.getByRole("alertdialog")
    await user.type(within(dialog).getByRole("textbox"), "prod_live_98a1")

    await user.click(within(dialog).getByRole("button", { name: "Revoke key" }))
    await waitFor(() =>
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Could not revoke key: active webhook still depends on it."
      )
    )

    await user.click(within(dialog).getByRole("button", { name: "Revoke key" }))
    await waitFor(() =>
      expect(
        screen.getByText("API key prod_live_98a1 revoked.")
      ).toBeInTheDocument()
    )
  })
})
