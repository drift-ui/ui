import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { describe, expect, it, vi } from "vitest"

import {
  VersionHistory,
  type VersionEntry,
} from "@/registry/default/ui/version-history"

const VERSIONS: VersionEntry[] = [
  {
    id: "v3",
    name: "Release v3",
    timestamp: "2026-11-28T15:00:00Z",
    author: { name: "Noor Haddad" },
    description: "Added rate limiting",
    current: true,
    content: "replicas: 4\ntimeout: 3000\nrateLimit: 120",
  },
  {
    id: "v2",
    name: "Staging v2",
    timestamp: "2026-11-27T12:00:00Z",
    author: { name: "Tomasz Wierzba" },
    description: "Lowered timeout",
    content: "replicas: 2\ntimeout: 3000",
  },
  {
    id: "v1",
    timestamp: "2026-11-26T09:30:00Z",
    author: { name: "Maya Patel" },
    content: "replicas: 2\ntimeout: 5000",
  },
]

describe("VersionHistory", () => {
  it("renders timeline items with author avatars, timestamps, names, and default diff against current", () => {
    render(
      <VersionHistory
        versions={VERSIONS}
        timeZone="UTC"
        className="custom-history"
        data-testid="vh-root"
      />
    )

    expect(screen.getByTestId("vh-root")).toHaveClass("custom-history")

    const listbox = screen.getByRole("listbox", { name: "Version history" })
    const options = within(listbox).getAllByRole("option")
    expect(options).toHaveLength(3)

    // Avatar fallbacks & optional names
    expect(within(options[0]).getByText("NH")).toBeInTheDocument()
    expect(within(options[0]).getByText("Release v3")).toBeInTheDocument()
    expect(within(options[0]).getByText("Current")).toBeInTheDocument()
    expect(within(options[2]).getByText("Maya Patel")).toBeInTheDocument()

    // Default selection is v2 compared to v3 (Current)
    expect(options[1]).toHaveAttribute("aria-selected", "true")
    expect(
      screen.getByRole("table", { name: "Version comparison diff" })
    ).toBeInTheDocument()
  })

  it("renders empty state when versions is empty", () => {
    render(<VersionHistory versions={[]} emptyTitle="Nothing yet" />)
    expect(screen.getByText("Nothing yet")).toBeInTheDocument()
  })

  it("compares two selected versions and switches between Unified and Split modes", async () => {
    const user = userEvent.setup()
    render(<VersionHistory versions={VERSIONS} timeZone="UTC" />)

    // Enable Compare mode and select v1 as second version
    await user.click(screen.getByRole("button", { name: "Compare" }))
    const options = screen.getAllByRole("option")
    await user.click(options[2]) // v1

    expect(options[1]).toHaveAttribute("aria-selected", "true")
    expect(options[2]).toHaveAttribute("aria-selected", "true")
    expect(within(options[2]).getByText("From")).toBeInTheDocument()
    expect(within(options[1]).getByText("To")).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Split" }))
    expect(screen.getByRole("button", { name: "Split" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
  })

  it("supports keyboard listbox navigation with Arrow keys, Home, End, and Space", async () => {
    const user = userEvent.setup()
    const onSelectedIdsChange = vi.fn()
    render(
      <VersionHistory
        versions={VERSIONS}
        timeZone="UTC"
        onSelectedIdsChange={onSelectedIdsChange}
      />
    )

    const options = screen.getAllByRole("option")
    options[1].focus()
    expect(options[1]).toHaveFocus()

    await user.keyboard("{ArrowDown}")
    expect(options[2]).toHaveFocus()
    expect(options[2]).toHaveAttribute("aria-selected", "true")

    await user.keyboard("{Home}")
    expect(options[0]).toHaveFocus()
    expect(options[0]).toHaveAttribute("aria-selected", "true")

    await user.keyboard("{End}")
    expect(options[2]).toHaveFocus()
    expect(options[2]).toHaveAttribute("aria-selected", "true")

    await user.keyboard("{ArrowUp}")
    expect(options[1]).toHaveFocus()
    expect(options[1]).toHaveAttribute("aria-selected", "true")

    // Space toggles a second version into comparison
    await user.click(screen.getByRole("button", { name: "Compare" }))
    options[2].focus()
    await user.keyboard(" ")
    expect(options[1]).toHaveAttribute("aria-selected", "true")
    expect(options[2]).toHaveAttribute("aria-selected", "true")

    // Shift+ArrowDown extends comparison selection
    await user.keyboard("{ArrowUp}")
    expect(options[1]).toHaveAttribute("aria-selected", "true")
    expect(options[2]).toHaveAttribute("aria-selected", "false")
    await user.keyboard("{Shift>}{ArrowDown}{/Shift}")
    expect(options[1]).toHaveAttribute("aria-selected", "true")
    expect(options[2]).toHaveAttribute("aria-selected", "true")
  })

  it("shows loading state and retry on async getContent", async () => {
    const user = userEvent.setup()
    let failFirst = true
    const getContent = vi.fn(async (version: VersionEntry) => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      if (failFirst && version.id === "v2") {
        throw new Error("Network timeout")
      }
      return `body:${version.id}`
    })

    const bareVersions = VERSIONS.map((v) => ({ ...v, content: undefined }))
    render(
      <VersionHistory
        versions={bareVersions}
        getContent={getContent}
        timeZone="UTC"
      />
    )

    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading version diff..."
    )

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Network timeout")
    })

    failFirst = false
    await user.click(screen.getByRole("button", { name: "Retry" }))

    await waitFor(() => {
      const table = screen.getByRole("table", {
        name: "Version comparison diff",
      })
      expect(table).toHaveTextContent("body:v2")
      expect(table).toHaveTextContent("body:v3")
    })
  })

  it("asks for confirmation before restoring a version", async () => {
    const user = userEvent.setup()
    const onRestore = vi.fn()

    render(
      <VersionHistory
        versions={VERSIONS}
        timeZone="UTC"
        onRestore={onRestore}
      />
    )

    // Cancel first
    await user.click(screen.getByRole("button", { name: "Restore" }))
    const dialog = screen.getByRole("dialog")
    expect(
      within(dialog).getByText("Restore this version?")
    ).toBeInTheDocument()
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(onRestore).not.toHaveBeenCalled()

    // Confirm restore
    await user.click(screen.getByRole("button", { name: "Restore" }))
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Restore version",
      })
    )
    expect(onRestore).toHaveBeenCalledTimes(1)
    expect(onRestore).toHaveBeenCalledWith(
      expect.objectContaining({ id: "v2" })
    )
  })

  it("disables Restore when the current version is selected alone", async () => {
    const user = userEvent.setup()
    const onRestore = vi.fn()

    render(
      <VersionHistory
        versions={VERSIONS}
        timeZone="UTC"
        onRestore={onRestore}
      />
    )

    const options = screen.getAllByRole("option")
    await user.click(options[0]) // v3 (Current)
    expect(screen.getByRole("button", { name: "Restore" })).toBeDisabled()
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(
      <VersionHistory versions={VERSIONS} timeZone="UTC" onRestore={() => {}} />
    )
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })

  it("surfaces rejected onRestore errors in the dialog and allows retrying", async () => {
    const user = userEvent.setup()
    let fail = true
    const onRestore = vi.fn(async () => {
      if (fail) {
        throw new Error("Restore permission denied")
      }
    })

    render(
      <VersionHistory
        versions={VERSIONS}
        timeZone="UTC"
        onRestore={onRestore}
      />
    )

    await user.click(screen.getByRole("button", { name: "Restore" }))
    const dialog = screen.getByRole("dialog")
    await user.click(
      within(dialog).getByRole("button", { name: "Restore version" })
    )

    await waitFor(() => {
      expect(within(dialog).getByRole("alert")).toHaveTextContent(
        "Restore permission denied"
      )
    })
    expect(screen.getByRole("dialog")).toBeInTheDocument()

    fail = false
    await user.click(
      within(dialog).getByRole("button", { name: "Restore version" })
    )

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    })
    expect(onRestore).toHaveBeenCalledTimes(2)
  })

  it("reconciles uncontrolled selection when versions load after empty state", () => {
    const { rerender } = render(<VersionHistory versions={[]} timeZone="UTC" />)
    expect(screen.getByText("No version history")).toBeInTheDocument()

    rerender(<VersionHistory versions={VERSIONS} timeZone="UTC" />)
    const options = screen.getAllByRole("option")
    expect(options[1]).toHaveAttribute("aria-selected", "true")
    expect(
      screen.getByRole("table", { name: "Version comparison diff" })
    ).toBeInTheDocument()
  })
})
