import * as React from "react"
import { act, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import type {
  FormulaAnalysis,
  FormulaField,
} from "@/registry/default/lib/formula-input-utils"
import { FormulaInput } from "@/registry/default/ui/formula-input"

const FIELDS: FormulaField[] = [
  { name: "seats", type: "number" },
  { name: "plan", type: "string", values: ["free", "pro"] },
]

type Props = Partial<React.ComponentProps<typeof FormulaInput>>

function setup(props: Props = {}) {
  const user = userEvent.setup()
  const view = render(
    <FormulaInput aria-label="Price" fields={FIELDS} {...props} />
  )
  return { user, ...view }
}

function field() {
  return screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Price" })
}

function options() {
  return screen
    .queryAllByRole("option")
    .map((option) => option.firstElementChild!.textContent)
}

function slot(name: string) {
  return document.querySelector<HTMLElement>(
    `[data-slot=formula-input-${name}]`
  )
}

function placeCaret(position: number) {
  act(() => field().focus())
  field().setSelectionRange(position, position)
  fireEvent.select(field())
}

afterEach(() => {
  Reflect.deleteProperty(document, "execCommand")
})

describe("FormulaInput suggestions", () => {
  it("highlights the first match and inserts it with Enter", async () => {
    const onValueChange = vi.fn()
    const { user } = setup({ onValueChange })

    await user.type(field(), "se")
    expect(options()).toEqual(["seats"])
    expect(field()).toHaveAttribute(
      "aria-activedescendant",
      screen.getByRole("option", { selected: true }).id
    )
    expect(screen.getByRole("status")).toHaveTextContent("1 suggestion")

    await user.keyboard("{Enter}")
    expect(field()).toHaveValue("seats")
    expect(onValueChange).toHaveBeenCalledTimes(3)
    expect(onValueChange).toHaveBeenLastCalledWith("seats")
    expect(options()).toEqual([])
    expect(field()).not.toHaveAttribute("aria-controls")
  })

  it("moves with the arrows, wraps, and inserts a function with Tab", async () => {
    const { user } = setup()

    await user.type(field(), "m")
    expect(options()).toEqual(["MAX", "MIN", "SUM"])
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}{ArrowUp}")
    await user.keyboard("{Tab}")

    expect(field()).toHaveValue("MIN()")
    expect(field().selectionStart).toBe(4)
    expect(field()).toHaveFocus()
  })

  it("offers operators after a space and leaves Enter alone until one is picked", async () => {
    const { user } = setup()

    await user.type(field(), "seats")
    expect(options()).toEqual([])
    await user.type(field(), " ")
    expect(options().slice(0, 3)).toEqual(["+", "-", "*"])
    expect(field()).not.toHaveAttribute("aria-activedescendant")

    await user.keyboard("{Enter}")
    expect(field()).toHaveValue("seats \n")

    await user.keyboard("{ArrowUp}{ArrowDown}{ArrowDown}{Enter}")
    expect(field()).toHaveValue("seats \n- ")
  })

  it("suggests enum values inside quotes", async () => {
    const { user } = setup()

    await user.type(field(), 'plan = "p')
    expect(options()).toEqual(["pro"])
    await user.keyboard("{Enter}")

    expect(field()).toHaveValue('plan = "pro"')
    expect(field().selectionStart).toBe(12)
  })

  it.each(["{Alt>}{ArrowDown}{/Alt}", "{Control>} {/Control}"])(
    "opens every suggestion with %s",
    async (keys) => {
      const { user } = setup()

      await user.click(field())
      expect(options()).toEqual([])
      await user.keyboard(keys)

      expect(options()).toHaveLength(18)
      expect(screen.getByRole("option", { selected: true })).toHaveTextContent(
        "seats"
      )
    }
  )

  it("inserts on click and highlights on hover", async () => {
    const { user } = setup()

    await user.type(field(), "m")
    const min = screen.getByRole("option", { name: /^MIN/ })
    await user.hover(min)
    expect(min).toHaveAttribute("aria-selected", "true")
    await user.click(min)

    expect(field()).toHaveValue("MIN()")
    expect(field()).toHaveFocus()
  })

  it("closes when the caret moves, and on blur", async () => {
    const { user } = setup()

    await user.type(field(), "1 + se")
    expect(options()).toEqual(["seats"])
    placeCaret(1)
    expect(options()).toEqual([])

    await user.type(field(), "+ se")
    expect(options()).toEqual(["seats"])
    act(() => field().blur())
    expect(options()).toEqual([])
  })

  it("highlights the first match again when the fields change", async () => {
    const { user, rerender } = setup()

    await user.type(field(), "m")
    await user.keyboard("{ArrowDown}")
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent(
      "MIN"
    )
    rerender(
      <FormulaInput
        aria-label="Price"
        fields={[...FIELDS, { name: "margin", type: "number" }]}
      />
    )

    expect(options()).toEqual(["margin", "MAX", "MIN", "SUM"])
    expect(screen.getByRole("option", { selected: true })).toHaveTextContent(
      "margin"
    )
  })

  it("lets Shift+Tab leave the field", async () => {
    const { user } = setup()

    await user.type(field(), "se")
    await user.tab({ shift: true })

    expect(field()).toHaveValue("se")
    expect(field()).not.toHaveFocus()
  })
})

