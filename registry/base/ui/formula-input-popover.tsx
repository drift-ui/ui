"use client"

import * as React from "react"
import { Popover as PopoverPrimitive } from "@base-ui/react/popover"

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
    <PopoverPrimitive.Root
      open={open}
      onOpenChange={(isOpening, { event, reason }) => {
        if (isOpening) return
        const isInsideField =
          reason === "outside-press" &&
          anchorRef.current?.contains(event.target as Node)
        if (!isInsideField) onDismiss()
      }}
    >
      {children}
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Positioner
          anchor={anchorRef}
          align="start"
          sideOffset={4}
          className="isolate z-50"
        >
          <PopoverPrimitive.Popup
            aria-label="Formula help"
            initialFocus={false}
            finalFocus={false}
            className="z-50 w-80 max-w-[calc(100vw-2rem)] origin-(--transform-origin) rounded-box border bg-popover text-popover-foreground shadow-md outline-hidden data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95"
          >
            {content}
          </PopoverPrimitive.Popup>
        </PopoverPrimitive.Positioner>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export { FormulaInputPopover }
