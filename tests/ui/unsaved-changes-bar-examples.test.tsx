import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { UnsavedChangesBarNextjsNavigationPreview } from "@/components/preview/examples/unsaved-changes-bar/nextjs-navigation"
import { UnsavedChangesBarPreview } from "@/components/preview/unsaved-changes-bar-preview"

describe("UnsavedChangesBar previews", () => {
  it("tracks form edits, discards, and saves in UnsavedChangesBarPreview", async () => {
    const user = userEvent.setup()
    render(<UnsavedChangesBarPreview />)

    const nameInput = screen.getByLabelText("Display name")
    expect(screen.queryByRole("region", { name: "Unsaved changes" })).toBeNull()

    await user.clear(nameInput)
    await user.type(nameInput, "Noor H.")
    expect(
      screen.getByRole("region", { name: "Unsaved changes" })
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Discard" }))
    expect(nameInput).toHaveValue("Noor Haddad")
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Unsaved changes" })
      ).toBeNull()
    )

    await user.clear(nameInput)
    await user.type(nameInput, "Noor H.")
    const emailInput = screen.getByLabelText("Email")
    await user.clear(emailInput)
    await user.type(emailInput, "noor.h@acme.dev")
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Unsaved changes" })
      ).toBeNull()
    )
    expect(nameInput).toHaveValue("Noor H.")
    expect(emailInput).toHaveValue("noor.h@acme.dev")
  })

  it("guards Next.js Link navigation while dirty in UnsavedChangesBarNextjsNavigationPreview", async () => {
    const user = userEvent.setup()
    render(<UnsavedChangesBarNextjsNavigationPreview />)

    const link = screen.getByRole("link", { name: "Back to components" })
    await user.click(link)
    expect(screen.queryByRole("alert")).toBeNull()

    const titleInput = screen.getByLabelText("Title")
    await user.type(titleInput, " (Draft)")

    // Modified click (Ctrl+click) should not be blocked
    await user.keyboard("{Control>}")
    await user.click(link)
    await user.keyboard("{/Control}")
    expect(screen.queryByRole("alert")).toBeNull()

    await user.click(link)
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Leave without saving changes?"
    )

    // Stay dismisses prompt without leaving
    await user.click(screen.getByRole("button", { name: "Stay" }))
    expect(screen.queryByRole("alert")).toBeNull()

    // Discard resets title
    await user.click(screen.getByRole("button", { name: "Discard" }))
    expect(titleInput).toHaveValue("Q4 Release Notes")

    // Edit and Save clears dirty state
    await user.type(titleInput, " v2")
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Unsaved changes" })
      ).toBeNull()
    )

    // Edit again, trigger prompt, and Leave
    await user.type(titleInput, " (Temp)")
    await user.click(link)
    await user.click(screen.getByRole("button", { name: "Leave" }))
    expect(screen.getByText(/Navigated to/)).toHaveTextContent(
      "Navigated to /components"
    )
  })
})
