import {
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import axe from "axe-core"
import * as React from "react"
import { renderToString } from "react-dom/server"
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

function getGroup(groupId: string) {
  return document.querySelector<HTMLElement>(
    `[data-slot="dock-group"][data-group-id="${groupId}"]`
  )!
}

function getGroupTabs(groupId: string) {
  return within(getGroup(groupId))
    .getAllByRole("tab")
    .map((tab) => tab.textContent)
}

function getMaximizedGroup() {
  return document.querySelector<HTMLElement>(
    '[data-slot="dock-group"][data-maximized="true"]'
  )
}

function getDropZone() {
  return (
    document.querySelector<HTMLElement>('[data-slot="dock-drop-indicator"]')
      ?.dataset.zone ?? null
  )
}

function getInsertion() {
  const marker = document.querySelector<HTMLElement>(
    '[data-slot="dock-tab-insertion"]'
  )
  if (!marker) return null
  return `${marker.dataset.side} ${marker.parentElement!.textContent}`
}

function mockRect(
  element: Element,
  { left = 0, top = 0, width = 200, height = 200 }
) {
  vi.spyOn(element, "getBoundingClientRect").mockReturnValue({
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => {},
  })
}

function fireDrag(
  type: "dragStart" | "dragOver" | "dragLeave" | "drop",
  element: Element,
  init: { clientX?: number; clientY?: number; relatedTarget?: Element } = {}
) {
  const event = createEvent[type](element)
  const values = {
    clientX: 0,
    clientY: 0,
    relatedTarget: null,
    dataTransfer: { setData: vi.fn(), effectAllowed: "" },
    ...init,
  }
  for (const [key, value] of Object.entries(values)) {
    Object.defineProperty(event, key, { value })
  }
  fireEvent(element, event)
  return event
}

async function chooseFromMenu(
  user: ReturnType<typeof userEvent.setup>,
  panelTitle: string,
  itemName: string
) {
  await user.click(
    screen.getByRole("button", { name: `Tab actions for ${panelTitle}` })
  )
  await user.click(await screen.findByRole("menuitem", { name: itemName }))
}

describe("DockLayout", () => {
  it("keeps a panel mounted while it is switched, split, moved and maximized", async () => {
    const user = userEvent.setup()
    const onMount = vi.fn()
    const onUnmount = vi.fn()
    render(<Harness onEditorMount={onMount} onEditorUnmount={onUnmount} />)

    const input = screen.getByRole("textbox", { name: "editor input" })
    await user.clear(input)
    await user.type(input, "select 1")

    await user.click(screen.getByRole("tab", { name: "Notes" }))
    await user.click(screen.getByRole("tab", { name: "Editor" }))
    await chooseFromMenu(user, "Editor", "Split right")
    expect(getGroupTabs("g1")).toEqual(["Notes"])
    await chooseFromMenu(user, "Editor", "Move to Results group")
    expect(getGroupTabs("g2")).toEqual(["Results", "Editor"])
    await user.dblClick(screen.getByRole("tab", { name: "Editor" }))
    await user.dblClick(screen.getByRole("tab", { name: "Editor" }))

    expect(screen.getByRole("textbox", { name: "editor input" })).toBe(input)
    expect(input).toHaveValue("select 1")
    expect(onMount).toHaveBeenCalledTimes(1)
    expect(onUnmount).not.toHaveBeenCalled()
  })

  it("restores scroll positions after the browser resets them on a move", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole("textbox", { name: "editor input" })
    const host = input.closest<HTMLElement>('[data-slot="dock-panel-host"]')!
    host.scrollTop = 120
    fireEvent.scroll(host)

    await user.click(screen.getByRole("tab", { name: "Notes" }))
    host.scrollTop = 0
    fireEvent.scroll(host)
    await user.click(screen.getByRole("tab", { name: "Editor" }))

    expect(host.scrollTop).toBe(120)
  })

  it("drops saved scroll positions for elements that left the panel", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const input = screen.getByRole("textbox", { name: "editor input" })
    const host = input.closest<HTMLElement>('[data-slot="dock-panel-host"]')!
    const scroller = document.createElement("div")
    host.append(scroller)
    scroller.scrollTop = 40
    fireEvent.scroll(scroller)
    scroller.remove()
    scroller.scrollTop = 0

    await user.click(screen.getByRole("tab", { name: "Notes" }))
    await user.click(screen.getByRole("tab", { name: "Editor" }))

    expect(scroller.scrollTop).toBe(0)
  })

  it("moves focus to the tab after a split, a move and a close", async () => {
    const user = userEvent.setup()
    render(<Harness />)

    await chooseFromMenu(user, "Editor", "Split down")
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Editor" })).toHaveFocus()
    )
    await chooseFromMenu(user, "Editor", "Move to Notes group")
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Editor" })).toHaveFocus()
    )
    await chooseFromMenu(user, "Editor", "Close")
    await waitFor(() =>
      expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus()
    )
    expect(screen.queryByRole("tab", { name: "Editor" })).toBeNull()
  })

  it("switches and closes tabs from the keyboard", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const editor = screen.getByRole("tab", { name: "Editor" })
    const notes = screen.getByRole("tab", { name: "Notes" })
    editor.focus()

    await user.keyboard("{ArrowRight}")
    expect(notes).toHaveFocus()
    expect(notes).toHaveAttribute("aria-selected", "true")
    await user.keyboard("{ArrowRight}")
    expect(editor).toHaveFocus()
    await user.keyboard("{ArrowLeft}")
    expect(notes).toHaveFocus()
    await user.keyboard("{Home}")
    expect(editor).toHaveFocus()
    await user.keyboard("{End}")
    expect(notes).toHaveFocus()

    await user.keyboard("{Delete}")
    expect(screen.queryByRole("tab", { name: "Notes" })).toBeNull()
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveFocus()
  })

  it("ignores Delete on a tab that cannot be closed", async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)
    const results = screen.getByRole("tab", { name: "Results" })
    results.focus()
    await user.keyboard("{Delete}")

    expect(results).toBeInTheDocument()
    expect(onLayoutChange).not.toHaveBeenCalled()
    expect(
      getGroup("g2").querySelector('[data-slot="dock-tab-close"]')
    ).toBeNull()
  })

  it("closes an inactive tab from its close button", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const closeNotes = screen
      .getByRole("tab", { name: "Notes" })
      .parentElement!.querySelector('[data-slot="dock-tab-close"]')!
    await user.click(closeNotes)

    expect(getGroupTabs("g1")).toEqual(["Editor"])
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveFocus()
  })

  it("cycles tabs with Ctrl+Tab and groups with F6, starting from the focused panel", () => {
    render(<Harness />)
    const input = screen.getByRole("textbox", { name: "editor input" })
    input.focus()

    fireEvent.keyDown(input, { key: "F6" })
    expect(screen.getByRole("tab", { name: "Results" })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: "F6", shiftKey: true })
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, { key: "Tab", ctrlKey: true })
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus()
    fireEvent.keyDown(document.activeElement!, {
      key: "Tab",
      ctrlKey: true,
      shiftKey: true,
    })
    expect(screen.getByRole("tab", { name: "Editor" })).toHaveFocus()
  })

  it("offers only the menu actions that apply", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    const trigger = screen.getByRole("button", {
      name: "Tab actions for Results",
    })
    await user.click(trigger)
    await screen.findByRole("menu")
    expect(
      screen.getAllByRole("menuitem").map((item) => item.textContent)
    ).toEqual(["Move to Editor group", "Maximize"])

    await user.keyboard("{Escape}")
    await waitFor(() => expect(trigger).toHaveFocus())
    expect(screen.queryByRole("menu")).toBeNull()
  })

  it("maximizes one group over the rest and restores it", async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await chooseFromMenu(user, "Editor", "Maximize")

    expect(getMaximizedGroup()).toBe(getGroup("g1"))
    expect(getGroup("g2")).toHaveClass("invisible")
    expect(document.querySelector('[data-slot="dock-resizer"]')).toHaveClass(
      "invisible"
    )

    const editor = screen.getByRole("tab", { name: "Editor" })
    editor.focus()
    fireEvent.keyDown(editor, { key: "F6" })
    expect(editor).toHaveFocus()

    await user.click(screen.getByRole("button", { name: "Restore panel" }))
    expect(getMaximizedGroup()).toBeNull()
    expect(getGroup("g2")).not.toHaveClass("invisible")

    await user.dblClick(editor)
    expect(getMaximizedGroup()).toBe(getGroup("g1"))
    await chooseFromMenu(user, "Editor", "Split right")
    expect(getMaximizedGroup()).toBeNull()
  })

  it("splits when a tab is dropped over panel content", () => {
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)
    const content = screen.getByText("Results body")
    mockRect(getGroup("g2").querySelector('[data-slot="dock-body"]')!, {})

    expect(fireDrag("dragOver", content).defaultPrevented).toBe(false)
    expect(getDropZone()).toBeNull()

    fireDrag("dragStart", screen.getByRole("tab", { name: "Notes" }))
    const points = [
      { clientX: 100, clientY: 100, zone: "center" },
      { clientX: 5, clientY: 100, zone: "left" },
      { clientX: 100, clientY: 5, zone: "top" },
      { clientX: 100, clientY: 195, zone: "bottom" },
      { clientX: 195, clientY: 100, zone: "right" },
    ]
    for (const { zone, ...point } of points) {
      expect(fireDrag("dragOver", content, point).defaultPrevented).toBe(true)
      expect(getDropZone()).toBe(zone)
    }

    const root = getGroup("g2").closest('[data-slot="dock-layout"]')!
    fireDrag("dragLeave", root, { relatedTarget: content })
    expect(getDropZone()).toBe("right")
    fireDrag("dragLeave", root, { relatedTarget: document.body })
    expect(getDropZone()).toBeNull()

    fireDrag("drop", content, { clientX: 195, clientY: 100 })
    expect(onLayoutChange).toHaveBeenCalledTimes(1)
    expect(onLayoutChange.mock.calls[0]![0]).toMatchObject({
      type: "split",
      direction: "row",
      children: [
        { id: "g1", tabs: ["editor"] },
        { id: "g2", tabs: ["results"] },
        { type: "group", tabs: ["notes"] },
      ],
    })
    expect(screen.getByRole("tab", { name: "Notes" })).toHaveFocus()
  })

  it("marks where a dragged tab will land and reorders on drop", () => {
    render(<Harness />)
    const editor = screen.getByRole("tab", { name: "Editor" })
    const notes = screen.getByRole("tab", { name: "Notes" })
    const results = screen.getByRole("tab", { name: "Results" })
    mockRect(editor, { left: 0, width: 80 })
    mockRect(notes, { left: 80, width: 80 })
    mockRect(results, { left: 200, width: 80 })

    fireDrag("dragStart", notes)
    fireDrag("dragOver", results, { clientX: 210 })
    expect(getInsertion()).toBe("before Results")
    fireDrag("dragOver", results, { clientX: 270 })
    expect(getInsertion()).toBe("after Results")
    fireDrag("dragOver", editor, { clientX: 10 })
    expect(getInsertion()).toBe("before Editor")
    fireDrag("drop", editor, { clientX: 10 })

    expect(getInsertion()).toBeNull()
    expect(getGroupTabs("g1")).toEqual(["Notes", "Editor"])
  })

  it("rejects drops that would change nothing", () => {
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)
    const editor = screen.getByRole("tab", { name: "Editor" })
    const results = screen.getByRole("tab", { name: "Results" })
    const content = screen.getByText("Results body")
    const root = getGroup("g2").closest('[data-slot="dock-layout"]')!

    fireDrag("dragStart", results)
    expect(fireDrag("dragOver", content).defaultPrevented).toBe(false)
    expect(fireDrag("dragOver", results).defaultPrevented).toBe(false)
    expect(fireDrag("dragOver", root).defaultPrevented).toBe(false)
    fireDrag("drop", content)
    fireDrag("drop", content)

    fireDrag("dragStart", editor)
    fireEvent.dragEnd(editor)
    fireDrag("drop", content)
    expect(onLayoutChange).not.toHaveBeenCalled()
  })

  it("resizes columns with the keyboard and pointer", async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()
    render(<Harness onLayoutChange={onLayoutChange} />)
    const resizer = screen.getByRole("separator", { name: "Resize columns" })
    resizer.focus()

    await user.keyboard("{ArrowRight}")
    expect(resizer).toHaveAttribute("aria-valuenow", "52")
    await user.keyboard("{Shift>}{ArrowLeft}{/Shift}")
    expect(resizer).toHaveAttribute("aria-valuenow", "42")
    await user.keyboard("{Home}")
    expect(resizer).toHaveAttribute("aria-valuenow", "10")
    await user.keyboard("{End}")
    expect(resizer).toHaveAttribute("aria-valuenow", "90")
    await user.keyboard("{Home}")

    onLayoutChange.mockClear()
    await user.keyboard("{ArrowDown}")
    mockRect(resizer.parentElement!, { width: 0, height: 0 })
    fireEvent.pointerDown(resizer, { clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 140 })
    mockRect(resizer.parentElement!, { width: 400 })
    fireEvent.pointerDown(resizer, { clientX: 100, button: 2 })
    fireEvent.pointerMove(window, { clientX: 140 })
    expect(onLayoutChange).not.toHaveBeenCalled()

    fireEvent.pointerDown(resizer, { clientX: 100 })
    fireEvent.pointerMove(window, { clientX: 180 })
    expect(resizer).toHaveAttribute("aria-valuenow", "30")
    fireEvent.pointerUp(window)
    fireEvent.pointerMove(window, { clientX: 300 })
    expect(resizer).toHaveAttribute("aria-valuenow", "30")
  })

  it("resizes rows and skips tabs without a panel", async () => {
    const user = userEvent.setup()
    render(
      <DockLayout
        defaultLayout={{
          type: "split",
          id: "rows",
          direction: "column",
          sizes: [50, 50],
          children: [
            { type: "group", id: "top", tabs: ["missing", "log"] },
            { type: "group", id: "bottom", tabs: ["constructor"] },
          ],
        }}
        panels={{
          log: {
            title: <em>Log</em>,
            icon: <svg data-testid="log-icon" />,
            render: () => <div>Log body</div>,
          },
          constructor: { title: "Builds", render: () => <div>Build body</div> },
        }}
      />
    )
    expect(getGroupTabs("top")).toEqual(["Log"])
    expect(screen.getByText("Log body")).toBeInTheDocument()
    expect(screen.getByText("Build body")).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Log" })).toContainElement(
      screen.getByTestId("log-icon")
    )
    expect(
      screen.getByRole("button", { name: "Tab actions for log" })
    ).toBeInTheDocument()

    const resizer = screen.getByRole("separator", { name: "Resize rows" })
    resizer.focus()
    await user.keyboard("{ArrowDown}")
    expect(resizer).toHaveAttribute("aria-valuenow", "52")
    await user.keyboard("{ArrowUp}")
    expect(resizer).toHaveAttribute("aria-valuenow", "50")
    mockRect(resizer.parentElement!, { height: 400 })
    fireEvent.pointerDown(resizer, { clientY: 200 })
    fireEvent.pointerMove(window, { clientY: 240 })
    expect(resizer).toHaveAttribute("aria-valuenow", "60")
  })

  it("shows and focuses the empty content after the last tab closes", async () => {
    const user = userEvent.setup()
    const onLayoutChange = vi.fn()
    render(
      <DockLayout
        defaultLayout={{ type: "group", id: "solo", tabs: ["only"] }}
        onLayoutChange={onLayoutChange}
        panels={{ only: { title: "Only", render: () => <p>Only body</p> } }}
        emptyContent="Nothing open"
      />
    )
    screen.getByRole("tab", { name: "Only" }).focus()
    await user.keyboard("{Delete}")

    expect(onLayoutChange).toHaveBeenCalledExactlyOnceWith(null)
    expect(screen.queryByText("Only body")).toBeNull()
    expect(screen.getByText("Nothing open")).toHaveFocus()
  })

  it("forwards the ref and runs consumer handlers alongside its own", () => {
    const ref = React.createRef<HTMLDivElement>()
    const handlers = {
      onDragOver: vi.fn(),
      onDragLeave: vi.fn(),
      onDrop: vi.fn(),
    }
    render(
      <DockLayout
        ref={ref}
        defaultLayout={INITIAL}
        panels={{}}
        onKeyDown={(event) => event.preventDefault()}
        {...handlers}
      />
    )
    const root = ref.current!
    expect(root).toHaveAttribute("data-slot", "dock-layout")
    fireDrag("dragOver", root)
    fireDrag("dragLeave", root)
    fireDrag("drop", root)
    for (const handler of Object.values(handlers)) {
      expect(handler).toHaveBeenCalledTimes(1)
    }
    root.tabIndex = -1
    root.focus()
    fireEvent.keyDown(root, { key: "F6" })
    expect(root).toHaveFocus()
  })

  it("renders the active panels on the server", () => {
    const html = renderToString(
      <DockLayout
        defaultLayout={INITIAL}
        panels={{
          editor: { title: "Editor", render: () => <p>Editor body</p> },
          notes: { title: "Notes", render: () => <p>Notes body</p> },
          results: { title: "Results", render: () => <p>Results body</p> },
        }}
      />
    )
    expect(html).toContain("Editor body")
    expect(html).toContain("Results body")
    expect(html).not.toContain("Notes body")
  })

  it("passes axe accessibility checks", async () => {
    const { container } = render(<Harness />)
    const results = await axe.run(container, {
      rules: { region: { enabled: false } },
    })
    expect(results.violations).toEqual([])
  })
})
