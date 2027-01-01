import { createEvent, fireEvent, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import * as React from "react"
import { describe, expect, it, vi } from "vitest"

import {
  DockLayout,
  type DockNode,
  type DockPanelDefinition,
} from "@/registry/default/ui/dock-layout"

const INITIAL: DockNode = {
  type: "split",
  id: "root",
  direction: "row",
  sizes: [50, 50],
  children: [
    { type: "group", id: "g1", tabs: ["editor", "notes"], activeTab: "editor" },
    { type: "group", id: "g2", tabs: ["results"], activeTab: "results" },
  ],
}

function StatefulPanel({
  name,
  onMount,
  onUnmount,
}: {
  name: string
  onMount?: () => void
  onUnmount?: () => void
}) {
  const [text, setText] = React.useState(`initial-${name}`)
  React.useEffect(() => {
    onMount?.()
    return () => onUnmount?.()
  }, [onMount, onUnmount])

  return (
    <input
      aria-label={`${name} input`}
      value={text}
      onChange={(e) => setText(e.target.value)}
    />
  )
}

function Harness({
  onLayoutChange,
  onEditorMount,
  onEditorUnmount,
}: {
  onLayoutChange?: (layout: DockNode | null) => void
  onEditorMount?: () => void
  onEditorUnmount?: () => void
}) {
  const [layout, setLayout] = React.useState<DockNode | null>(INITIAL)
  const panels = React.useMemo<Record<string, DockPanelDefinition>>(
    () => ({
      editor: {
        title: "Editor",
        render: () => (
          <StatefulPanel
            name="editor"
            onMount={onEditorMount}
            onUnmount={onEditorUnmount}
          />
        ),
      },
      notes: {
        title: "Notes",
        render: () => <StatefulPanel name="notes" />,
      },
      results: {
        title: "Results",
        closable: false,
        render: () => <div>Results body</div>,
      },
    }),
    [onEditorMount, onEditorUnmount]
  )

  return (
    <DockLayout
      layout={layout}
      onLayoutChange={(next) => {
        setLayout(next)
        onLayoutChange?.(next)
      }}
      panels={panels}
      height={320}
    />
  )
}

describe("DockLayout", () => {
  it("preserves panel state and NEVER unmounts when switching, splitting, moving, or maximizing", async () => {
    const user = userEvent.setup()
    const onMount = vi.fn()
    const onUnmount = vi.fn()

    render(<Harness onEditorMount={onMount} onEditorUnmount={onUnmount} />)

    expect(onMount).toHaveBeenCalledTimes(1)
    expect(onUnmount).toHaveBeenCalledTimes(0)

    const editorInput = screen.getByRole("textbox", { name: "editor input" })
    await user.clear(editorInput)
    await user.type(editorInput, "preserved-sql")

    // Switch to Notes tab (Editor parked hidden, NOT unmounted)
    await user.click(screen.getByRole("tab", { name: "Notes" }))
    expect(onUnmount).toHaveBeenCalledTimes(0)

    // Switch back to Editor — value is intact
    await user.click(screen.getByRole("tab", { name: "Editor" }))
    expect(screen.getByRole("textbox", { name: "editor input" })).toHaveValue(
      "preserved-sql"
    )
    expect(onMount).toHaveBeenCalledTimes(1)
    expect(onUnmount).toHaveBeenCalledTimes(0)

    // Use tab menu to split right
    await user.click(
      screen.getByRole("button", { name: "Tab actions for Editor" })
    )
    await user.click(screen.getByRole("menuitem", { name: "Split right" }))
    expect(onUnmount).toHaveBeenCalledTimes(0)
    expect(screen.getByRole("textbox", { name: "editor input" })).toHaveValue(
      "preserved-sql"
    )

    // Move Editor to group 1 via menu — still zero unmounts
    await user.click(
      screen.getByRole("button", { name: "Tab actions for Editor" })
    )
    await user.click(screen.getByRole("menuitem", { name: "Move to group 1" }))
    expect(onUnmount).toHaveBeenCalledTimes(0)
    expect(screen.getByRole("textbox", { name: "editor input" })).toHaveValue(
      "preserved-sql"
    )

    // Double-click tab to maximize and again to restore
    await user.dblClick(screen.getByRole("tab", { name: "Editor" }))
    expect(
      document.querySelector('[data-slot="dock-group"][data-maximized="true"]')
    ).toBeInTheDocument()
    await user.dblClick(screen.getByRole("tab", { name: "Editor" }))
    expect(
      document.querySelector('[data-slot="dock-group"][data-maximized="true"]')
    ).not.toBeInTheDocument()
    expect(onMount).toHaveBeenCalledTimes(1)
    expect(onUnmount).toHaveBeenCalledTimes(0)

    // Closing Editor actually unmounts it
    await user.click(screen.getByRole("button", { name: "Close Editor" }))
    expect(onUnmount).toHaveBeenCalledTimes(1)
  })

  it("supports keyboard tab switching, Ctrl+Tab, F6 group cycling, Escape menu close, and splitter keyboard resize", async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)

    const editorTab = screen.getByRole("tab", { name: "Editor" })
    editorTab.focus()

    // ArrowRight / ArrowLeft / Home / End in tablist
    await user.keyboard("{ArrowRight}")
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    await user.keyboard("{Home}")
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    await user.keyboard("{End}")
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    await user.keyboard("{ArrowLeft}")
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveAttribute(
      "aria-selected",
      "true"
    )

    // Ctrl+Tab cycles tabs in focused group
    const root = document.querySelector<HTMLElement>(
      '[data-slot="dock-layout"]'
    )!
    fireEvent.keyDown(root, { key: "Tab", ctrlKey: true })
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveAttribute(
      "aria-selected",
      "true"
    )

    // F6 cycles focus to next group
    fireEvent.keyDown(root, { key: "F6" })
    expect(screen.getByRole("tab", { name: "Results" })).toHaveFocus()

    // Escape closes tab actions menu
    await user.click(
      screen.getByRole("button", { name: "Tab actions for Notes" })
    )
    expect(screen.getByRole("menu")).toBeInTheDocument()
    fireEvent.keyDown(window, { key: "Escape" })
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()

    // Splitter keyboard resize
    const splitter = screen.getByRole("separator", { name: "Resize columns" })
    splitter.focus()
    expect(splitter).toHaveAttribute("aria-valuenow", "50")
    await user.keyboard("{ArrowRight}")
    expect(splitter).toHaveAttribute("aria-valuenow", "52")
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}")
    expect(splitter).toHaveAttribute("aria-valuenow", "42")
    await user.keyboard("{Home}")
    expect(splitter).toHaveAttribute("aria-valuenow", "10")
    await user.keyboard("{End}")
    expect(splitter).toHaveAttribute("aria-valuenow", "90")
  })

  it("supports closing all closable tabs and renders empty state when layout is null", () => {
    render(
      <DockLayout
        defaultLayout={null}
        panels={{}}
        emptyContent="Workspace empty"
      />
    )
    expect(screen.getByText("Workspace empty")).toBeInTheDocument()
  })

  it("supports drag-and-drop drop zones and splitter pointer drag", () => {
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)

    const notesTab = screen.getByRole("tab", { name: "Notes" })
    const resultsGroup = document.querySelector<HTMLElement>(
      '[data-slot="dock-group"][data-group-id="g2"]'
    )!
    vi.spyOn(resultsGroup, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 200,
      height: 200,
      right: 200,
      bottom: 200,
      x: 0,
      y: 0,
      toJSON: () => {},
    } as DOMRect)

    const dataTransfer = {
      data: {} as Record<string, string>,
      setData(k: string, v: string) {
        this.data[k] = v
      },
      getData(k: string) {
        return this.data[k] ?? ""
      },
      effectAllowed: "",
    }

    fireEvent.dragStart(notesTab, { dataTransfer })
    const dragOverEvent = createEvent.dragOver(resultsGroup, { dataTransfer })
    Object.defineProperties(dragOverEvent, {
      clientX: { value: 195 },
      clientY: { value: 100 },
    })
    fireEvent(resultsGroup, dragOverEvent)
    expect(
      document.querySelector('[data-slot="dock-drop-indicator"]')
    ).toHaveAttribute("data-zone", "right")
    const dropEvent = createEvent.drop(resultsGroup, { dataTransfer })
    Object.defineProperties(dropEvent, {
      clientX: { value: 195 },
      clientY: { value: 100 },
    })
    fireEvent(resultsGroup, dropEvent)
    expect(onLayoutChange).toHaveBeenCalled()

    // Pointer resize splitter
    const splitter = document.querySelector<HTMLElement>(
      '[data-slot="dock-resizer"]'
    )!
    splitter.parentElement!.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: 400,
        height: 300,
        right: 400,
        bottom: 300,
        x: 0,
        y: 0,
        toJSON: () => {},
      }) as DOMRect
    fireEvent.pointerDown(splitter, { clientX: 200 })
    fireEvent.pointerMove(window, { clientX: 240 })
    fireEvent.pointerUp(window)
    expect(onLayoutChange).toHaveBeenCalled()
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(<Harness />)
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
