"use client"

import { useRef } from "react"
import { Maximize2Icon } from "lucide-react"

import { cn } from "@/registry/default/lib/utils"
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/registry/default/ui/dialog"

export type ExpandOptions = { title: string; className?: string }

const ESCAPE_OWNERS =
  "[data-grabbed], [data-held], select:focus, textarea:focus, input:focus:not([type=checkbox], [type=radio])"

export function ExpandPreview({
  title,
  className,
  children,
}: ExpandOptions & { children: React.ReactNode }) {
  const stageRef = useRef<HTMLDivElement>(null)

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="hidden h-8 items-center gap-2 rounded-md px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50 sm:flex"
        >
          <Maximize2Icon className="size-3.5" />
          Expand
        </button>
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement).focus()
        }}
        onEscapeKeyDown={(event) => {
          if (stageRef.current?.querySelector(ESCAPE_OWNERS))
            event.preventDefault()
        }}
        className="inset-0 m-auto flex h-fit max-h-[85dvh] translate-none flex-col gap-0 overflow-hidden p-0 sm:max-w-[min(72rem,calc(100%-4rem))]"
      >
        <DialogTitle className="flex h-12 shrink-0 items-center border-b pr-12 pl-6 text-base">
          {title}
        </DialogTitle>
        <div
          ref={stageRef}
          data-theme-scope
          className={cn(
            "min-h-0 overflow-auto bg-background p-6 font-sans text-foreground",
            className
          )}
        >
          {children}
        </div>
      </DialogContent>
    </Dialog>
  )
}
