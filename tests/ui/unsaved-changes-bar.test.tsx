import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { describe, expect, it, vi } from "vitest"

import { UnsavedChangesBar } from "@/registry/default/ui/unsaved-changes-bar"

describe("UnsavedChangesBar", () => {
  it("stays hidden when clean and announces politely without stealing focus when dirty", () => {
    const { rerender } = render(
      <div>
        <input aria-label="Workspace name" />
        <UnsavedChangesBar
          placement="container"
          dirty={false}
          onSave={() => {}}
          onDiscard={() => {}}
        />
      </div>
    )

    expect(screen.queryByRole("region", { name: "Unsaved changes" })).toBeNull()
    expect(screen.getByRole("status")).toHaveTextContent("")

    const input = screen.getByLabelText("Workspace name")
    input.focus()
    expect(input).toHaveFocus()

    rerender(
      <div>
        <input aria-label="Workspace name" />
        <UnsavedChangesBar
          placement="container"
          dirty
          onSave={() => {}}
          onDiscard={() => {}}
        />
      </div>
    )

    expect(
      screen.getByRole("region", { name: "Unsaved changes" })
    ).toBeInTheDocument()
    expect(screen.getByRole("status")).toHaveTextContent(
      "You have unsaved changes"
    )
    expect(input).toHaveFocus()
  })

  it("calls onSave and onDiscard on button clicks and disables actions while saving", async () => {
    const user = userEvent.setup()
    const onSave = vi.fn()
    const onDiscard = vi.fn()

    const { rerender } = render(
      <UnsavedChangesBar
        placement="container"
        dirty
        onSave={onSave}
        onDiscard={onDiscard}
        className="custom-bar"
        data-testid="bar-root"
      />
    )

    expect(screen.getByTestId("bar-root")).toHaveClass("custom-bar")

    await user.click(screen.getByRole("button", { name: "Discard" }))
    await user.click(screen.getByRole("button", { name: "Save" }))
    expect(onDiscard).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledTimes(1)

    rerender(
      <UnsavedChangesBar
        placement="container"
        dirty
        saving
        onSave={onSave}
        onDiscard={onDiscard}
      />
    )

    expect(screen.getByRole("button", { name: "Discard" })).toBeDisabled()
    const savingBtn = screen.getByRole("button", { name: "Saving..." })
    expect(savingBtn).toBeDisabled()
    expect(savingBtn).toHaveAttribute("aria-busy", "true")
  })

  it("saves on Ctrl+S or Cmd+S only while dirty and not saving", () => {
    const onSave = vi.fn()
    const { rerender } = render(
      <UnsavedChangesBar
        placement="container"
        dirty={false}
        onSave={onSave}
        onDiscard={() => {}}
      />
    )

    fireEvent.keyDown(window, { key: "s", ctrlKey: true })
    expect(onSave).not.toHaveBeenCalled()

    rerender(
      <UnsavedChangesBar
        placement="container"
        dirty
        onSave={onSave}
        onDiscard={() => {}}
      />
    )

    const ctrlEvent = new KeyboardEvent("keydown", {
      key: "s",
      ctrlKey: true,
      cancelable: true,
    })
    window.dispatchEvent(ctrlEvent)
    expect(ctrlEvent.defaultPrevented).toBe(true)
    expect(onSave).toHaveBeenCalledTimes(1)

    const metaEvent = new KeyboardEvent("keydown", {
      key: "s",
      metaKey: true,
      cancelable: true,
    })
    window.dispatchEvent(metaEvent)
    expect(metaEvent.defaultPrevented).toBe(true)
    expect(onSave).toHaveBeenCalledTimes(2)

    fireEvent.keyDown(window, { key: "s", ctrlKey: true, shiftKey: true })
    fireEvent.keyDown(window, { key: "s", ctrlKey: true, altKey: true })
    const prePreventedEvent = new KeyboardEvent("keydown", {
      key: "s",
      ctrlKey: true,
      cancelable: true,
    })
    prePreventedEvent.preventDefault()
    window.dispatchEvent(prePreventedEvent)
    expect(onSave).toHaveBeenCalledTimes(2)

    rerender(
      <UnsavedChangesBar
        placement="container"
        dirty
        saving
        onSave={onSave}
        onDiscard={() => {}}
      />
    )

    const savingEvent = new KeyboardEvent("keydown", {
      key: "s",
      ctrlKey: true,
      cancelable: true,
    })
    window.dispatchEvent(savingEvent)
    expect(savingEvent.defaultPrevented).toBe(true)
    expect(onSave).toHaveBeenCalledTimes(2)
  })

  it("warns via beforeunload while dirty unless warnOnUnload is false", () => {
    const { rerender } = render(
      <UnsavedChangesBar
        placement="container"
        dirty
        onSave={() => {}}
        onDiscard={() => {}}
      />
    )

    const dirtyEvent = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(dirtyEvent)
    expect(dirtyEvent.defaultPrevented).toBe(true)

    rerender(
      <UnsavedChangesBar
        placement="container"
        dirty
        warnOnUnload={false}
        onSave={() => {}}
        onDiscard={() => {}}
      />
    )

    const disabledEvent = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(disabledEvent)
    expect(disabledEvent.defaultPrevented).toBe(false)

    rerender(
      <UnsavedChangesBar
        placement="container"
        dirty={false}
        onSave={() => {}}
        onDiscard={() => {}}
      />
    )

    const cleanEvent = new Event("beforeunload", { cancelable: true })
    window.dispatchEvent(cleanEvent)
    expect(cleanEvent.defaultPrevented).toBe(false)
  })

  it("portals to document.body in viewport placement and exits when clean", async () => {
    const { container, rerender } = render(
      <UnsavedChangesBar dirty onSave={() => {}} onDiscard={() => {}} />
    )

    const region = screen.getByRole("region", { name: "Unsaved changes" })
    expect(container.contains(region)).toBe(false)
    expect(document.body.contains(region)).toBe(true)

    rerender(
      <UnsavedChangesBar dirty={false} onSave={() => {}} onDiscard={() => {}} />
    )

    await waitFor(() =>
      expect(
        screen.queryByRole("region", { name: "Unsaved changes" })
      ).toBeNull()
    )
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(
      <UnsavedChangesBar
        placement="container"
        dirty
        onSave={() => {}}
        onDiscard={() => {}}
      />
    )

    const results = await axe.run(container)
    expect(results.violations).toEqual([])
  })
})