describe("FormulaInput signature help", () => {
  it("shows the current argument and moves with commas", async () => {
    const { user } = setup()
    const active = () => slot("signature")!.querySelector("[data-active]")

    await user.type(field(), "IF(")
    expect(slot("signature")).toHaveTextContent("IF(condition, then, [else])")
    expect(active()).toHaveTextContent("condition")

    await user.type(field(), "TRUE, ", { initialSelectionStart: 3 })
    expect(active()).toHaveTextContent("then")
    expect(screen.getByRole("status")).toHaveTextContent(
      "IF(condition, then, [else]), argument 2: then"
    )

    await user.type(field(), "1, 2, ", { initialSelectionStart: 9 })
    expect(active()).toBeNull()
    expect(screen.getByRole("status")).not.toHaveTextContent("argument")
  })

  it("closes the list, then the hint, with Escape, and returns for the next call", async () => {
    const { user } = setup()

    await user.type(field(), "ABS(se")
    expect(options()).toEqual(["seats"])
    await user.keyboard("{Escape}")
    expect(options()).toEqual([])
    expect(slot("signature")).toBeInTheDocument()
    await user.keyboard("{Escape}")
    expect(slot("signature")).not.toBeInTheDocument()
    expect(field()).toHaveValue("ABS(se)")

    placeCaret(7)
    placeCaret(5)
    expect(slot("signature")).toBeInTheDocument()
  })

  it("returns when another function takes the dismissed one's place", async () => {
    const { user, rerender } = setup({ value: "ABS(1)" })

    placeCaret(4)
    expect(slot("signature")).toHaveTextContent("ABS(")
    await user.keyboard("{Escape}")
    expect(slot("signature")).not.toBeInTheDocument()

    rerender(<FormulaInput aria-label="Price" fields={FIELDS} value="MAX(1)" />)
    expect(slot("signature")).toHaveTextContent("MAX(")
  })

  it("closes on a press outside but not inside the field", async () => {
    const { user } = setup()

    await user.type(field(), "ABS(")
    await user.click(field())
    placeCaret(4)
    expect(slot("signature")).toBeInTheDocument()

    await user.click(document.body)
    expect(slot("signature")).not.toBeInTheDocument()
  })
})

describe("FormulaInput brackets", () => {
  it("adds the closing bracket, types over it, and removes an empty pair", async () => {
    const { user } = setup()

    await user.type(field(), "(")
    expect(field()).toHaveValue("()")
    await user.keyboard("{Backspace}")
    expect(field()).toHaveValue("")
    await user.keyboard("(1)")
    expect(field()).toHaveValue("(1)")
    expect(field().selectionStart).toBe(3)
  })

  it("wraps the selection", async () => {
    const { user } = setup({ defaultValue: "seats + 1" })

    await user.type(field(), "(", {
      initialSelectionStart: 0,
      initialSelectionEnd: 9,
    })
    expect(field()).toHaveValue("(seats + 1)")
  })

  it("marks the matching pair only while focused", () => {
    setup({ defaultValue: "ABS(1)" })
    const matched = () =>
      Array.from(
        document.querySelectorAll("[data-matched]"),
        (span) => span.textContent
      )

    expect(matched()).toEqual([])
    placeCaret(6)
    expect(matched()).toEqual(["(", ")"])
  })

  it("leaves shortcuts to the browser", () => {
    setup({ defaultValue: "" })
    act(() => field().focus())

    expect(fireEvent.keyDown(field(), { key: "(", metaKey: true })).toBe(true)
    expect(fireEvent.keyDown(field(), { key: "(", ctrlKey: true })).toBe(true)
    expect(
      fireEvent.keyDown(field(), { key: "{", ctrlKey: true, altKey: true })
    ).toBe(false)
    expect(field()).toHaveValue("{}")
  })

  it("edits through the browser so native undo works", async () => {
    const execCommand = vi.fn((command: string, _: boolean, text = "") => {
      const { selectionStart, selectionEnd, value } = field()
      fireEvent.change(field(), {
        target: {
          value:
            value.slice(0, selectionStart) + text + value.slice(selectionEnd),
        },
      })
      return command !== ""
    })
    Object.assign(document, { execCommand })
    const { user } = setup()

    await user.type(field(), "(")
    expect(execCommand).toHaveBeenLastCalledWith("insertText", false, "()")
    expect(field()).toHaveValue("()")
    expect(field().selectionStart).toBe(1)

    await user.keyboard("{Backspace}")
    expect(execCommand).toHaveBeenLastCalledWith("delete")
    expect(field()).toHaveValue("")
  })
})

