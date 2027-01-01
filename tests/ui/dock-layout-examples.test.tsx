import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DockLayoutPreview } from "@/components/preview/dock-layout-preview"
import { examples } from "@/components/preview/examples/dock-layout"
import { DockLayoutNestedPreview } from "@/components/preview/examples/dock-layout/nested"

describe("DockLayout previews", () => {
  it("renders SQL workbench in DockLayoutPreview, preserves edits, and resets maximize state", async () => {
    const user = userEvent.setup()
    render(<DockLayoutPreview />)
    expect(screen.getByRole("tab", { name: "Schema" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "query.sql" })).toBeInTheDocument()
    expect(screen.getByRole("tab", { name: "Results" })).toBeInTheDocument()

    const editor = screen.getByRole("textbox", { name: "SQL query editor" })
    const initialSql = (editor as HTMLTextAreaElement).value
    await user.type(editor, " -- edited")
    await user.click(screen.getByRole("tab", { name: "Notes" }))
    const notes = screen.getByRole("textbox", { name: "Notes" })
    const initialNotes = (notes as HTMLTextAreaElement).value
    await user.type(notes, " updated")

    // Switch away and back to confirm both textarea values persist
    await user.click(screen.getByRole("tab", { name: "query.sql" }))
    expect(
      screen.getByRole("textbox", { name: "SQL query editor" })
    ).toHaveValue(`${initialSql} -- edited`)
    await user.click(screen.getByRole("tab", { name: "Notes" }))
    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveValue(
      `${initialNotes} updated`
    )

    // Switch back to query.sql, close it, and maximize another group
    await user.click(screen.getByRole("tab", { name: "query.sql" }))
    await user.click(screen.getByRole("button", { name: "Close query.sql" }))
    expect(
      screen.queryByRole("tab", { name: "query.sql" })
    ).not.toBeInTheDocument()

    const maxButtons = screen.getAllByRole("button", { name: "Maximize panel" })
    await user.click(maxButtons[0]!)
    expect(
      document.querySelector('[data-slot="dock-group"][data-maximized="true"]')
    ).toBeInTheDocument()

    // Reset layout must clear maximized state and restore the closed tab
    await user.click(screen.getByRole("button", { name: "Reset layout" }))
    expect(
      document.querySelector('[data-slot="dock-group"][data-maximized="true"]')
    ).not.toBeInTheDocument()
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
