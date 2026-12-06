"use client"

import Link from "next/link"
import { useState } from "react"

type IntentLinkProps = Omit<React.ComponentProps<typeof Link>, "prefetch">

export function IntentLink({
  onPointerEnter,
  onFocus,
  onTouchStart,
  ...props
}: IntentLinkProps) {
  const [hasIntent, setHasIntent] = useState(false)

  return (
    <Link
      {...props}
      prefetch={hasIntent ? null : false}
      onPointerEnter={(event) => {
        setHasIntent(true)
        onPointerEnter?.(event)
      }}
      onFocus={(event) => {
        setHasIntent(true)
        onFocus?.(event)
      }}
      onTouchStart={(event) => {
        setHasIntent(true)
        onTouchStart?.(event)
      }}
    />
  )
}