describe("FormulaInput errors", () => {
  function mockRects() {
    vi.spyOn(HTMLElement.prototype, "getClientRects").mockReturnValue([
      { left: 10, right: 50, top: 10, bottom: 30 },
    ] as unknown as DOMRectList)
  }

  afterEach(() => vi.restoreAllMocks())

  it("underlines the range and describes it", () => {
    setup({
      defaultValue: "1 + (seats + plan)",
      expectedType: "string",
      "aria-describedby": "hint",
    })

    const underlined = Array.from(
      document.querySelectorAll("[data-error]"),
      (span) => span.textContent
    ).join("")
    expect(underlined).toBe("(seats + plan)")
    expect(field()).toBeInvalid()
    expect(field()).toHaveAccessibleDescription(
      "1 error: Cannot add number and string"
    )
    expect(field().getAttribute("aria-describedby")).toMatch(/^hint /)
  })

  it("counts several errors, and clears once they are fixed", async () => {
    const { user } = setup({ defaultValue: "a + b" })

    expect(field()).toHaveAccessibleDescription(
      "2 errors: Unknown field a. Unknown field b"
    )
    await user.clear(field())
    await user.type(field(), "1")
    expect(field()).not.toBeInvalid()
    expect(field()).not.toHaveAttribute("aria-describedby")
  })

  it("shows the message while the pointer is on the error", () => {
    mockRects()
    const onPointerMove = vi.fn()
    const onPointerLeave = vi.fn()
    setup({ defaultValue: "nope", onPointerMove, onPointerLeave })

    fireEvent.pointerMove(field(), { clientX: 20, clientY: 20 })
    expect(screen.getByRole("tooltip")).toHaveTextContent("Unknown field nope")
    expect(screen.getByRole("tooltip")).toHaveStyle({
      left: "10px",
      top: "30px",
    })

    fireEvent.pointerMove(field(), { clientX: 90, clientY: 20 })
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()

    fireEvent.pointerMove(field(), { clientX: 20, clientY: 20 })
    fireEvent.pointerLeave(field())
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
    expect(onPointerMove).toHaveBeenCalledTimes(3)
    expect(onPointerLeave).toHaveBeenCalledTimes(1)
  })

  it("hides the message on a key press", () => {
    mockRects()
    setup({ defaultValue: "nope" })

    fireEvent.pointerMove(field(), { clientX: 20, clientY: 20 })
    expect(screen.getByRole("tooltip")).toBeInTheDocument()
    fireEvent.keyDown(field(), { key: "Shift" })
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument()
  })
})

