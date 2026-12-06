import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { UnsavedChangesBarNextjsNavigationPreview } from "@/components/preview/examples/unsaved-changes-bar/nextjs-navigation"
import { UnsavedChangesBarPreview } from "@/components/preview/unsaved-changes-bar-preview"

const pushMock = vi.fn()

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: pushMock,
  }),
}))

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
    await user.click(screen.getByRole("button", { name: "Save" }))
    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Unsaved changes" })
      ).toBeNull()
    )
    expect(nameInput).toHaveValue("Noor H.")
  })

  it("guards Next.js Link navigation while dirty in UnsavedChangesBarNextjsNavigationPreview", async () => {
    const user = userEvent.setup()
    pushMock.mockReset()
    render(<UnsavedChangesBarNextjsNavigationPreview />)

    const titleInput = screen.getByLabelText("Title")
    await user.type(titleInput, " (Draft)")

    await user.click(screen.getByRole("link", { name: "Back to components" }))
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Leave without saving changes?"
    )
    expect(pushMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Leave" }))
    expect(pushMock).toHaveBeenCalledWith("/components")
  })
})
