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

    // Closing Editor unmounts it and focuses the replacement tab (Notes)
    await user.click(screen.getByRole("button", { name: "Close Editor" }))
    expect(onUnmount).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus()
  })

  it("supports keyboard tab switching, Ctrl+Tab, F6, ARIA menu navigation, Escape, and splitter resize", async () => {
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

    // Menu opens with focus on first menuitem; ArrowDown/Up/Home/End rove; Escape restores trigger
    const notesMenuTrigger = screen.getByRole("button", {
      name: "Tab actions for Notes",
    })
    await user.click(notesMenuTrigger)
    const menu = screen.getByRole("menu")
    const items = screen.getAllByRole("menuitem")
    expect(items[0]).toHaveFocus()
    fireEvent.keyDown(menu, { key: "ArrowDown" })
    expect(items[1]).toHaveFocus()
    fireEvent.keyDown(menu, { key: "ArrowUp" })
    expect(items[0]).toHaveFocus()
    fireEvent.keyDown(menu, { key: "End" })
    expect(items[items.length - 1]).toHaveFocus()
    fireEvent.keyDown(menu, { key: "Home" })
    expect(items[0]).toHaveFocus()
    fireEvent.keyDown(window, { key: "Escape" })
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    expect(notesMenuTrigger).toHaveFocus()

    // Clicking trigger while open toggles menu closed; outside pointerdown closes; Tab/blur closes
    await user.click(notesMenuTrigger)
    expect(screen.getByRole("menu")).toBeInTheDocument()
    await user.click(notesMenuTrigger)
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()

    await user.click(notesMenuTrigger)
    expect(screen.getByRole("menu")).toBeInTheDocument()
    fireEvent.pointerDown(document.body)
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()

    await user.click(notesMenuTrigger)
    expect(screen.getByRole("menu")).toBeInTheDocument()
    await user.tab()
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()

    // Focus leaving menu programmatically closes it
    await user.click(notesMenuTrigger)
    const menuEl = screen.getByRole("menu")
    fireEvent.blur(menuEl, { relatedTarget: editorTab })
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()

    // Maximize via menu item and close via menu item
    await user.click(
      screen.getByRole("button", { name: "Tab actions for Notes" })
    )
    await user.click(screen.getByRole("menuitem", { name: "Maximize" }))
    expect(
      document.querySelector('[data-slot="dock-group"][data-maximized="true"]')
    ).toBeInTheDocument()
    await user.click(
      screen.getByRole("button", { name: "Tab actions for Notes" })
    )
    await user.click(screen.getByRole("menuitem", { name: "Restore" }))
    expect(
      document.querySelector('[data-slot="dock-group"][data-maximized="true"]')
    ).not.toBeInTheDocument()
    await user.click(
      screen.getByRole("button", { name: "Tab actions for Notes" })
    )
    await user.click(screen.getByRole("menuitem", { name: "Close" }))
    expect(screen.queryByRole("tab", { name: "Notes" })).not.toBeInTheDocument()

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

  it("closes the final closable tab and transitions to emptyContent", async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()
    function SingleTabHarness() {
      const [layout, setLayout] = React.useState<DockNode | null>({
        type: "group",
        id: "solo",
        tabs: ["only"],
        activeTab: "only",
      })
      return (
        <DockLayout
          layout={layout}
          onLayoutChange={(next) => {
            setLayout(next)
            onLayoutChange(next)
          }}
          panels={{
            only: { title: "Only", render: () => <div>Only panel</div> },
          }}
          emptyContent="Workspace empty"
        />
      )
    }

    render(<SingleTabHarness />)
    expect(screen.getByText("Only panel")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Close Only" }))
    expect(onLayoutChange).toHaveBeenLastCalledWith(null)
    expect(screen.getByText("Workspace empty")).toBeInTheDocument()
  })

  it("supports drag-and-drop drop zones, tab reorder drop, and verified splitter pointer resize", () => {
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)

    const notesTab = screen.getByRole("tab", { name: "Notes" })
    const editorTab = screen.getByRole("tab", { name: "Editor" })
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

    // Drag-and-drop reorder within group: drop Notes onto Editor tab
    const reorderStart = createEvent.dragStart(notesTab)
    Object.defineProperty(reorderStart, "dataTransfer", { value: dataTransfer })
    fireEvent(notesTab, reorderStart)

    const reorderOver = createEvent.dragOver(editorTab)
    Object.defineProperty(reorderOver, "dataTransfer", { value: dataTransfer })
    fireEvent(editorTab, reorderOver)

    const reorderDrop = createEvent.drop(editorTab)
    Object.defineProperty(reorderDrop, "dataTransfer", { value: dataTransfer })
    fireEvent(editorTab, reorderDrop)

    const afterReorder = onLayoutChange.mock.calls.at(-1)?.[0] as DockNode
    expect(afterReorder.type).toBe("split")
    if (afterReorder.type === "split") {
      const g1 = afterReorder.children[0]!
      expect(g1.type).toBe("group")
      if (g1.type === "group") {
        expect(g1.tabs).toEqual(["notes", "editor"])
      }
    }

    // Dropping an unknown panel id on a group is safely ignored
    const invalidDrop = createEvent.drop(resultsGroup)
    Object.defineProperty(invalidDrop, "dataTransfer", {
      value: { getData: () => "unknown-panel" },
    })
    const callsBeforeInvalid = onLayoutChange.mock.calls.length
    fireEvent(resultsGroup, invalidDrop)
    expect(onLayoutChange.mock.calls.length).toBe(callsBeforeInvalid)

    // Drag over with no active drag is a no-op
    fireEvent.dragOver(resultsGroup)
    expect(
      document.querySelector('[data-slot="dock-drop-indicator"]')
    ).not.toBeInTheDocument()

    // Drag start + hover all zones (center, left, top, bottom, right) + dragLeave + dragEnd
    const movedNotesTab = screen.getByRole("tab", { name: "Notes" })
    const dragStart = createEvent.dragStart(movedNotesTab)
    Object.defineProperty(dragStart, "dataTransfer", { value: dataTransfer })
    fireEvent(movedNotesTab, dragStart)

    const hoverZones = [
      { x: 100, y: 100, expected: "center" },
      { x: 5, y: 100, expected: "left" },
      { x: 100, y: 5, expected: "top" },
      { x: 100, y: 195, expected: "bottom" },
      { x: 195, y: 100, expected: "right" },
    ]
    for (const { x, y, expected } of hoverZones) {
      const over = createEvent.dragOver(resultsGroup)
      Object.defineProperty(over, "dataTransfer", { value: dataTransfer })
      Object.defineProperty(over, "clientX", { value: x })
      Object.defineProperty(over, "clientY", { value: y })
      fireEvent(resultsGroup, over)
      expect(
        document.querySelector('[data-slot="dock-drop-indicator"]')
      ).toHaveAttribute("data-zone", expected)
    }

    fireEvent.dragLeave(resultsGroup, { relatedTarget: document.body })
    expect(
      document.querySelector('[data-slot="dock-drop-indicator"]')
    ).not.toBeInTheDocument()

    // Re-enter right zone and drop to split
    const dragOver = createEvent.dragOver(resultsGroup)
    Object.defineProperty(dragOver, "dataTransfer", { value: dataTransfer })
    Object.defineProperty(dragOver, "clientX", { value: 195 })
    Object.defineProperty(dragOver, "clientY", { value: 100 })
    fireEvent(resultsGroup, dragOver)

    const drop = createEvent.drop(resultsGroup)
    Object.defineProperty(drop, "dataTransfer", { value: dataTransfer })
    Object.defineProperty(drop, "clientX", { value: 195 })
    Object.defineProperty(drop, "clientY", { value: 100 })
    fireEvent(resultsGroup, drop)

    fireEvent.dragEnd(movedNotesTab)

    const lastAfterDrop = onLayoutChange.mock.calls.at(-1)?.[0] as DockNode
    expect(lastAfterDrop.type).toBe("split")
    if (lastAfterDrop.type === "split") {
      expect(lastAfterDrop.children).toHaveLength(3)
      const rightMost = lastAfterDrop.children[2]!
      expect(rightMost.type).toBe("group")
      if (rightMost.type === "group") {
        expect(rightMost.tabs).toEqual(["notes"])
      }
    }

    // Center drop merges Notes into Results group
    const notesTabAfterSplit = screen.getByRole("tab", { name: "Notes" })
    const centerStart = createEvent.dragStart(notesTabAfterSplit)
    Object.defineProperty(centerStart, "dataTransfer", { value: dataTransfer })
    fireEvent(notesTabAfterSplit, centerStart)
    const centerDrop = createEvent.drop(resultsGroup)
    Object.defineProperty(centerDrop, "dataTransfer", { value: dataTransfer })
    Object.defineProperty(centerDrop, "clientX", { value: 100 })
    Object.defineProperty(centerDrop, "clientY", { value: 100 })
    fireEvent(resultsGroup, centerDrop)
    const mergedAfterCenter = onLayoutChange.mock.calls.at(-1)?.[0] as DockNode
    expect(mergedAfterCenter.type).toBe("split")
    expect(mergedAfterCenter).toMatchObject({
      type: "split",
      children: expect.arrayContaining([
        expect.objectContaining({
          type: "group",
          id: "g2",
          tabs: ["results", "notes"],
        }),
      ]),
    })
    if (mergedAfterCenter.type === "split") {
      expect(mergedAfterCenter.children).toHaveLength(2)
    }

    // Pointer resize splitter: verify NEW call with updated split sizes
    const callsBeforeResize = onLayoutChange.mock.calls.length
    const splitter = document.querySelector<HTMLElement>(
      '[data-slot="dock-resizer"]'
    )!
    // Zero-size split rect is safely ignored
    vi.spyOn(splitter.parentElement!, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 0,
      height: 0,
      right: 0,
      bottom: 0,
      x: 0,
      y: 0,
      toJSON: () => {},
    } as DOMRect)
    fireEvent.pointerDown(splitter, { clientX: 200 })
    fireEvent.pointerMove(window, { clientX: 240 })
    fireEvent.pointerUp(window)
    expect(onLayoutChange.mock.calls.length).toBe(callsBeforeResize)

    vi.spyOn(splitter.parentElement!, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 400,
      height: 300,
      right: 400,
      bottom: 300,
      x: 0,
      y: 0,
      toJSON: () => {},
    } as DOMRect)
    fireEvent.pointerDown(splitter, { clientX: 200 })
    fireEvent.pointerMove(window, { clientX: 240 })
    fireEvent.pointerUp(window)
    expect(onLayoutChange.mock.calls.length).toBeGreaterThan(callsBeforeResize)
    const resized = onLayoutChange.mock.calls.at(-1)?.[0] as DockNode
    expect(resized.type).toBe("split")
    if (resized.type === "split") {
      expect(resized.sizes[0]).toBeGreaterThan(33)
    }
  })

  it("supports vertical column splitter resize, dynamic panel sync, non-string titles, and missing panels", async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()

    function ColumnHarness() {
      const [layout, setLayout] = React.useState<DockNode | null>({
        type: "split",
        id: "col-root",
        direction: "column",
        sizes: [50, 50],
        children: [
          {
            type: "group",
            id: "top",
            tabs: ["topPanel", "missingPanel"],
            activeTab: "topPanel",
          },
          {
            type: "group",
            id: "bottom",
            tabs: ["bottomPanel"],
            activeTab: "bottomPanel",
          },
        ],
      })
      const [extraOpen, setExtraOpen] = React.useState(false)
      return (
        <div>
          <button
            type="button"
            onClick={() => {
              setExtraOpen(true)
              setLayout({
                type: "group",
                id: "top",
                tabs: ["topPanel", "extraPanel"],
                activeTab: "extraPanel",
              })
            }}
          >
            Add extra
          </button>
          <DockLayout
            layout={layout}
            onLayoutChange={(next) => {
              setLayout(next)
              onLayoutChange(next)
            }}
            panels={{
              topPanel: {
                title: <span>Top JSX</span>,
                render: () => <div>Top body</div>,
              },
              bottomPanel: {
                title: "Bottom",
                render: () => <div>Bottom body</div>,
              },
              ...(extraOpen
                ? {
                    extraPanel: {
                      title: "Extra",
                      render: () => <div>Extra body</div>,
                    },
                  }
                : {}),
            }}
          />
        </div>
      )
    }

    render(<ColumnHarness />)
    expect(screen.getByText("Top body")).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Top JSX" })).toBeInTheDocument()
    expect(
      screen.queryByRole("tab", { name: "missingPanel" })
    ).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Tab actions for topPanel" })
    ).toBeInTheDocument()

    const splitter = screen.getByRole("separator", { name: "Resize rows" })
    expect(splitter).toHaveAttribute("aria-orientation", "horizontal")
    splitter.focus()
    await user.keyboard("{ArrowDown}")
    expect(splitter).toHaveAttribute("aria-valuenow", "52")
    await user.keyboard("{ArrowUp}")
    expect(splitter).toHaveAttribute("aria-valuenow", "50")

    vi.spyOn(splitter.parentElement!, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      width: 300,
      height: 400,
      right: 300,
      bottom: 400,
      x: 0,
      y: 0,
      toJSON: () => {},
    } as DOMRect)
    fireEvent.pointerDown(splitter, { clientY: 200 })
    fireEvent.pointerMove(window, { clientY: 240 })
    fireEvent.pointerUp(window)
    const afterDrag = onLayoutChange.mock.calls.at(-1)?.[0] as DockNode
    expect(afterDrag.type).toBe("split")
    if (afterDrag.type === "split") {
      expect(afterDrag.sizes[0]).toBe(60)
    }

    // Dynamically adding a new panel allocates a host and renders its content
    await user.click(screen.getByRole("button", { name: "Add extra" }))
    expect(screen.getByText("Extra body")).toBeInTheDocument()
  })

  it("handles prototype-named panel IDs safely via Map hosts", () => {
    render(
      <DockLayout
        defaultLayout={{
          type: "group",
          id: "proto-group",
          tabs: ["constructor"],
          activeTab: "constructor",
        }}
        panels={{
          constructor: {
            title: "Constructor",
            render: () => <div>Safe panel body</div>,
          },
        }}
      />
    )
    expect(screen.getByText("Safe panel body")).toBeInTheDocument()
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(<Harness />)
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
