import * as React from "react"
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { OrgChart, type OrgChartProps } from "@/registry/default/ui/org-chart"

type Person = {
  id: string
  name: string
  managerId: string | null
  dottedId?: string
}

const TEAM: Person[] = [
  { id: "ceo", name: "Ines", managerId: null },
  { id: "eng", name: "Tomas", managerId: "ceo" },
  { id: "ops", name: "Amara", managerId: "ceo" },
  { id: "ana", name: "Ana", managerId: "eng" },
  { id: "bo", name: "Bo", managerId: "eng" },
  { id: "cy", name: "Cy", managerId: "ops", dottedId: "eng" },
]

const getId = (person: Person) => person.id
const getManagerId = (person: Person) => person.managerId
const getDottedId = (person: Person) => person.dottedId
const getName = (person: Person) => person.name
const renderName = (person: Person) => <p>{person.name}</p>

function Chart(props: Partial<OrgChartProps<Person>>) {
  return (
    <OrgChart
      aria-label="Company"
      nodes={TEAM}
      getId={getId}
      getParentId={getManagerId}
      getLabel={getName}
      renderNode={renderName}
      {...props}
    />
  )
}

function MovableChart({
  onReparent,
}: {
  onReparent: (id: string, parentId: string) => void
}) {
  const [nodes, setNodes] = React.useState(TEAM)
  return (
    <Chart
      nodes={nodes}
      onReparent={(id, managerId) => {
        onReparent(id, managerId)
        setNodes((current) =>
          current.map((person) =>
            person.id === id ? { ...person, managerId } : person
          )
        )
      }}
    />
  )
}

function person(name: string) {
  return screen.getByRole("treeitem", { name })
}

function names() {
  return screen
    .getAllByRole("treeitem")
    .map((item) => within(item).getByRole("paragraph").textContent)
}

function treeTransform() {
  return screen.getByRole("tree").style.transform
}

function viewport() {
  return document.querySelector<HTMLElement>(
    '[data-slot="org-chart-viewport"]'
  )!
}

function screenCenterOf(name: string) {
  const numbers = (text: string) => text.match(/-?[\d.]+/g)!.map(Number)
  const [cameraX, cameraY, zoom] = numbers(treeTransform())
  const item = person(name)
  const [x, y] = numbers(item.style.transform)
  return {
    clientX: cameraX! + (x! + parseFloat(item.style.width) / 2) * zoom!,
    clientY: cameraY! + (y! + parseFloat(item.style.height) / 2) * zoom!,
  }
}

const POINTER = { pointerId: 1, button: 0 }

function dragTo(name: string, target: { clientX: number; clientY: number }) {
  fireEvent.pointerDown(person(name), { ...POINTER, ...screenCenterOf(name) })
  fireEvent.pointerMove(viewport(), { ...POINTER, ...target })
}

afterEach(() => {
  vi.useRealTimers()
})

