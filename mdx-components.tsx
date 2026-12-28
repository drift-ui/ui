import { isValidElement, type ReactNode } from "react"
import type { MDXComponents } from "mdx/types"
import Image from "next/image"
import { IntentLink } from "@/components/intent-link"

import {
  Callout,
  CodeSample,
  Step,
  StepList,
  Table,
} from "@/components/resources/article-blocks"
import { headingId } from "@/lib/resources"

function textOf(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return `${node}`
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (isValidElement<{ children?: ReactNode }>(node)) {
    return textOf(node.props.children)
  }
  return ""
}

const components: MDXComponents = {
  h2: ({ children }) => {
    const id = headingId(textOf(children))

    return (
      <h2
        id={id}
        className="scroll-mt-32 font-display text-2xl font-medium tracking-[-0.03em]"
      >
        <a
          href={`#${id}`}
          className="outline-none hover:underline hover:decoration-border hover:underline-offset-8 focus-visible:underline"
        >
          {children}
        </a>
      </h2>
    )
  },
  a: ({ href = "", ...props }) =>
    href.startsWith("/") ? (
      <IntentLink href={href} {...props} />
    ) : (
      <a href={href} {...props} />
    ),
  Callout,
  CodeSample,
  Image,
  Step,
  StepList,
  Table,
}

export function useMDXComponents(): MDXComponents {
  return components
}
