import { readFileSync } from "node:fs"
import { join } from "node:path"

import { headingId, type ResourceOutlineItem } from "@/lib/resources"

const FENCED_BLOCK =
  /^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1[`~]*[ \t]*$/gm

export function resourceSourcePath(slug: string) {
  return join(process.cwd(), "content/resources", `${slug}.mdx`)
}

export function headingText(markdown: string) {
  return markdown
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[`*]/g, "")
    .trim()
}

export function outlineFromSource(source: string): ResourceOutlineItem[] {
  return [...source.replace(FENCED_BLOCK, "").matchAll(/^## (.+)$/gm)].map(
    ([, heading]) => {
      const label = headingText(heading)
      return { id: headingId(label), label }
    }
  )
}

export function resourceOutline(slug: string) {
  return outlineFromSource(readFileSync(resourceSourcePath(slug), "utf8"))
}
