export type PrimitiveLibrary = "base" | "radix"

export const PRIMITIVE_LIBRARIES: { value: PrimitiveLibrary; label: string }[] =
  [
    { value: "base", label: "Base UI" },
    { value: "radix", label: "Radix UI" },
  ]

export const DEFAULT_PRIMITIVE_LIBRARY: PrimitiveLibrary = "base"

export const PRIMITIVE_LIBRARY_COOKIE = "drift-ui-primitives"

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

export function rememberLibrary(library: PrimitiveLibrary) {
  document.cookie = `${PRIMITIVE_LIBRARY_COOKIE}=${library}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`
}

export function readRememberedLibrary(cookie: string): PrimitiveLibrary {
  const value = cookie
    .split(";")
    .map((entry) => entry.trim())
    .find((entry) => entry.startsWith(`${PRIMITIVE_LIBRARY_COOKIE}=`))
    ?.split("=")[1]
  return isPrimitiveLibrary(value) ? value : DEFAULT_PRIMITIVE_LIBRARY
}

export function isPrimitiveLibrary(value: unknown): value is PrimitiveLibrary {
  return PRIMITIVE_LIBRARIES.some((library) => library.value === value)
}

export function componentPath(slug: string, library?: PrimitiveLibrary) {
  return library ? `/components/${library}/${slug}` : `/components/${slug}`
}

export function registryItemPath(slug: string, library: PrimitiveLibrary) {
  return library === "base" ? `/r/base/${slug}.json` : `/r/${slug}.json`
}
