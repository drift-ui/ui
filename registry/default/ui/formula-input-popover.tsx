"use client"

import * as React from "react"

import {
  Popover,
  PopoverAnchor,
  PopoverContent,
} from "@/registry/default/ui/popover"

function FormulaInputPopover({
  open,
  onDismiss,
  anchorRef,
  content,
  children,
}: {
  open: boolean
  onDismiss: () => void
  anchorRef: React.RefObject<HTMLDivElement | null>
  content: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <Popover
      open={open}
      onOpenChange={(isOpening) => {
        if (!isOpening) onDismiss()
      }}
    >
      <PopoverAnchor
        virtualRef={anchorRef as React.RefObject<HTMLDivElement>}
      />
      {children}
      <PopoverContent
        align="start"
        aria-label="Formula help"
        onOpenAutoFocus={(event) => event.preventDefault()}
        onCloseAutoFocus={(event) => event.preventDefault()}
        onInteractOutside={(event) => {
          if (anchorRef.current?.contains(event.target as Node)) {
            event.preventDefault()
          }
        }}
        className="w-80 max-w-[calc(100vw-2rem)] p-0"
      >
        {content}
      </PopoverContent>
    </Popover>
  )
}

export { FormulaInputPopover }
