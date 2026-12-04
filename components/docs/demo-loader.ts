import type { ComponentType } from "react"

import { demoExportName, type DemoRef } from "@/lib/demo-ref"

type DemoModule = Record<string, ComponentType | undefined>

function importExample(slug: string, example: string, isBase: boolean) {
  return isBase
    ? import(`@/components/preview/base/examples/${slug}/${example}.tsx`)
    : import(`@/components/preview/examples/${slug}/${example}.tsx`)
}

function importPreview(slug: string, isBase: boolean) {
  return isBase
    ? import(`@/components/preview/base/${slug}-preview.tsx`)
    : import(`@/components/preview/${slug}-preview.tsx`)
}

function importDemo({ slug, example, library }: DemoRef): Promise<DemoModule> {
  const isBase = library === "base"
  if (example) return importExample(slug, example, isBase)

  return importPreview(slug, isBase)
}

export async function loadDemo(demo: DemoRef): Promise<ComponentType> {
  const Component = (await importDemo(demo))[demoExportName(demo)]
  if (!Component) throw new Error(`Missing ${demoExportName(demo)}`)

  return Component
}
