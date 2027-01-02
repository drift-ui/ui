"use client"

import * as React from "react"
import { CheckIcon, CopyIcon, XIcon } from "lucide-react"

import { useCopyToClipboard } from "@/registry/default/hooks/use-copy-to-clipboard"
import { Button } from "@/registry/default/ui/button"

const ERROR_RESET_MS = 1600

function CopyButton({
  value,
  onCopy,
  onError,
  onClick,
  size,
  children,
  ...props
}: Omit<
  React.ComponentProps<typeof Button>,
  "asChild" | "value" | "onClick"
> & {
  value: string
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  onCopy?: (value: string) => void
  onError?: (error: unknown) => void
}) {
  const { copied, copy } = useCopyToClipboard()
  const [failed, setFailed] = React.useState(false)
  const failedTimerRef = React.useRef<ReturnType<typeof setTimeout>>(undefined)
  const latestCopyRef = React.useRef(0)
  const hasLabel = React.Children.toArray(children).length > 0

  React.useEffect(
    () => () => {
      latestCopyRef.current += 1
      clearTimeout(failedTimerRef.current)
    },
    []
  )

  async function handleClick(event: React.MouseEvent<HTMLButtonElement>) {
    onClick?.(event)
    if (event.defaultPrevented) return

    const attempt = ++latestCopyRef.current
    clearTimeout(failedTimerRef.current)
    setFailed(false)
    try {
      await copy(value)
    } catch (error) {
      if (attempt === latestCopyRef.current) {
        setFailed(true)
        failedTimerRef.current = setTimeout(
          () => setFailed(false),
          ERROR_RESET_MS
        )
      }
      onError?.(error)
      return
    }
    onCopy?.(value)
  }

  const isCopied = copied === value && !failed

  return (
    <>
      <Button
        type="button"
        data-slot="copy-button"
        data-state={failed ? "error" : isCopied ? "copied" : "idle"}
        aria-label={hasLabel ? undefined : "Copy"}
        size={size ?? (hasLabel ? "default" : "icon")}
        onClick={handleClick}
        {...props}
      >
        {failed ? <XIcon /> : isCopied ? <CheckIcon /> : <CopyIcon />}
        {children}
      </Button>
      <span aria-live="polite" className="sr-only">
        {failed ? "Copy failed" : isCopied ? "Copied" : ""}
      </span>
    </>
  )
}

export { CopyButton }
