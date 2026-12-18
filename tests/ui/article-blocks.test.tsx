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

  it("highlights a supported fence language", async () => {
    const yaml = await renderSample("language-yaml", "key: value\n")
    const tsx = await renderSample("language-tsx", "key: value\n")

    expect(yaml.html).toContain("key")
    expect(yaml.html).not.toBe(tsx.html)
  })

  it("falls back to tsx for an unsupported fence language", async () => {
    const props = await renderSample("language-md", "# Title\n")

    expect(props.lines).toBe(1)
    expect(props.html).toContain("Title")
  })
})
