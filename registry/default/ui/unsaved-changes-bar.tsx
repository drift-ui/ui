"use client"

import * as React from "react"
import { createPortal } from "react-dom"
import { cva, type VariantProps } from "class-variance-authority"
import { Loader2Icon } from "lucide-react"
import { AnimatePresence, motion, MotionConfig } from "motion/react"

import { cn } from "@/registry/default/lib/utils"
import { Button } from "@/registry/default/ui/button"

const BAR_SPRING = { type: "spring", bounce: 0.2, visualDuration: 0.3 } as const
const BAR_HIDDEN = { opacity: 0, y: 16 }

const unsavedChangesBarVariants = cva(
  "pointer-events-none inset-x-0 z-50 flex justify-center px-4",
  {
    variants: {
      placement: {
        viewport: "fixed bottom-6",
        container: "absolute bottom-4",
      },
    },
    defaultVariants: {
      placement: "viewport",
    },
  }
)

function subscribeToNothing() {
  return () => {}
}

export interface UnsavedChangesBarProps
  extends
    Omit<React.ComponentProps<"div">, "children">,
    VariantProps<typeof unsavedChangesBarVariants> {
  dirty: boolean
  saving?: boolean
  onSave: () => void
  onDiscard: () => void
  message?: string
  saveLabel?: string
  savingLabel?: string
  discardLabel?: string
  warnOnUnload?: boolean
}

function UnsavedChangesBar({
  dirty,
  saving = false,
  onSave,
  onDiscard,
  placement,
  message = "You have unsaved changes",
  saveLabel = "Save",
  savingLabel = "Saving...",
  discardLabel = "Discard",
  warnOnUnload = true,
  "aria-label": ariaLabel = "Unsaved changes",
  className,
  ...props
}: UnsavedChangesBarProps) {
  const isClient = React.useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false
  )

  React.useEffect(() => {
    if (!dirty || !warnOnUnload) return

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ""
    }

    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [dirty, warnOnUnload])

  React.useEffect(() => {
    if (!dirty) return

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented) return
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key.toLowerCase() === "s"
      ) {
        event.preventDefault()
        if (!saving) {
          onSave()
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => window.removeEventListener("keydown", handleKeyDown)
  }, [dirty, saving, onSave])

  const bar = (
    <MotionConfig reducedMotion="user">
      <AnimatePresence>
        {dirty && (
          <motion.div
            key="unsaved-changes-bar"
            initial={BAR_HIDDEN}
            animate={{ opacity: 1, y: 0 }}
            exit={BAR_HIDDEN}
            transition={BAR_SPRING}
            className={unsavedChangesBarVariants({ placement })}
          >
            <div
              data-slot="unsaved-changes-bar"
              role="region"
              aria-label={ariaLabel}
              className={cn(
                "pointer-events-auto flex max-w-full flex-wrap items-center justify-between gap-2 rounded-xl border bg-popover px-3 py-2 text-popover-foreground shadow-lg sm:flex-nowrap sm:p-1.5 sm:pl-3",
                className
              )}
              {...props}
            >
              <span className="flex min-w-0 items-center gap-2 text-sm sm:whitespace-nowrap">
                <span
                  aria-hidden
                  className="size-2 shrink-0 rounded-full bg-warning"
                />
                <span>{message}</span>
              </span>
              <span
                aria-hidden
                className="mx-1 hidden h-5 w-px shrink-0 bg-border sm:block"
              />
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={onDiscard}
                >
                  {discardLabel}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={saving}
                  aria-busy={saving || undefined}
                  aria-keyshortcuts="Meta+s Control+s"
                  onClick={onSave}
                >
                  {saving && (
                    <Loader2Icon aria-hidden className="animate-spin" />
                  )}
                  {saving ? savingLabel : saveLabel}
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  )

  const liveRegion = (
    <span
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className="sr-only"
    >
      {dirty ? message : ""}
    </span>
  )

  if (placement === "container") {
    return (
      <>
        {liveRegion}
        {bar}
      </>
    )
  }

  return (
    <>
      {liveRegion}
      {isClient ? createPortal(bar, document.body) : null}
    </>
  )
}

export { UnsavedChangesBar, unsavedChangesBarVariants }