describe("FormulaInput onParse", () => {
  it("reports on mount and once per change", async () => {
    const onParse = vi.fn()
    const { user } = setup({ defaultValue: "seats", onParse })

    expect(onParse).toHaveBeenCalledTimes(1)
    expect(onParse).toHaveBeenLastCalledWith({
      ast: { kind: "field", name: "seats", start: 0, end: 5 },
      errors: [],
      type: "number",
    })
    await user.type(field(), "2")
    expect(onParse).toHaveBeenCalledTimes(2)
    expect(onParse.mock.lastCall![0].errors).toHaveLength(1)
  })

  it("does not loop when fields are inline and the parent stores the result", () => {
    const onParse = vi.fn()
    function Parent() {
      const [result, setResult] = React.useState<FormulaAnalysis | null>(null)
      return (
        <>
          <FormulaInput
            aria-label="Price"
            fields={[{ name: "seats", type: "number" }]}
            defaultValue="seats"
            onParse={(analysis) => {
              onParse()
              setResult(analysis)
            }}
          />
          <output>{result?.type}</output>
        </>
      )
    }
    render(<Parent />)

    expect(screen.getByText("number")).toBeInTheDocument()
    expect(onParse).toHaveBeenCalledTimes(1)
  })
})

describe("FormulaInput as a textarea", () => {
  it("hides suggestions and shows native text while composing", async () => {
    const onCompositionStart = vi.fn()
    const onCompositionEnd = vi.fn()
    const { user } = setup({ onCompositionStart, onCompositionEnd })

    await user.type(field(), "se")
    fireEvent.compositionStart(field())
    expect(options()).toEqual([])
    expect(field()).not.toHaveClass("text-transparent")
    expect(
      fireEvent.keyDown(field(), { key: "Enter", isComposing: true })
    ).toBe(true)

    fireEvent.compositionEnd(field())
    expect(field()).toHaveClass("text-transparent")
    expect(options()).toEqual(["seats"])
    expect(onCompositionStart).toHaveBeenCalledTimes(1)
    expect(onCompositionEnd).toHaveBeenCalledTimes(1)
  })

  it("follows a controlled value, even when it gets shorter", async () => {
    const { user, rerender } = setup({ value: "seats + 1" })

    await user.type(field(), "2")
    expect(field()).toHaveValue("seats + 1")
    rerender(<FormulaInput aria-label="Price" fields={FIELDS} value="1" />)
    expect(field()).toHaveValue("1")
    expect(slot("highlights")).toHaveTextContent("1")
  })

  it("does not edit or suggest when read-only", async () => {
    const { user } = setup({ defaultValue: "ABS(1)", readOnly: true })

    placeCaret(4)
    await user.keyboard("({Alt>}{ArrowDown}{/Alt}")
    expect(field()).toHaveValue("ABS(1)")
    expect(options()).toEqual([])
    expect(slot("signature")).not.toBeInTheDocument()
  })

  it("runs the caller's handlers first and respects preventDefault", async () => {
    const onKeyDown = vi.fn((event: React.KeyboardEvent) =>
      event.preventDefault()
    )
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { user } = setup({ onKeyDown, onFocus, onBlur })

    await user.type(field(), "(")
    act(() => field().blur())
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(field()).toHaveValue("")
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it("scrolls the highlights with the text", () => {
    const onScroll = vi.fn()
    setup({ onScroll })

    field().scrollTop = 40
    field().scrollLeft = 25
    fireEvent.scroll(field())
    expect(slot("highlights")!.firstElementChild).toHaveStyle({
      transform: "translate(-25px, -40px)",
    })
    expect(onScroll).toHaveBeenCalledTimes(1)
  })

  it("lays out the highlights like the text", () => {
    setup({
      dir: "rtl",
      lang: "ja",
      wrap: "off",
      style: { padding: 20, color: "red" },
    })

    for (const layer of [field(), slot("highlights")!]) {
      expect(layer).toHaveAttribute("dir", "rtl")
      expect(layer).toHaveAttribute("lang", "ja")
      expect(layer).toHaveClass("whitespace-pre")
      expect(layer).not.toHaveClass("whitespace-pre-wrap")
      expect(layer).toHaveStyle({ padding: "20px" })
    }
    expect(slot("highlights")).toHaveStyle({ color: "rgb(255, 0, 0)" })
    expect(field().style.color).toBe("transparent")
    fireEvent.compositionStart(field())
    expect(field().style.color).toBe("red")
  })

  it("passes the ref, className and form props through", () => {
    const ref = React.createRef<HTMLTextAreaElement>()
    const { container } = setup({
      ref,
      name: "price",
      className: "max-w-sm",
      "aria-invalid": false,
      defaultValue: "nope",
    })

    expect(ref.current).toBe(field())
    expect(field()).toHaveAttribute("name", "price")
    expect(field()).toBeValid()
    expect(container.querySelector("[data-slot=formula-input]")).toHaveClass(
      "max-w-sm"
    )
  })
})
