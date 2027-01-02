"use client"

import { useCallback, useState } from "react"
import { PauseIcon, PlayIcon } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { useTheme } from "next-themes"

import { Button } from "@/registry/default/ui/button"

const FILMS = "https://media.drift-ui.dev/board-film/v1"
const AV1_TYPE = 'video/mp4; codecs="av01.0.09M.08"'

export function BoardFilmPlayer() {
  const { resolvedTheme } = useTheme()
  const prefersStill = useReducedMotion()
  const [isPlaying, setIsPlaying] = useState(!prefersStill)
  const film = `${FILMS}/${resolvedTheme === "dark" ? "dark" : "light"}`

  const playWhileVisible = useCallback(
    (video: HTMLVideoElement | null) => {
      if (!video || !isPlaying) return

      const observer = new IntersectionObserver(([entry]) => {
        if (!entry?.isIntersecting) {
          video.pause()
          return
        }
        video.play().catch((error: DOMException) => {
          if (error.name === "NotAllowedError") setIsPlaying(false)
        })
      })
      observer.observe(video)

      return () => {
        observer.disconnect()
        video.pause()
      }
    },
    [isPlaying]
  )

  return (
    <>
      <video
        key={film}
        ref={playWhileVisible}
        aria-hidden
        className="size-full object-cover"
        loop
        muted
        playsInline
        preload="none"
      >
        <source src={`${film}.av1.mp4`} type={AV1_TYPE} />
        <source src={`${film}.mp4`} type="video/mp4" />
      </video>
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={isPlaying ? "Pause animation" : "Play animation"}
        onClick={() => setIsPlaying(!isPlaying)}
        className="absolute right-3 bottom-3 rounded-full md:right-5 md:bottom-5"
      >
        {isPlaying ? <PauseIcon /> : <PlayIcon />}
      </Button>
    </>
  )
}
