import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { CopyButton } from "@/registry/default/ui/copy-button"

const COMMAND = "npx shadcn add @drift-ui/cron-input"

function setup() {
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
}

describe("CopyButton", () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("is an icon button named Copy when it has no children", () => {
    render(<CopyButton value={COMMAND} />)

    const button = screen.getByRole("button", { name: "Copy" })
    expect(button).toHaveAttribute("type", "button")
    expect(button).toHaveAttribute("data-state", "idle")
  })

  it("uses its children as the name and keeps the icon", () => {
    render(<CopyButton value={COMMAND}>Copy key</CopyButton>)

    const button = screen.getByRole("button", { name: "Copy key" })
    expect(button.querySelector("svg")).toBeInTheDocument()
  })

  it("copies the value, announces it and calls onCopy", async () => {
    const user = setup()
    const onCopy = vi.fn()
    render(<CopyButton value={COMMAND} onCopy={onCopy} />)

    await user.click(screen.getByRole("button", { name: "Copy" }))

    expect(await navigator.clipboard.readText()).toBe(COMMAND)
    await waitFor(() => expect(onCopy).toHaveBeenCalledWith(COMMAND))
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "copied")
    expect(screen.getByText("Copied")).toHaveAttribute("aria-live", "polite")
  })

  it("copies from the keyboard", async () => {
    const user = setup()
    render(<CopyButton value={COMMAND} />)

    const write = vi.spyOn(navigator.clipboard, "writeText")

    await user.tab()
    expect(screen.getByRole("button", { name: "Copy" })).toHaveFocus()
    await user.keyboard("{Enter}")

    expect(await navigator.clipboard.readText()).toBe(COMMAND)
    expect(screen.getByText("Copied")).toBeInTheDocument()
    expect(write).toHaveBeenCalledTimes(1)

    await user.keyboard(" ")
    await waitFor(() => expect(write).toHaveBeenCalledTimes(2))
    expect(write).toHaveBeenLastCalledWith(COMMAND)
  })

  it("keeps the Copy name when the children render nothing", () => {
    const hasLabel = false
    render(<CopyButton value={COMMAND}>{hasLabel && "Copy key"}</CopyButton>)

    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument()
  })

  it("clears the copied state when the value changes", async () => {
    const user = setup()
    const { rerender } = render(<CopyButton value={COMMAND} />)

    await user.click(screen.getByRole("button", { name: "Copy" }))
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "copied")

    rerender(<CopyButton value="another value" />)

    expect(screen.getByRole("button")).toHaveAttribute("data-state", "idle")
    expect(screen.queryByText("Copied")).not.toBeInTheDocument()
  })

  it("returns to idle after the reset delay", async () => {
    const user = setup()
    render(<CopyButton value={COMMAND} />)

    await user.click(screen.getByRole("button", { name: "Copy" }))
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "copied")

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })

    expect(screen.getByRole("button")).toHaveAttribute("data-state", "idle")
    expect(screen.queryByText("Copied")).not.toBeInTheDocument()
  })

  it("shows an error state and calls onError when the clipboard rejects", async () => {
    const user = setup()
    const error = new DOMException("Denied", "NotAllowedError")
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(error)
    const onCopy = vi.fn()
    const onError = vi.fn()
    render(<CopyButton value={COMMAND} onCopy={onCopy} onError={onError} />)

    await user.click(screen.getByRole("button", { name: "Copy" }))

    await waitFor(() => expect(onError).toHaveBeenCalledWith(error))
    expect(onCopy).not.toHaveBeenCalled()
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "error")
    expect(screen.getByText("Copy failed")).toHaveAttribute(
      "aria-live",
      "polite"
    )
    expect(screen.queryByText("Copied")).not.toBeInTheDocument()

    await act(async () => {
      await vi.advanceTimersByTimeAsync(2000)
    })
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "idle")
  })

  it("does not throw when onError is omitted", async () => {
    const user = setup()
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(
      new Error("no")
    )
    render(<CopyButton value={COMMAND} />)

    await user.click(screen.getByRole("button", { name: "Copy" }))

    await waitFor(() =>
      expect(screen.getByRole("button")).toHaveAttribute("data-state", "error")
    )
  })

  it("stays copied when an earlier write rejects after a later one succeeds", async () => {
    const user = setup()
    const error = new DOMException("Denied", "NotAllowedError")
    let rejectFirst!: (reason: unknown) => void
    const write = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockReturnValueOnce(
        new Promise<void>((_, reject) => {
          rejectFirst = reject
        })
      )
      .mockResolvedValueOnce(undefined)
    const onCopy = vi.fn()
    const onError = vi.fn()
    render(<CopyButton value={COMMAND} onCopy={onCopy} onError={onError} />)

    const button = screen.getByRole("button", { name: "Copy" })
    await user.click(button)
    await user.click(button)
    expect(write).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(button).toHaveAttribute("data-state", "copied"))

    await act(async () => {
      rejectFirst(error)
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(onError).toHaveBeenCalledTimes(1)
    expect(onError).toHaveBeenCalledWith(error)
    expect(onCopy).toHaveBeenCalledTimes(1)
    expect(button).toHaveAttribute("data-state", "copied")
    expect(screen.getByText("Copied")).toHaveAttribute("aria-live", "polite")
    expect(screen.queryByText("Copy failed")).not.toBeInTheDocument()
  })

  it("starts no timer when a write rejects after unmount", async () => {
    const user = setup()
    let rejectWrite!: (reason: unknown) => void
    vi.spyOn(navigator.clipboard, "writeText").mockReturnValueOnce(
      new Promise<void>((_, reject) => {
        rejectWrite = reject
      })
    )
    const onError = vi.fn()
    const { unmount } = render(<CopyButton value={COMMAND} onError={onError} />)

    await user.click(screen.getByRole("button", { name: "Copy" }))
    unmount()
    const timersAfterUnmount = vi.getTimerCount()

    await act(async () => {
      rejectWrite(new Error("no"))
      await vi.advanceTimersByTimeAsync(0)
    })

    expect(onError).toHaveBeenCalledTimes(1)
    expect(vi.getTimerCount()).toBe(timersAfterUnmount)
  })

  it("skips copying when onClick prevents default", async () => {
    const user = setup()
    const write = vi.spyOn(navigator.clipboard, "writeText")
    render(
      <CopyButton value={COMMAND} onClick={(event) => event.preventDefault()} />
    )

    await user.click(screen.getByRole("button", { name: "Copy" }))

    expect(write).not.toHaveBeenCalled()
    expect(screen.getByRole("button")).toHaveAttribute("data-state", "idle")
  })

  it("does not copy while disabled", async () => {
    const user = setup()
    const write = vi.spyOn(navigator.clipboard, "writeText")
    render(<CopyButton value={COMMAND} disabled />)

    await user.click(screen.getByRole("button", { name: "Copy" }))

    expect(write).not.toHaveBeenCalled()
    expect(screen.getByRole("button")).toBeDisabled()
  })

  it("passes Button props and extra attributes through", () => {
    render(
      <CopyButton
        value={COMMAND}
        variant="outline"
        size="sm"
        className="custom"
        data-testid="copy"
        aria-label="Copy install command"
      />
    )

    const button = screen.getByTestId("copy")
    expect(button).toHaveClass("custom", "border")
    expect(button).toHaveAccessibleName("Copy install command")
  })
})
