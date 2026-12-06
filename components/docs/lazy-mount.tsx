"use client"

import { useCallback, useState } from "react"

const ROOT_MARGIN = "600px 0px"

export function LazyMount({
  eager = false,
  className,
  children,
}: {
  eager?: boolean
  className?: string
  children: React.ReactNode
}) {
  const [isMounted, setIsMounted] = useState(eager)

  const observe = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node || isMounted) return
      if (typeof IntersectionObserver === "undefined") {
        setIsMounted(true)
        return
      }

      const observer = new IntersectionObserver(
        (entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) return
          setIsMounted(true)
          observer.disconnect()
        },
        { rootMargin: ROOT_MARGIN }
      )
      observer.observe(node)

      return () => observer.disconnect()
    },
    [isMounted]
  )

  return (
    <div ref={observe} className={className}>
      {isMounted ? children : null}
    </div>
  )
}
