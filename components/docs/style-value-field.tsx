"use client"

import { CheckIcon, CopyIcon } from "lucide-react"

import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard"

export function StyleValueField({ value }: { value: string }) {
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
        <span aria-live="polite" className="sr-only">
          {hasCopied ? "Copied" : ""}
        </span>
      </button>
    </div>
  )
}
