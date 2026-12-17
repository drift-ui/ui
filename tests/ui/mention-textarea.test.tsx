import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import type {
  MentionOption,
  MentionSearch,
} from "@/registry/default/lib/mention"
import { MentionTextarea } from "@/registry/default/ui/mention-textarea"

const TRIGGERS = {
  "@": [
    { value: "noor", label: "Noor Haddad", description: "Platform" },
    { value: "tomasz", label: "Tomasz Wierzba" },
  ],
  "#": [{ value: "ops", label: "ops" }],
}

function textarea() {
  return screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Comment" })
}

describe("MentionTextarea", () => {
  it("opens filtered suggestions after a trigger character", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "Thanks @wier")

    expect(textarea()).toHaveAttribute("aria-controls")
    expect(
      screen.getAllByRole("option").map((option) => option.textContent)
    ).toEqual(["Tomasz Wierzba"])
    expect(textarea()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option").id
    )
  })

  it("inserts the highlighted option with Enter after moving with the arrows", async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={TRIGGERS}
        onValueChange={onValueChange}
      />
    )

    await user.type(textarea(), "cc @")
    await user.keyboard("{ArrowDown}{Enter}")

    expect(textarea()).toHaveValue("cc @tomasz ")
    expect(onValueChange).toHaveBeenLastCalledWith("cc @tomasz ")
    expect(textarea()).not.toHaveAttribute("aria-controls")
  })

  it("supports several triggers and inserts on click", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "post in #")
    await user.click(screen.getByRole("option", { name: "ops" }))

    expect(textarea()).toHaveValue("post in #ops ")
  })

  it("dismisses suggestions with Escape and keeps the typed text", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "@no")
    await user.keyboard("{Escape}")

    expect(textarea()).not.toHaveAttribute("aria-controls")
    expect(textarea()).toHaveValue("@no")
  })

  it("lets Enter add a newline when no suggestions are open", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "line one{Enter}line two")

    expect(textarea()).toHaveValue("line one\nline two")
  })

  it("removes a whole mention with Backspace", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "hi @no{Enter}")
    expect(textarea()).toHaveValue("hi @noor ")

    await user.keyboard("{Backspace}{Backspace}")
    expect(textarea()).toHaveValue("hi ")
  })

  it("removes a whole mention with Delete", async () => {
    const user = userEvent.setup()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={TRIGGERS}
        defaultValue="hi @noor ok"
      />
    )

    await user.click(textarea())
    textarea().setSelectionRange(3, 3)
    fireEvent.select(textarea())
    await user.keyboard("{Delete}")

    expect(textarea()).toHaveValue("hi  ok")
  })

  it("keeps the caret out of a mention", () => {
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={TRIGGERS}
        defaultValue="hi @noor ok"
      />
    )

    textarea().setSelectionRange(5, 5)
    fireEvent.select(textarea())
    expect(textarea().selectionStart).toBe(3)

    // A click one character in goes to the nearest edge...
    textarea().setSelectionRange(4, 4)
    fireEvent.select(textarea())
    expect(textarea().selectionStart).toBe(3)

    // ...while ArrowRight from the start jumps over the mention.
    fireEvent.keyDown(textarea(), { key: "ArrowRight" })
    textarea().setSelectionRange(4, 4)
    fireEvent.select(textarea())
    expect(textarea().selectionStart).toBe(8)
  })

  it("jumps over a mention with the arrow keys", async () => {
    const user = userEvent.setup()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={TRIGGERS}
        defaultValue="hi @noor ok"
      />
    )

    await user.click(textarea())
    textarea().setSelectionRange(3, 3)
    fireEvent.select(textarea())
    await user.keyboard("{ArrowRight}")
    expect(textarea().selectionStart).toBe(8)

    await user.keyboard("{ArrowLeft}")
    expect(textarea().selectionStart).toBe(3)
  })

  it("leaves Enter to the IME while it is composing", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "cc @")
    expect(
      fireEvent.keyDown(textarea(), { key: "Enter", isComposing: true })
    ).toBe(true)
    expect(fireEvent.keyDown(textarea(), { key: "Enter", keyCode: 229 })).toBe(
      true
    )

    expect(textarea()).toHaveValue("cc @")
    expect(screen.getAllByRole("option")).toHaveLength(2)
  })

  it("snaps the caret out of a mention when a composition ends", () => {
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={TRIGGERS}
        defaultValue="hi @noor ok"
      />
    )

    fireEvent.compositionStart(textarea())
    textarea().setSelectionRange(5, 5)
    fireEvent.select(textarea())
    expect(textarea().selectionStart).toBe(5)

    fireEvent.compositionEnd(textarea())
    expect(textarea().selectionStart).toBe(3)
  })

  it("loads options from a search and drops stale responses", async () => {
    const user = userEvent.setup()
    const pending = new Map<string, (options: MentionOption[]) => void>()
    const search = vi.fn<MentionSearch>(
      (query) => new Promise((resolve) => pending.set(query, resolve))
    )
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={{ "@": search }}
        searchDelay={0}
      />
    )

    await user.type(textarea(), "@a")
    expect(await screen.findByText("Loading suggestions")).toBeVisible()
    expect(screen.getByRole("listbox")).toHaveAttribute("aria-busy", "true")
    await waitFor(() => expect(pending.has("a")).toBe(true))

    await user.type(textarea(), "b")
    await waitFor(() => expect(pending.has("ab")).toBe(true))
    pending.get("ab")!([{ value: "abby", label: "Abby" }])
    pending.get("a")!([{ value: "ana", label: "Ana" }])

    expect(await screen.findByRole("option", { name: "Abby" })).toBeVisible()
    expect(screen.getByRole("status")).toHaveTextContent("1 suggestion")
    expect(
      screen.queryByRole("option", { name: "Ana" })
    ).not.toBeInTheDocument()
    expect(search.mock.calls[0]?.[1].signal.aborted).toBe(true)

    await user.keyboard("{Enter}")
    expect(textarea()).toHaveValue("@abby ")
    await user.keyboard("{Backspace}{Backspace}")
    expect(textarea()).toHaveValue("")
  })

  it("treats a search that resolves a non-array as failed", async () => {
    const user = userEvent.setup()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={{
          "@": (async () => ({ error: "x" })) as unknown as MentionSearch,
        }}
        searchDelay={0}
      />
    )

    await user.type(textarea(), "@a")
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Couldn't load suggestions"
      )
    )
  })

  it("does nothing on Enter when the search returns holes", async () => {
    const user = userEvent.setup()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={{
          "@": async () => new Array<MentionOption>(1),
        }}
        searchDelay={0}
      />
    )

    await user.type(textarea(), "@a")
    await waitFor(() => expect(screen.getByRole("listbox")).toBeInTheDocument())
    await user.keyboard("{Enter}")
    expect(textarea()).toHaveValue("@a\n")
  })

  it("reopens after Escape once the mention is retyped", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "@")
    await user.keyboard("{Escape}")
    expect(textarea()).not.toHaveAttribute("aria-controls")

    await user.keyboard("{Backspace}@")
    expect(textarea()).toHaveAttribute("aria-controls")
  })

  it("says when a search finds nothing or fails", async () => {
    const user = userEvent.setup()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={{
          "@": async (query) => {
            if (query === "x") throw new Error("offline")
            return []
          },
        }}
        searchDelay={0}
      />
    )

    await user.type(textarea(), "@z")
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("No results")
    )

    await user.clear(textarea())
    await user.type(textarea(), "@x")
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Couldn't load suggestions"
      )
    )
  })

  it("announces how many suggestions match", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "@")
    expect(screen.getByRole("status")).toHaveTextContent("2 suggestions")

    await user.type(textarea(), "n")
    expect(screen.getByRole("status")).toHaveTextContent("1 suggestion")

    await user.keyboard("{Escape}")
    expect(screen.getByRole("status").textContent).toBe("")
  })

  it("keeps a search error in the live region while the next query loads", async () => {
    const user = userEvent.setup()
    const pending = new Map<string, (error: Error) => void>()
    const search = vi.fn<MentionSearch>(
      (query) => new Promise((_, reject) => pending.set(query, reject))
    )
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={{ "@": search }}
        searchDelay={0}
      />
    )

    await user.type(textarea(), "@a")
    await waitFor(() => expect(pending.has("a")).toBe(true))
    pending.get("a")!(new Error("offline"))
    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent(
        "Couldn't load suggestions"
      )
    )

    await user.type(textarea(), "b")
    await waitFor(() => expect(pending.has("ab")).toBe(true))
    expect(screen.getByText("Loading suggestions")).toBeVisible()
    expect(screen.getByRole("status")).toHaveTextContent(
      "Couldn't load suggestions"
    )

    pending.get("ab")!(new Error("offline"))
    await waitFor(() =>
      expect(screen.queryByText("Loading suggestions")).not.toBeInTheDocument()
    )
    expect(screen.getByRole("status")).toHaveTextContent(
      "Couldn't load suggestions"
    )
  })

  it("announces a mention removed with Backspace", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "hi @no{Enter}{Backspace}{Backspace}")

    expect(textarea()).toHaveValue("hi ")
    expect(screen.getByRole("status")).toHaveTextContent("Removed @noor")
  })

  it("announces a second removal of the same mention", async () => {
    const user = userEvent.setup()
    render(
      <MentionTextarea
        aria-label="Comment"
        triggers={TRIGGERS}
        defaultValue="@noor @noor"
      />
    )

    await user.click(textarea())
    textarea().setSelectionRange(6, 6)
    fireEvent.select(textarea())
    await user.keyboard("{Delete}")
    expect(textarea()).toHaveValue("@noor ")
    const first = screen.getByRole("status").firstChild

    textarea().setSelectionRange(5, 5)
    fireEvent.select(textarea())
    await user.keyboard("{Backspace}")

    expect(textarea()).toHaveValue(" ")
    expect(screen.getByRole("status")).toHaveTextContent("Removed @noor")
    expect(screen.getByRole("status").firstChild).not.toBe(first)
  })

  it("waits for a composition to end before opening suggestions", () => {
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    fireEvent.compositionStart(textarea())
    fireEvent.change(textarea(), { target: { value: "@n" } })
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()

    fireEvent.compositionEnd(textarea())
    expect(
      screen.getByRole("option", { name: /Noor Haddad/ })
    ).toBeInTheDocument()
  })

  it("keeps open suggestions open while composing the query", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "@")
    fireEvent.compositionStart(textarea())
    fireEvent.change(textarea(), { target: { value: "@n" } })

    expect(
      screen.getByRole("option", { name: /Noor Haddad/ })
    ).toBeInTheDocument()
  })

  it("keeps an open list through a composition step that matches nothing", async () => {
    const user = userEvent.setup()
    render(<MentionTextarea aria-label="Comment" triggers={TRIGGERS} />)

    await user.type(textarea(), "@")
    fireEvent.compositionStart(textarea())
    fireEvent.change(textarea(), { target: { value: "@ㄱ" } })
    expect(screen.getByRole("listbox")).toBeInTheDocument()
    expect(screen.queryByRole("option")).not.toBeInTheDocument()

    fireEvent.compositionEnd(textarea())
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })
})
