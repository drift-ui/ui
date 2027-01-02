import Image from "next/image"

import { LazyMount } from "@/components/docs/lazy-mount"
import { BoardFilmPlayer } from "@/components/landing/board-film-player"
import { cn } from "@/registry/default/lib/utils"

const ALT = "A drift-ui component lifted out of a board of other components"
const STILL = {
  width: 1920,
  height: 1080,
  sizes: "(min-width: 1280px) 1200px, (min-width: 640px) 100vw, 134vw",
  fetchPriority: "high",
} as const

export function BoardFilm({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative aspect-4/3 overflow-hidden rounded-3xl border bg-muted sm:aspect-video",
        className
      )}
    >
      <Image
        {...STILL}
        alt={ALT}
        src="/videos/board-light.jpg"
        className="size-full object-cover dark:hidden"
      />
      <Image
        {...STILL}
        alt={ALT}
        src="/videos/board-dark.jpg"
        className="hidden size-full object-cover dark:block"
      />
      <LazyMount className="absolute inset-0">
        <BoardFilmPlayer />
      </LazyMount>
    </div>
  )
}