describe("OrgChart", () => {
  it("describes the hierarchy to assistive technology", () => {
    render(<Chart getDottedParentId={getDottedId} />)

    expect(screen.getByRole("tree", { name: "Company" })).toBeInTheDocument()
    expect(names()).toEqual(["Ines", "Tomas", "Ana", "Bo", "Amara", "Cy"])
    expect(person("Bo")).toHaveAttribute("aria-level", "3")
    expect(person("Bo")).toHaveAttribute("aria-posinset", "2")
    expect(person("Bo")).toHaveAttribute("aria-setsize", "2")
    expect(person("Bo")).not.toHaveAttribute("aria-expanded")
    expect(person("Tomas")).toHaveAccessibleDescription("2 below")
    expect(person("Cy")).toHaveAccessibleDescription("Also reports to Tomas")
  })

  it("has one tab stop", () => {
    render(<Chart />)
    const stops = screen
      .getAllByRole("treeitem")
      .filter((item) => item.tabIndex === 0)
    expect(stops).toEqual([person("Ines")])
  })

  it("starts open to defaultExpandedDepth", () => {
    render(<Chart defaultExpandedDepth={1} />)
    expect(names()).toEqual(["Ines", "Tomas", "Amara"])
  })

  it("shows a message instead of an empty tree", () => {
    render(<Chart nodes={[]} />)
    expect(screen.queryByRole("tree")).not.toBeInTheDocument()
    expect(screen.getByText("Nothing to show yet")).toBeInTheDocument()
  })

  it("moves with the arrow keys, Home and End", async () => {
    const user = userEvent.setup()
    render(<Chart defaultExpandedDepth={1} />)
    act(() => person("Ines").focus())

    for (const [key, name] of [
      ["ArrowDown", "Tomas"],
      ["ArrowRight", "Amara"],
      ["ArrowLeft", "Tomas"],
      ["ArrowDown", "Tomas"],
      ["ArrowDown", "Ana"],
      ["ArrowUp", "Tomas"],
      ["End", "Amara"],
      ["Home", "Ines"],
      ["ArrowUp", "Ines"],
    ]) {
      await user.keyboard(`{${key}}`)
      expect(person(name!)).toHaveFocus()
    }
  })

  it("toggles with Enter, and with Space when moving is off", async () => {
    const user = userEvent.setup()
    render(<Chart />)
    act(() => person("Tomas").focus())

    await user.keyboard("{Enter}")
    expect(person("Tomas")).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("treeitem", { name: "Ana" })).toBeNull()

    await user.keyboard(" ")
    expect(person("Tomas")).toHaveAttribute("aria-expanded", "true")
    expect(person("Tomas")).toHaveFocus()
  })

  it("toggles from the button without moving the manager", async () => {
    const user = userEvent.setup()
    render(<Chart />)
    const before = person("Tomas").style.transform
    const camera = treeTransform()

    await user.click(screen.getByRole("button", { name: "Hide 2 below Tomas" }))
    expect(names()).toEqual(["Ines", "Tomas", "Amara", "Cy"])
    expect(person("Tomas").style.transform).toBe(before)
    expect(treeTransform()).toBe(camera)
    expect(person("Tomas")).toHaveFocus()
    expect(
      screen.getByRole("button", { name: "Show 2 below Tomas" })
    ).toHaveTextContent("2")
  })

  it("removes collapsed people after they fade out", () => {
    vi.useFakeTimers()
    render(<Chart />)
    fireEvent.click(screen.getByRole("button", { name: "Hide 2 below Tomas" }))
    expect(screen.getByText("Ana")).toBeInTheDocument()

    act(() => vi.advanceTimersByTime(300))
    expect(screen.queryByText("Ana")).not.toBeInTheDocument()
  })

  it("reports expansion and leaves it to the parent when controlled", async () => {
    const user = userEvent.setup()
    const onExpandedChange = vi.fn()
    render(<Chart expanded={["ceo"]} onExpandedChange={onExpandedChange} />)
    act(() => person("Tomas").focus())

    await user.keyboard("{Enter}")
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange).toHaveBeenCalledWith(["ceo", "eng"])
    expect(names()).toEqual(["Ines", "Tomas", "Amara"])
  })

  it("ignores shortcuts with a modifier and keys typed inside a card", () => {
    render(
      <Chart renderNode={({ name }) => <input aria-label={`Note ${name}`} />} />
    )
    const [root] = screen.getAllByRole("treeitem")
    fireEvent.keyDown(root!, { key: "Enter", metaKey: true })
    fireEvent.keyDown(screen.getByLabelText("Note Ines"), { key: "Enter" })
    expect(root).toHaveAttribute("aria-expanded", "true")
  })
})

describe("OrgChart search", () => {
  it("opens the path to a match and steps through matches", async () => {
    const user = userEvent.setup()
    render(<Chart defaultExpandedDepth={0} />)
    const search = screen.getByRole("textbox", { name: "Search the chart" })

    await user.type(search, "a")
    expect(screen.getByText("3 found")).toBeInTheDocument()
    expect(names()).toEqual(["Ines"])

    await user.keyboard("{Enter}")
    expect(screen.getByText("1 of 3")).toBeInTheDocument()
    expect(person("Tomas")).toHaveAttribute("data-match")

    await user.keyboard("{Enter}")
    expect(person("Ana")).toHaveAttribute("data-match")
    expect(person("Tomas")).not.toHaveAttribute("data-match")

    await user.keyboard("{Shift>}{Enter}{/Shift}")
    expect(person("Tomas")).toHaveAttribute("data-match")
    await user.click(screen.getByRole("button", { name: "Previous match" }))
    expect(screen.getByText("3 of 3")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Next match" }))
    expect(screen.getByText("1 of 3")).toBeInTheDocument()
  })

  it("starts from the last match when stepping back", async () => {
    const user = userEvent.setup()
    render(<Chart />)
    await user.type(screen.getByRole("textbox"), "a{Shift>}{Enter}{/Shift}")
    expect(screen.getByText("3 of 3")).toBeInTheDocument()
  })

  it("says when nothing matches and clears with Escape", async () => {
    const user = userEvent.setup()
    render(<Chart />)
    const search = screen.getByRole("textbox")

    await user.type(search, "zzz{Enter}")
    expect(screen.getByText("No matches")).toBeInTheDocument()
    await user.keyboard("{Escape}")
    expect(search).toHaveValue("")
    expect(screen.queryByText("No matches")).not.toBeInTheDocument()
  })

  it("is hidden without getLabel", () => {
    render(<Chart getLabel={undefined} />)
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Hide 2 below eng" })
    ).toBeInTheDocument()
  })
})

