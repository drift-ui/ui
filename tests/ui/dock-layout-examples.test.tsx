import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DockLayoutPreview } from "@/components/preview/dock-layout-preview"
import { examples } from "@/components/preview/examples/dock-layout"
import { DockLayoutNestedPreview } from "@/components/preview/examples/dock-layout/nested"

describe("DockLayout previews", () => {
  it("renders SQL workbench in DockLayoutPreview and resets layout", async () => {
    const user = userEvent.setup()
    render(<DockLayoutPreview />)
    expect(screen.getByRole("tab", { name: "Schema" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "query.sql" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Results" })).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Close query.sql" }))
    expect(
      screen.queryByRole("tab", { name: "query.sql" })
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Reset layout" }))
    expect(screen.getByRole("tab", { name: "query.sql" })).toBeInTheDocument()
  })

  it("renders serializable JSON workspace in DockLayoutNestedPreview", () => {
    render(<DockLayoutNestedPreview />)
    expect(screen.getByRole("tab", { name: "Files" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Preview" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Inspector" })).toBeInTheDocument()
    expect(screen.getByText(/"direction":"row"/)).toBeInTheDocument()
    expect(examples).toHaveLength(1)
  })
})
