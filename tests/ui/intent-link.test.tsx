import type { ComponentProps } from "react"
import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { IntentLink } from "@/components/intent-link"

vi.mock("next/link", () => ({
  default: ({
    prefetch,
    ...props
  }: ComponentProps<"a"> & { prefetch?: boolean | null }) => (
    <a data-prefetch={String(prefetch)} {...props} />
  ),
}))

describe("IntentLink", () => {
  it.each([
    ["hover", fireEvent.pointerEnter],
    ["focus", fireEvent.focus],
    ["touch", fireEvent.touchStart],
  ])("prefetches only the link that receives %s", (_intent, trigger) => {
    render(
      <>
        <IntentLink href="/components/stepper">stepper</IntentLink>
        <IntentLink href="/components/timeline">timeline</IntentLink>
      </>
    )
    const stepper = screen.getByRole("link", { name: "stepper" })
    const timeline = screen.getByRole("link", { name: "timeline" })

    expect(stepper.getAttribute("href")).toBe("/components/stepper")
    expect(stepper.dataset.prefetch).toBe("false")

    trigger(stepper)

    expect(stepper.dataset.prefetch).toBe("null")
    expect(timeline.dataset.prefetch).toBe("false")
  })
})
