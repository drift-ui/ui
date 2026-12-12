"use client"

import { useSyncExternalStore } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"

import { SegmentedControl } from "@/components/docs/segmented-control"
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"
import {
  DEFAULT_PRIMITIVE_LIBRARY,
  PRIMITIVE_LIBRARIES,
  readRememberedLibrary,
  rememberLibrary,
  type PrimitiveLibrary,
} from "@/lib/primitive-library"

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function usePrimitiveLibrary() {
  return useSyncExternalStore(
    subscribe,
    () => readRememberedLibrary(document.cookie),
    () => DEFAULT_PRIMITIVE_LIBRARY
  )
}

function chooseLibrary(library: PrimitiveLibrary) {
  rememberLibrary(library)
  listeners.forEach((listener) => listener())
}

export function StyleLibraryControl() {
  return (
    <SegmentedControl
      items={PRIMITIVE_LIBRARIES}
      value={usePrimitiveLibrary()}
      onValueChange={chooseLibrary}
      label="Build"
      className="self-start rounded-full border p-1"
    />
  )
}

export function StyleValueField({ styleId }: { styleId: string }) {
  const value = `${usePrimitiveLibrary()}-${styleId}`
  const { hasCopied, copy } = useCopyToClipboard()

  return (
    <div className="relative z-10 flex gap-2">
      <span className="flex h-control min-w-0 flex-1 items-center truncate rounded-control border bg-background px-3 font-mono text-xs shadow-control">
        <span className="text-muted-foreground">&quot;style&quot;:&nbsp;</span>
        &quot;{value}&quot;
      </span>
      <button
        type="button"
        onClick={() => copy(value)}
        aria-label={`Copy ${value}`}
        className="flex size-control shrink-0 items-center justify-center rounded-control border bg-secondary text-secondary-foreground shadow-control transition-[background-color,scale] outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-95"
      >
        {hasCopied ? (
          <CheckIcon className="size-3.5" />
        ) : (
          <CopyIcon className="size-3.5" />
        )}
      </button>
      <span role="status" className="sr-only">
        {hasCopied ? `Copied ${value}` : ""}
      </span>
    </div>
  )
}
