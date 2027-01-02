import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { DockLayoutPreview } from "@/components/preview/dock-layout-preview"
import { DockLayoutNestedPreview } from "@/components/preview/examples/dock-layout/nested"

describe("DockLayout previews", () => {
  it("keeps edits across tab switches and resets the layout", async () => {
    const user = userEvent.setup()
    render(<DockLayoutPreview />)
    expect(screen.queryByRole("button", { name: "Reset layout" })).toBeNull()

    const editor = screen.getByRole("textbox", { name: "orders.sql" })
    await user.type(editor, "{enter}-- checked")
    await user.click(screen.getByRole("tab", { name: "refunds.sql" }))
    await user.click(screen.getByRole("tab", { name: "orders.sql" }))
    expect(screen.getByRole("textbox", { name: "orders.sql" })).toHaveValue(
      (editor as HTMLTextAreaElement).value
    )
    expect((editor as HTMLTextAreaElement).value).toMatch(/-- checked$/)

    await user.keyboard("{Delete}")
    expect(screen.queryByRole("tab", { name: "orders.sql" })).toBeNull()
    await user.click(screen.getByRole("button", { name: "Reset layout" }))
    expect(screen.getByRole("tab", { name: "orders.sql" })).toHaveAttribute(
      "aria-selected",
      "true"
    )
    expect(screen.queryByRole("button", { name: "Reset layout" })).toBeNull()
  })

  it("shows each output panel", async () => {
    const user = userEvent.setup()
    render(<DockLayoutPreview />)
    expect(screen.getByRole("cell", { name: "$48,210" })).toBeInTheDocument()
    await user.click(screen.getByRole("tab", { name: "History" }))
    expect(
      screen.getByText("syntax error near GROUP").closest('[role="tabpanel"]')
    ).toHaveAccessibleName("History")
    await user.click(screen.getByRole("tab", { name: "Chart" }))
    expect(
      screen
        .getAllByText("$48,210")
        .some((value) => value.closest('[role="tabpanel"] ul'))
    ).toBe(true)
  })

  it("prints the layout as it changes", async () => {
    const user = userEvent.setup()
    render(<DockLayoutNestedPreview />)
    const json = screen.getByText(/"id": "docs"/)
    expect(JSON.parse(json.textContent!).sizes).toEqual([26, 36, 38])

    screen.getAllByRole("separator", { name: "Resize columns" })[0]!.focus()
    await user.keyboard("{ArrowRight}")
    expect(JSON.parse(json.textContent!).sizes).toEqual([28, 34, 38])
  })
})
