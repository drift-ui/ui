"use client"

import { useScrolledPast } from "@/hooks/use-scrolled-past"
import { cn } from "@/registry/default/lib/utils"

export function ScrollAwareHeader({
  className,
  ...props
}: React.ComponentProps<"header">) {
  const scrolled = useScrolledPast()

  return (
    <header
      data-scrolled={scrolled || undefined}
      className={cn("group/header", className)}
      {...props}
    />
  )
}
