import { readFileSync } from "node:fs"
import { join } from "node:path"

import { headingId, type ResourceOutlineItem } from "@/lib/resources"

export function resourceSourcePath(slug: string) {
  return join(process.cwd(), "content/resources", `${slug}.mdx`)
}

export function resourceOutline(slug: string): ResourceOutlineItem[] {
  const source = readFileSync(resourceSourcePath(slug), "utf8").replace(
    /^(`{3,})[^\n]*\n[\s\S]*?^\1$/gm,
    ""
  )

  return [...source.matchAll(/^## (.+)$/gm)].map(([, heading]) => {
    const label = heading.replaceAll("`", "")
    return { id: headingId(label), label }
  })
}
