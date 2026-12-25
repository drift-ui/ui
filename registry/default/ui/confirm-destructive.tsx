"use client"

import * as React from "react"
import { AlertTriangleIcon, Loader2Icon } from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { cn } from "@/registry/default/lib/utils"
import { Button } from "@/registry/default/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/default/ui/dialog"
import { Input } from "@/registry/default/ui/input"
import { Label } from "@/registry/default/ui/label"

export interface ConfirmDestructiveProps {
  title: string
  description?: React.ReactNode
  resourceName: string
  onConfirm: () => void | Promise<void>
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  confirmLabel?: string
  pendingLabel?: string
  cancelLabel?: string
  inputLabel?: string
  placeholder?: string
  className?: string
  children?: React.ReactNode
}

function ConfirmDestructive({
  title,
  description,
  resourceName,
  onConfirm,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  confirmLabel = "Delete",
  pendingLabel = "Deleting...",
  cancelLabel = "Cancel",
  inputLabel,
  placeholder,
  className,
  children,
}: ConfirmDestructiveProps) {
  const { value: isOpen, setValue: setIsOpen } = useControllableState({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  })

  const [confirmationText, setConfirmationText] = React.useState("")
  const [isPending, setIsPending] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [wasOpen, setWasOpen] = React.useState(isOpen)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const openerRef = React.useRef<HTMLElement | null>(null)
  const wasOpenEffectRef = React.useRef(isOpen)
  const inputId = React.useId()

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen)
    if (!isOpen) {
      setConfirmationText("")
      setErrorMessage(null)
    }
  }

  const isMatch = resourceName.length > 0 && confirmationText === resourceName

  React.useEffect(() => {
    const previouslyOpen = wasOpenEffectRef.current
    wasOpenEffectRef.current = isOpen

    if (isOpen) {
      if (!previouslyOpen && !openerRef.current) {
        openerRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null
      }
      const frame = requestAnimationFrame(() => {
        inputRef.current?.focus()
      })
      return () => cancelAnimationFrame(frame)
    }

    if (previouslyOpen && openerRef.current) {
      const opener = openerRef.current
      openerRef.current = null
      const frame = requestAnimationFrame(() => {
        opener.focus()
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [isOpen])

  function handleOpenChange(nextOpen: boolean) {
    if (isPending && !nextOpen) return
    setIsOpen(nextOpen)
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!isMatch || isPending) return

    setIsPending(true)
    setErrorMessage(null)
    try {
      await onConfirm()
      handleOpenChange(false)
    } catch (error: unknown) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      )
    } finally {
      setIsPending(false)
    }
  }

  const trigger = React.isValidElement<{
    type?: React.ButtonHTMLAttributes<HTMLButtonElement>["type"]
    onClick?: React.MouseEventHandler<HTMLElement>
    "aria-haspopup"?: React.AriaAttributes["aria-haspopup"]
    "aria-expanded"?: React.AriaAttributes["aria-expanded"]
  }>(children)
    ? React.cloneElement(children, {
        type: "button",
        "aria-haspopup": "dialog",
        "aria-expanded": isOpen,
        onClick: (event: React.MouseEvent<HTMLElement>) => {
          children.props.onClick?.(event)
          if (!event.defaultPrevented) {
            openerRef.current = event.currentTarget
            handleOpenChange(true)
          }
        },
      })
    : children

  return (
    <Dialog open={isOpen} onOpenChange={handleOpenChange}>
      {trigger}
      <DialogContent
        data-slot="confirm-destructive"
        role="alertdialog"
        showCloseButton={false}
        className={cn("sm:max-w-md", className)}
      >
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2">
            <AlertTriangleIcon
              aria-hidden
              className="size-4 shrink-0 text-destructive"
            />
            <span>{title}</span>
          </DialogTitle>
          <DialogDescription>
            {description ??
              `This action cannot be undone. Type "${resourceName}" to confirm.`}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor={inputId}>
              {inputLabel ?? (
                <span>
                  Type{" "}
                  <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs text-foreground">
                    {resourceName}
                  </code>{" "}
                  to confirm
                </span>
              )}
            </Label>
            <Input
              ref={inputRef}
              id={inputId}
              autoFocus
              autoComplete="off"
              spellCheck={false}
              disabled={isPending}
              placeholder={placeholder ?? resourceName}
              value={confirmationText}
              onChange={(event) => setConfirmationText(event.target.value)}
            />
          </div>

          {errorMessage && (
            <p role="alert" className="text-sm text-destructive">
              {errorMessage}
            </p>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleOpenChange(false)}
            >
              {cancelLabel}
            </Button>
            <Button
              type="submit"
              variant="destructive"
              disabled={!isMatch || isPending}
              aria-busy={isPending || undefined}
            >
              {isPending && (
                <Loader2Icon aria-hidden className="animate-spin" />
              )}
              {isPending ? pendingLabel : confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export { ConfirmDestructive }
