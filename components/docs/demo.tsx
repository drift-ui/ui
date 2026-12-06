"use client"

import { createElement, Suspense, use, type ComponentType } from "react"

import { loadDemo } from "@/components/docs/demo-loader"
import { demoFilePath, type DemoRef } from "@/lib/demo-ref"

const demoLoads = new Map<string, Promise<ComponentType>>()

function loadDemoOnce(demo: DemoRef) {
  const key = demoFilePath(demo)
  const pending = demoLoads.get(key) ?? loadDemo(demo)
  demoLoads.set(key, pending)

  return pending
}

function LoadedDemo({ demo }: { demo: DemoRef }) {
  return createElement(use(loadDemoOnce(demo)))
}

export function Demo({ demo }: { demo: DemoRef }) {
  return (
    <Suspense fallback={null}>
      <LoadedDemo demo={demo} />
    </Suspense>
  )
}
