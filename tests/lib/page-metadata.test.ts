import { describe, expect, it } from "vitest"

import { createPageMetadata } from "@/lib/page-metadata"

describe("createPageMetadata", () => {
  it("shares one generated image between Open Graph and Twitter", () => {
    const { openGraph, twitter } = createPageMetadata({
      title: "Stepper",
      description: "Multi-step flows",
      path: "/components/base/stepper",
      imageBasePath: "/components/base/stepper",
      imageAlt: "Stepper preview",
    })
    const images = [
      {
        url: "/components/base/stepper/opengraph-image",
        width: 1200,
        height: 630,
        alt: "Stepper preview",
      },
    ]

    expect(openGraph?.images).toEqual(images)
    expect(twitter?.images).toEqual(images)
  })
})
