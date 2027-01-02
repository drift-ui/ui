import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { BoardFilm } from "@/components/landing/board-film"

const preferences = vi.hoisted(() => ({ theme: "light" }))

vi.mock("next-themes", () => ({
  useTheme: () => ({ resolvedTheme: preferences.theme }),
}))

const reducedMotion = Object.assign(new EventTarget(), { matches: false })

function setReducedMotion(matches: boolean) {
  act(() => {
    reducedMotion.matches = matches
    reducedMotion.dispatchEvent(new Event("change"))
  })
}

const observers = new Set<FakeObserver>()

class FakeObserver {
  constructor(
    private notify: (entries: { isIntersecting: boolean }[]) => void
  ) {}
  observe() {
    observers.add(this)
  }
  disconnect() {
    observers.delete(this)
  }
  report(isIntersecting: boolean) {
    this.notify([{ isIntersecting }])
  }
}

async function scrollIntoView(isIntersecting = true) {
  await act(async () => {
    for (const observer of [...observers]) observer.report(isIntersecting)
  })
}

async function renderNearby() {
  const view = render(<BoardFilm />)
  await scrollIntoView()
  return view
}

const play = vi.fn<() => Promise<void>>()
const pause = vi.fn<() => void>()

beforeEach(() => {
  preferences.theme = "light"
  reducedMotion.matches = false
  play.mockReset().mockResolvedValue(undefined)
  pause.mockReset()
  vi.stubGlobal("IntersectionObserver", FakeObserver)
  vi.stubGlobal("matchMedia", () => reducedMotion)
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play)
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause)
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  observers.clear()
})

describe("BoardFilm", () => {
  it("shows only the stills until the section is near", async () => {
    const { container } = render(<BoardFilm />)

    expect(container.querySelectorAll("img")).toHaveLength(2)
    expect(container.querySelector("video")).toBeNull()

    await scrollIntoView()

    expect(container.querySelector("video")).toHaveAttribute("preload", "none")
    expect(play).not.toHaveBeenCalled()
  })

  it("plays on screen and pauses off screen", async () => {
    await renderNearby()

    await scrollIntoView()
    expect(play).toHaveBeenCalledTimes(1)
    expect(pause).not.toHaveBeenCalled()

    await scrollIntoView(false)
    expect(pause).toHaveBeenCalledTimes(1)
  })

  it.each(["light", "dark"])("loads the %s film", async (theme) => {
    preferences.theme = theme
    const { container } = await renderNearby()

    const sources = [...container.querySelectorAll("source")]
    expect(sources.map((source) => source.getAttribute("src"))).toEqual([
      `https://media.drift-ui.dev/board-film/v1/${theme}.av1.mp4`,
      `https://media.drift-ui.dev/board-film/v1/${theme}.mp4`,
    ])
  })

  it("stays paused after the reader pauses it", async () => {
    const user = userEvent.setup()
    await renderNearby()
    await scrollIntoView()

    await user.click(screen.getByRole("button", { name: "Pause animation" }))
    expect(pause).toHaveBeenCalledTimes(1)

    await scrollIntoView()
    expect(play).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole("button", { name: "Play animation" })
    ).toBeInTheDocument()
  })

  it("waits for the play button when motion is reduced", async () => {
    reducedMotion.matches = true
    const user = userEvent.setup()
    await renderNearby()
    await scrollIntoView()
    expect(play).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: "Play animation" }))
    await scrollIntoView()
    expect(play).toHaveBeenCalledTimes(1)
  })

  it("stops when reduced motion is turned on during playback", async () => {
    await renderNearby()
    await scrollIntoView()
    expect(play).toHaveBeenCalledTimes(1)

    setReducedMotion(true)
    expect(pause).toHaveBeenCalledTimes(1)
    await scrollIntoView()
    expect(play).toHaveBeenCalledTimes(1)
    expect(
      screen.getByRole("button", { name: "Play animation" })
    ).toBeInTheDocument()
  })

  it.each([
    ["NotAllowedError", "Play animation"],
    ["AbortError", "Pause animation"],
  ])("after %s offers %s", async (name, label) => {
    play.mockRejectedValue(new DOMException("", name))
    await renderNearby()
    await scrollIntoView()

    expect(play).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("button", { name: label })).toBeInTheDocument()
  })
})