describe("OrgChart moving", () => {
  it("moves a person with the keyboard after confirming", async () => {
    const user = userEvent.setup()
    const onReparent = vi.fn()
    render(<MovableChart onReparent={onReparent} />)
    act(() => person("Tomas").focus())

    await user.keyboard(" ")
    expect(screen.getByText(/^Picked up Tomas/)).toBeInTheDocument()
    await user.keyboard("{ArrowRight}")
    expect(person("Amara")).toHaveAttribute("data-drop-target")
    expect(
      screen.getByText("Press Space to move Tomas under Amara")
    ).toBeInTheDocument()

    await user.keyboard(" ")
    const dialog = await screen.findByRole("dialog", {
      name: "Move Tomas under Amara?",
    })
    expect(dialog).toHaveTextContent("Everyone below Tomas (2) moves too")
    expect(onReparent).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: "Move" }))
    expect(onReparent).toHaveBeenCalledTimes(1)
    expect(onReparent).toHaveBeenCalledWith("eng", "ops")
    await waitFor(() => expect(person("Tomas")).toHaveFocus())
    expect(person("Tomas")).toHaveAttribute("aria-level", "3")
    expect(screen.getByText("Moved Tomas under Amara")).toBeInTheDocument()
  })

  it("refuses the person, their manager and people below them", async () => {
    const user = userEvent.setup()
    render(<MovableChart onReparent={vi.fn()} />)
    act(() => person("Tomas").focus())

    await user.keyboard(" {Enter}")
    expect(screen.getByText("Pick a new manager for Tomas")).toBeInTheDocument()
    await user.keyboard("{ArrowDown}{Enter}")
    expect(
      screen.getByText("Tomas can't move under Ana, who is below them")
    ).toBeInTheDocument()
    await user.keyboard("{Home}{Enter}")
    expect(
      screen.getByText("Tomas already reports to Ines")
    ).toBeInTheDocument()
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()

    await user.keyboard("{Escape}")
    expect(screen.getByText(/^Move cancelled/)).toBeInTheDocument()
    expect(person("Tomas")).not.toHaveAttribute("data-held")
  })

  it("leaves people in place when the dialog is cancelled", async () => {
    const user = userEvent.setup()
    const onReparent = vi.fn()
    render(<MovableChart onReparent={onReparent} />)
    dragTo("Cy", screenCenterOf("Tomas"))
    fireEvent.pointerUp(viewport(), { ...POINTER, ...screenCenterOf("Tomas") })

    const dialog = await screen.findByRole("dialog", {
      name: "Move Cy under Tomas?",
    })
    expect(dialog).not.toHaveTextContent("Everyone below")
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }))
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    await waitFor(() => expect(person("Cy")).toHaveFocus())
    expect(onReparent).not.toHaveBeenCalled()
  })

  it("marks the card under a dragged person and drops nothing on empty space", () => {
    render(<MovableChart onReparent={vi.fn()} />)
    const camera = treeTransform()

    dragTo("Cy", screenCenterOf("Tomas"))
    expect(person("Tomas")).toHaveAttribute("data-drop-target")
    expect(person("Cy")).toHaveAttribute("data-held")

    const emptySpace = { ...POINTER, clientX: 1, clientY: 1 }
    fireEvent.pointerMove(viewport(), emptySpace)
    expect(person("Tomas")).not.toHaveAttribute("data-drop-target")
    fireEvent.pointerUp(viewport(), emptySpace)
    expect(person("Cy")).not.toHaveAttribute("data-held")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(treeTransform()).toBe(camera)
  })

  it("cancels a drag when the pointer is taken away", () => {
    render(<MovableChart onReparent={vi.fn()} />)
    dragTo("Cy", screenCenterOf("Tomas"))
    fireEvent.pointerCancel(viewport(), POINTER)
    expect(person("Cy")).not.toHaveAttribute("data-held")
  })

  it("pans instead of moving people without onReparent", () => {
    render(<Chart />)
    const camera = treeTransform()
    dragTo("Cy", screenCenterOf("Tomas"))
    expect(person("Cy")).not.toHaveAttribute("data-held")
    expect(treeTransform()).not.toBe(camera)
  })
})

