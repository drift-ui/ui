import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { describe, expect, it, vi } from "vitest"

import { Button } from "@/registry/default/ui/button"
import { ConfirmDestructive } from "@/registry/default/ui/confirm-destructive"

describe("ConfirmDestructive", () => {
  it("opens as alertdialog, focuses the text field, and requires exact case-sensitive match", async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()

    render(
      <ConfirmDestructive
        title="Delete project"
        resourceName="acme-prod"
        onConfirm={onConfirm}
        className="custom-dialog"
      >
        <Button variant="destructive">Delete project</Button>
      </ConfirmDestructive>
    )

    expect(screen.queryByRole("alertdialog")).toBeNull()

    await user.click(screen.getByRole("button", { name: "Delete project" }))

    const dialog = screen.getByRole("alertdialog")
    expect(dialog).toHaveClass("custom-dialog")

    const input = within(dialog).getByRole("textbox")
    await waitFor(() => expect(input).toHaveFocus())

    const confirmBtn = within(dialog).getByRole("button", { name: "Delete" })
    expect(confirmBtn).toBeDisabled()

    // Case-mismatch must stay disabled, and Enter must not submit
    await user.type(input, "ACME-PROD{Enter}")
    expect(confirmBtn).toBeDisabled()
    expect(onConfirm).not.toHaveBeenCalled()

    // Exact match enables confirm and Enter submits
    await user.clear(input)
    await user.type(input, "acme-prod{Enter}")
    expect(onConfirm).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  })

  it("allows pasting the resource name", async () => {
    const user = userEvent.setup()
    const onConfirm = vi.fn()

    render(
      <ConfirmDestructive
        title="Delete workspace"
        resourceName="team-alpha"
        onConfirm={onConfirm}
      >
        <Button variant="destructive">Delete workspace</Button>
      </ConfirmDestructive>
    )

    await user.click(screen.getByRole("button", { name: "Delete workspace" }))
    const dialog = screen.getByRole("alertdialog")
    const input = within(dialog).getByRole("textbox")

    await user.click(input)
    await user.paste("team-alpha")

    const confirmBtn = within(dialog).getByRole("button", { name: "Delete" })
    expect(confirmBtn).toBeEnabled()
    await user.click(confirmBtn)
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it("shows pending state while async onConfirm resolves and surfaces errors on rejection", async () => {
    const user = userEvent.setup()
    let rejectFirst!: (reason?: unknown) => void
    let resolveSecond!: () => void
    let callCount = 0

    const onConfirm = vi.fn(() => {
      callCount++
      if (callCount === 1) {
        return new Promise<void>((_, reject) => {
          rejectFirst = reject
        })
      }
      return new Promise<void>((resolve) => {
        resolveSecond = resolve
      })
    })

    render(
      <ConfirmDestructive
        title="Delete repository"
        resourceName="drift-ui/ui"
        onConfirm={onConfirm}
      >
        <Button variant="destructive">Delete repository</Button>
      </ConfirmDestructive>
    )

    await user.click(screen.getByRole("button", { name: "Delete repository" }))
    const dialog = screen.getByRole("alertdialog")
    const input = within(dialog).getByRole("textbox")
    await user.type(input, "drift-ui/ui")

    await user.click(within(dialog).getByRole("button", { name: "Delete" }))

    const pendingBtn = within(dialog).getByRole("button", {
      name: "Deleting...",
    })
    expect(pendingBtn).toBeDisabled()
    expect(pendingBtn).toHaveAttribute("aria-busy", "true")
    expect(
      within(dialog).getByRole("button", { name: "Cancel" })
    ).toBeDisabled()

    rejectFirst(new Error("Branch protection prevented deletion."))

    await waitFor(() => {
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Branch protection prevented deletion."
      )
    })
    expect(screen.getByRole("alertdialog")).toBeInTheDocument()

    // Retry succeeds and closes dialog
    await user.click(within(dialog).getByRole("button", { name: "Delete" }))
    resolveSecond()
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
  })

  it("resets confirmation input on cancel, restores focus to trigger, and supports controlled open state", async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()

    const { rerender } = render(
      <ConfirmDestructive
        title="Delete key"
        resourceName="key_123"
        open={false}
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      >
        <Button variant="destructive">Delete key</Button>
      </ConfirmDestructive>
    )

    expect(screen.queryByRole("alertdialog")).toBeNull()
    const triggerBtn = screen.getByRole("button", { name: "Delete key" })
    await user.click(triggerBtn)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(screen.queryByRole("alertdialog")).toBeNull()

    rerender(
      <ConfirmDestructive
        title="Delete key"
        resourceName="key_123"
        open
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      >
        <Button variant="destructive">Delete key</Button>
      </ConfirmDestructive>
    )

    const dialog = screen.getByRole("alertdialog")
    await user.type(within(dialog).getByRole("textbox"), "key_")
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)

    // Controlled close without calling handleOpenChange must still reset text & restore focus
    rerender(
      <ConfirmDestructive
        title="Delete key"
        resourceName="key_123"
        open={false}
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      >
        <Button variant="destructive">Delete key</Button>
      </ConfirmDestructive>
    )

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull())
    await waitFor(() => expect(triggerBtn).toHaveFocus())

    rerender(
      <ConfirmDestructive
        title="Delete key"
        resourceName="key_123"
        open
        onOpenChange={onOpenChange}
        onConfirm={() => {}}
      >
        <Button variant="destructive">Delete key</Button>
      </ConfirmDestructive>
    )

    expect(
      within(screen.getByRole("alertdialog")).getByRole("textbox")
    ).toHaveValue("")
  })

  it("rejects empty resourceName and prevents outer form submission from trigger", async () => {
    const user = userEvent.setup()
    const onOuterSubmit = vi.fn((event: React.FormEvent) =>
      event.preventDefault()
    )

    render(
      <form onSubmit={onOuterSubmit}>
        <ConfirmDestructive
          title="Delete empty"
          resourceName=""
          onConfirm={() => {}}
        >
          <Button variant="destructive">Delete empty</Button>
        </ConfirmDestructive>
      </form>
    )

    await user.click(screen.getByRole("button", { name: "Delete empty" }))
    expect(onOuterSubmit).not.toHaveBeenCalled()

    const dialog = screen.getByRole("alertdialog")
    expect(
      within(dialog).getByRole("button", { name: "Delete" })
    ).toBeDisabled()
  })

  it("passes axe accessibility checks when open", async () => {
    const { baseElement } = render(
      <ConfirmDestructive
        title="Delete project"
        resourceName="acme-prod"
        defaultOpen
        onConfirm={() => {}}
      >
        <Button variant="destructive">Delete project</Button>
      </ConfirmDestructive>
    )

    const results = await axe.run(baseElement, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
