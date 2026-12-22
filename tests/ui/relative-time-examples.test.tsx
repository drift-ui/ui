import { render, screen } from "@testing-library/react"
import { describe, expect, it } from "vitest"

import { RelativeTimeLocalesPreview } from "@/components/preview/examples/relative-time/locales"
import { RelativeTimePreview } from "@/components/preview/relative-time-preview"

describe("RelativeTime previews", () => {
  it("renders activity timestamps in RelativeTimePreview", () => {
    render(<RelativeTimePreview />)
    expect(screen.getByText("Production deploy")).toBeInTheDocument()
    expect(screen.getByText("Project created")).toBeInTheDocument()
    expect(document.querySelectorAll("time[datetime]")).toHaveLength(4)
  })

  it("renders multiple locales in RelativeTimeLocalesPreview", () => {
    render(<RelativeTimeLocalesPreview />)
    expect(screen.getByText("English (auto)")).toBeInTheDocument()
    expect(screen.getByText("Deutsch")).toBeInTheDocument()
    expect(document.querySelectorAll("time[datetime]")).toHaveLength(5)
  })
})