describe("OrgChart camera", () => {
  function zoomPercent() {
    return Number(screen.getByText(/^\d+%$/).textContent!.replace("%", ""))
  }

  it("zooms with the buttons and keys, and fits", async () => {
    const user = userEvent.setup()
    render(<Chart />)
    const start = zoomPercent()

    await user.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(zoomPercent()).toBeGreaterThan(start)
    await user.click(screen.getByRole("button", { name: "Zoom out" }))
    expect(zoomPercent()).toBe(start)

    act(() => person("Ines").focus())
    await user.keyboard("+=")
    expect(zoomPercent()).toBeGreaterThan(start)
    await user.keyboard("-")
    await user.keyboard("0")
    expect(zoomPercent()).toBe(start)
    await user.keyboard("-")
    await user.click(screen.getByRole("button", { name: "Fit to screen" }))
    expect(zoomPercent()).toBe(start)
  })

  it("zooms on wheel until the limit, then lets the page scroll", () => {
    render(<Chart />)
    const wheel = (deltaY: number) => {
      const event = createEvent.wheel(viewport(), { deltaY })
      fireEvent(viewport(), event)
      return event.defaultPrevented
    }
    const start = zoomPercent()
    expect(wheel(-200)).toBe(true)
    expect(zoomPercent()).toBeGreaterThan(start)
    expect(wheel(9999)).toBe(true)
    expect(zoomPercent()).toBe(20)
    expect(wheel(100)).toBe(false)
  })

  it("pans from the background and ignores small jitters", () => {
    render(<Chart />)
    const camera = treeTransform()
    const at = (clientX: number) => ({ ...POINTER, clientX, clientY: 0 })

    fireEvent.pointerDown(viewport(), at(0))
    fireEvent.pointerMove(viewport(), at(2))
    expect(treeTransform()).toBe(camera)
    fireEvent.pointerMove(viewport(), at(50))
    expect(treeTransform()).not.toBe(camera)

    const panned = treeTransform()
    fireEvent.pointerUp(viewport(), at(50))
    fireEvent.pointerMove(viewport(), at(90))
    expect(treeTransform()).toBe(panned)
  })

  it("zooms with two fingers", () => {
    render(<Chart />)
    const start = zoomPercent()
    const finger = (pointerId: number, clientX: number) => ({
      pointerId,
      button: 0,
      clientX,
      clientY: 0,
    })
    fireEvent.pointerDown(viewport(), finger(1, 100))
    fireEvent.pointerDown(viewport(), finger(2, 200))
    fireEvent.pointerMove(viewport(), finger(2, 220))
    expect(zoomPercent()).toBeGreaterThan(start)

    fireEvent.pointerUp(viewport(), finger(1, 100))
    const camera = treeTransform()
    fireEvent.pointerMove(viewport(), finger(2, 260))
    expect(treeTransform()).not.toBe(camera)
  })

  it("renders only people near the viewport and keeps the tab stop", async () => {
    const user = userEvent.setup()
    const crowd = Array.from({ length: 2000 }, (_, index) => ({
      id: String(index),
      name: `Person ${index}`,
      managerId: index === 0 ? null : "0",
    }))
    render(<Chart nodes={crowd} />)
    expect(screen.getAllByRole("treeitem").length).toBeLessThan(60)

    act(() => person("Person 0").focus())
    await user.keyboard("{End}")
    expect(person("Person 1999")).toHaveFocus()
  })
})
