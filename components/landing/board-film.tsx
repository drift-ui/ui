import Image from "next/image"

import { LazyMount } from "@/components/docs/lazy-mount"
import { BoardFilmPlayer } from "@/components/landing/board-film-player"
import { cn } from "@/registry/default/lib/utils"

const ALT = "A drift-ui component lifted out of a board of other components"
const STILL = {
  width: 1920,
  height: 1080,
  sizes: "(min-width: 1280px) 1200px, 100vw",
}

export function BoardFilm({ className }: { className?: string }) {
  return (
    <section
      aria-label="Components in use"
      className={cn(
        "mx-auto max-w-7xl px-4 pt-16 md:px-10 md:pt-24",
        className
      )}
    >
      <div className="relative aspect-video overflow-hidden rounded-3xl border bg-muted">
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
    </section>
  )
}
