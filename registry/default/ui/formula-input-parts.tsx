"use client"

import * as React from "react"

import { cn } from "@/registry/default/lib/utils"
import type {
  FormulaSegment,
  FormulaSegmentKind,
} from "@/registry/default/lib/formula-editing"
import {
  formatParam,
  type FormulaSignature,
  type FormulaSuggestion,
} from "@/registry/default/lib/formula-input-utils"

const SEGMENT_CLASS_NAMES: Record<FormulaSegmentKind, string> = {
  field: "text-[color-mix(in_oklab,var(--chart-3)_65%,var(--foreground))]",
  function: "text-[color-mix(in_oklab,var(--chart-4)_45%,var(--foreground))]",
  string: "text-[color-mix(in_oklab,var(--chart-2)_65%,var(--foreground))]",
  number: "text-[color-mix(in_oklab,var(--chart-1)_65%,var(--foreground))]",
  boolean: "text-[color-mix(in_oklab,var(--chart-1)_65%,var(--foreground))]",
  operator: "text-muted-foreground",
  bracket: "text-muted-foreground",
  plain: "",
}

function FormulaHighlights({ segments }: { segments: FormulaSegment[] }) {
  return segments.map(({ start, text, kind, errorIndex, isMatchedBracket }) => (
    <span
      key={start}
      data-slot="formula-input-token"
      data-kind={kind}
      data-error={errorIndex ?? undefined}
      data-matched={isMatchedBracket || undefined}
      className={cn(
        SEGMENT_CLASS_NAMES[kind],
        "data-error:underline data-error:decoration-destructive data-error:decoration-wavy data-error:underline-offset-4 data-error:[text-decoration-skip-ink:none]",
        "data-matched:rounded-sm data-matched:bg-primary/15 data-matched:text-foreground"
      )}
    >
      {text}
    </span>
  ))
}

function FormulaSignatureHint({
  signature: { definition, activeParam },
}: {
  signature: FormulaSignature
}) {
  return (
    <div
      data-slot="formula-input-signature"
      className="flex flex-col gap-0.5 px-3 py-2 text-xs text-muted-foreground"
    >
      <span className="font-mono break-words">
        {definition.name}(
        {definition.params.map((param, index) => (
          <React.Fragment key={param.name}>
            {index > 0 && ", "}
            <span
              data-active={index === activeParam || undefined}
              className="data-active:font-semibold data-active:text-foreground data-active:underline data-active:underline-offset-4"
            >
              {formatParam(param)}
            </span>
          </React.Fragment>
        ))}
        )
      </span>
      {definition.description && <span>{definition.description}</span>}
    </div>
  )
}

function scrollIntoNearestView(element: HTMLLIElement | null) {
  element?.scrollIntoView({ block: "nearest" })
}

function FormulaSuggestionList({
  id,
  suggestions,
  activeIndex,
  onHighlight,
  onSelect,
}: {
  id: string
  suggestions: FormulaSuggestion[]
  activeIndex: number
  onHighlight: (index: number) => void
  onSelect: (suggestion: FormulaSuggestion) => void
}) {
  return (
    <ul
      id={id}
      role="listbox"
      aria-label="Suggestions"
      data-slot="formula-input-list"
      className="max-h-64 scroll-py-1 overflow-y-auto p-1"
    >
      {suggestions.map((suggestion, index) => (
        <li
          key={`${suggestion.kind}:${suggestion.insert}`}
          ref={index === activeIndex ? scrollIntoNearestView : undefined}
          id={`${id}-${index}`}
          role="option"
          aria-selected={index === activeIndex}
          onPointerDown={(event) => event.preventDefault()}
          onPointerMove={() => onHighlight(index)}
          onClick={() => onSelect(suggestion)}
          className="flex cursor-default items-baseline justify-between gap-3 rounded-sm px-2 py-1.5 text-sm aria-selected:bg-accent aria-selected:text-accent-foreground"
        >
          <span className="shrink-0 font-mono">{suggestion.label}</span>
          <span className="truncate text-xs text-muted-foreground">
            {suggestion.detail}
          </span>
        </li>
      ))}
    </ul>
  )
}

export { FormulaHighlights, FormulaSignatureHint, FormulaSuggestionList }
