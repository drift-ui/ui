import type { ReactElement } from "react"
import { describe, expect, it } from "vitest"

import { CodeSample } from "@/components/resources/article-blocks"

type FrameProps = { title: string; html: string; lines: number }

async function renderSample(className: string, code: string) {
  const frame = (await CodeSample({
    title: "Terminal",
    children: (
      <pre>
        <code className={className}>{code}</code>
      </pre>
    ),
  })) as ReactElement<FrameProps>

  return frame.props
}

describe("CodeSample", () => {
  it("highlights the fenced code without its trailing newline", async () => {
    const props = await renderSample("language-bash", "bun install\nbun dev\n")

    expect(props.title).toBe("Terminal")
    expect(props.lines).toBe(2)
    expect(props.html).toContain("install")
  })

  it("falls back to tsx for other fence languages", async () => {
    const props = await renderSample("language-yaml", "key: value\n")

    expect(props.lines).toBe(1)
    expect(props.html).toContain("value")
  })
})
