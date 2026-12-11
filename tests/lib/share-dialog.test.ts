import { describe, expect, it } from "vitest"

import {
  filterShareSuggestions,
  formatRoleLabel,
  initialsOf,
  isValidEmail,
  normalizeEmailList,
} from "@/registry/default/lib/share-dialog-utils"

describe("share-dialog-utils", () => {
  it("validates and normalizes email lists", () => {
    expect(isValidEmail("noor@acme.dev")).toBe(true)
    expect(isValidEmail(" not-an-email ")).toBe(false)
    expect(isValidEmail("missing@domain")).toBe(false)

    expect(
      normalizeEmailList([
        "noor@acme.dev",
        "NOOR@acme.dev",
        "bad",
        "  tomasz@acme.dev ",
      ])
    ).toEqual(["noor@acme.dev", "tomasz@acme.dev"])
  })

  it("formats initials and role labels", () => {
    expect(initialsOf("")).toBe("?")
    expect(initialsOf("Noor")).toBe("NO")
    expect(initialsOf("Noor Haddad")).toBe("NH")

    expect(formatRoleLabel("")).toBe("")
    expect(formatRoleLabel("editor")).toBe("Editor")
  })

  it("filters already-selected emails from people suggestions", () => {
    const people = [
      { id: "1", name: "Noor Haddad", email: "noor@acme.dev" },
      { id: "2", name: "Elena Rostova", email: "elena@acme.dev" },
    ]
    expect(filterShareSuggestions(people, ["NOOR@acme.dev"])).toEqual([
      people[1],
    ])
  })
})
