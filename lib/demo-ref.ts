import type { PrimitiveLibrary } from "@/lib/primitive-library"

export type DemoRef = {
  slug: string
  example?: string
  library: PrimitiveLibrary
}

function pascalCase(value: string) {
  return value
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("")
}

export function demoExportName({ slug, example }: Omit<DemoRef, "library">) {
  return `${pascalCase(example ? `${slug}-${example}` : slug)}Preview`
}

export function demoFilePath({ slug, example, library }: DemoRef) {
  const root =
    library === "base" ? "components/preview/base" : "components/preview"

  return example
    ? `${root}/examples/${slug}/${example}.tsx`
    : `${root}/${slug}-preview.tsx`
}
