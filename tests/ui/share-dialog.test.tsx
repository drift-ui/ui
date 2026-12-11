import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import { afterEach, describe, expect, it, vi } from "vitest"

import { Button } from "@/registry/default/ui/button"
import {
  ShareDialog,
  type ShareMember,
  type SharePerson,
} from "@/registry/default/ui/share-dialog"

const MEMBERS: ShareMember[] = [
  {
    id: "m1",
    name: "Noor Haddad",
    email: "noor@acme.dev",
    role: "owner",
    disabled: true,
  },
  {
    id: "m2",
    name: "Tomasz Wierzba",
    email: "tomasz@acme.dev",
    role: "editor",
  },
]

const PEOPLE: SharePerson[] = [
  { id: "p1", name: "Elena Rostova", email: "elena@acme.dev" },
  { id: "p2", name: "Marcus Chen", email: "marcus@acme.dev" },
]

const originalClipboard = Object.getOwnPropertyDescriptor(
  navigator,
  "clipboard"
)

afterEach(() => {
  if (originalClipboard) {
    Object.defineProperty(navigator, "clipboard", originalClipboard)
  } else {
    Reflect.deleteProperty(navigator, "clipboard")
  }
})

describe("ShareDialog", () => {
  it("renders members with avatars, respects per-member disabled, and handles role change and remove", async () => {
    const user = userEvent.setup()
    const onRoleChange = vi.fn()
    const onRemove = vi.fn()

    render(
      <ShareDialog
        title="Share doc"
        members={MEMBERS}
        roles={["viewer", "editor", "owner"]}
        onRoleChange={onRoleChange}
        onRemove={onRemove}
      >
        <Button>Share</Button>
      </ShareDialog>
    )

    const trigger = screen.getByRole("button", { name: "Share" })
    await user.click(trigger)

    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText("NH")).toBeInTheDocument()
    expect(within(dialog).getByLabelText("Role for Noor Haddad")).toBeDisabled()
    expect(
      within(dialog).getByRole("button", { name: "Remove Noor Haddad" })
    ).toBeDisabled()

    await user.selectOptions(
      within(dialog).getByLabelText("Role for Tomasz Wierzba"),
      "viewer"
    )
    expect(onRoleChange).toHaveBeenCalledWith("m2", "viewer")

    await user.click(
      within(dialog).getByRole("button", { name: "Remove Tomasz Wierzba" })
    )
    expect(onRemove).toHaveBeenCalledWith("m2")

    await user.click(within(dialog).getByRole("button", { name: "Done" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it("validates email chips, supports async searchPeople suggestions, and invokes onInvite", async () => {
    const user = userEvent.setup()
    const onInvite = vi.fn()
    const searchPeople = vi.fn(async (query: string) => {
      await new Promise((resolve) => setTimeout(resolve, 15))
      return PEOPLE.filter((p) =>
        p.name.toLowerCase().includes(query.toLowerCase())
      )
    })

    render(
      <ShareDialog
        members={MEMBERS}
        roles={["viewer", "editor", "owner"]}
        searchPeople={searchPeople}
        onInvite={onInvite}
        defaultOpen
      />
    )

    const dialog = screen.getByRole("dialog")
    const input = within(dialog).getByPlaceholderText("Add emails...")

    // Invalid email shows error and stays rejected
    await user.type(input, "bad-email{Enter}")
    expect(within(dialog).getByRole("alert")).toHaveTextContent(
      '"bad-email" is not a valid email address.'
    )

    // Clear and search async suggestions
    await user.clear(input)
    await user.type(input, "elena")

    await waitFor(() => {
      expect(
        within(dialog).getByRole("option", { name: /Elena Rostova/ })
      ).toBeInTheDocument()
    })

    await user.click(
      within(dialog).getByRole("option", { name: /Elena Rostova/ })
    )
    expect(within(dialog).getByText("elena@acme.dev")).toBeInTheDocument()

    // Select invite role and submit
    await user.selectOptions(
      within(dialog).getByLabelText("Invite role"),
      "editor"
    )
    await user.click(within(dialog).getByRole("button", { name: "Invite" }))

    expect(onInvite).toHaveBeenCalledWith(["elena@acme.dev"], "editor")
  })

  it("toggles link access visibility, role, and copies link with Copied feedback", async () => {
    const user = userEvent.setup()
    const onLinkAccessChange = vi.fn()
    const writeText = vi.fn(async () => {})
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    })

    render(
      <ShareDialog
        members={MEMBERS}
        roles={["viewer", "editor", "owner"]}
        linkUrl="https://drift-ui.dev/doc/123"
        onLinkAccessChange={onLinkAccessChange}
        defaultOpen
      />
    )

    const dialog = screen.getByRole("dialog")
    expect(within(dialog).queryByLabelText("Link role")).toBeNull()

    await user.selectOptions(
      within(dialog).getByLabelText("Link access"),
      "anyone"
    )
    expect(onLinkAccessChange).toHaveBeenCalledWith(
      expect.objectContaining({ visibility: "anyone", role: "viewer" })
    )

    const linkRole = within(dialog).getByLabelText("Link role")
    await user.selectOptions(linkRole, "editor")
    expect(onLinkAccessChange).toHaveBeenCalledWith(
      expect.objectContaining({ visibility: "anyone", role: "editor" })
    )

    await user.click(within(dialog).getByRole("button", { name: "Copy link" }))
    expect(writeText).toHaveBeenCalledWith("https://drift-ui.dev/doc/123")
    await waitFor(() =>
      expect(
        within(dialog).getByRole("button", { name: "Copied" })
      ).toBeInTheDocument()
    )
  })

  it("navigates suggestions with arrow keys and picks the active one with Enter", async () => {
    const user = userEvent.setup()
    const onInvite = vi.fn()

    render(
      <ShareDialog
        members={MEMBERS}
        roles={["viewer", "editor"]}
        searchPeople={() => PEOPLE}
        onInvite={onInvite}
        defaultOpen
      />
    )

    const dialog = screen.getByRole("dialog")
    const input = within(dialog).getByPlaceholderText("Add emails...")
    expect(input).toHaveRole("combobox")
    await user.type(input, "a")
    await within(dialog).findByRole("option", { name: /Marcus Chen/ })
    expect(input).toHaveAttribute("aria-expanded", "true")

    await user.keyboard("{ArrowUp}")
    const marcus = within(dialog).getByRole("option", { name: /Marcus Chen/ })
    expect(marcus).toHaveAttribute("aria-selected", "true")
    expect(input).toHaveAttribute("aria-activedescendant", marcus.id)

    await user.keyboard("{Escape}")
    expect(within(dialog).queryByRole("listbox")).toBeNull()
    expect(screen.getByRole("dialog")).toBeInTheDocument()

    await user.type(input, "a")
    await within(dialog).findByRole("option", { name: /Marcus Chen/ })
    await user.keyboard("{ArrowDown}{Enter}")
    expect(within(dialog).getByText("elena@acme.dev")).toBeInTheDocument()

    await user.type(
      within(dialog).getByPlaceholderText("Add emails..."),
      "ELENA@acme.dev{Enter}"
    )
    expect(
      within(dialog).getAllByRole("button", {
        name: /^Remove elena@acme\.dev$/i,
      })
    ).toHaveLength(1)

    await user.click(within(dialog).getByRole("button", { name: "Invite" }))
    expect(onInvite).toHaveBeenCalledWith(["elena@acme.dev"], "viewer")
  })

  it("disables actions without handlers and reports failed member actions", async () => {
    const user = userEvent.setup()
    const onRemove = vi.fn(async () => {
      throw new Error("Could not remove Tomasz.")
    })
    const onLinkAccessChange = vi.fn()

    render(
      <ShareDialog
        members={MEMBERS}
        roles={["viewer", "editor", "owner"]}
        linkRoles={["viewer"]}
        defaultLinkAccess={{ visibility: "anyone", role: "owner" }}
        onLinkAccessChange={onLinkAccessChange}
        onRemove={onRemove}
        defaultOpen
      />
    )

    const dialog = screen.getByRole("dialog")
    expect(
      within(dialog).getByLabelText("Role for Tomasz Wierzba")
    ).toBeDisabled()

    const linkRole = within(dialog).getByLabelText("Link role")
    expect(linkRole).toHaveValue("viewer")

    await user.selectOptions(
      within(dialog).getByLabelText("Link access"),
      "restricted"
    )
    expect(onLinkAccessChange).toHaveBeenCalledWith({
      visibility: "restricted",
      role: "viewer",
    })
    await user.selectOptions(
      within(dialog).getByLabelText("Link access"),
      "anyone"
    )
    expect(within(linkRole).queryByRole("option", { name: "Owner" })).toBeNull()

    await user.type(
      within(dialog).getByPlaceholderText("Add emails..."),
      "sam@acme.dev{Enter}"
    )
    expect(
      within(dialog).getByRole("button", { name: "Invite" })
    ).toBeDisabled()

    await user.click(
      within(dialog).getByRole("button", { name: "Remove Tomasz Wierzba" })
    )
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Could not remove Tomasz."
    )
  })

  it("passes axe accessibility checks with suggestions open", async () => {
    const user = userEvent.setup()
    const { baseElement } = render(
      <ShareDialog
        members={MEMBERS}
        roles={["viewer", "editor", "owner"]}
        searchPeople={() => PEOPLE}
        defaultOpen
      />
    )

    await user.type(screen.getByPlaceholderText("Add emails..."), "a")
    await screen.findByRole("option", { name: /Elena Rostova/ })

    const results = await axe.run(baseElement, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
