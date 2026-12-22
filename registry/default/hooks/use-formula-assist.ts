"use client"

import * as React from "react"

import {
  findSignature,
  formatParam,
  suggestFormula,
  type FormulaSchema,
  type FormulaSignature,
  type FormulaSuggestion,
} from "@/registry/default/lib/formula-input-utils"

type SuggestMode = "closed" | "typing" | "browsing"

function suggestWhileTyping(
  text: string,
  caret: number,
  suggestions: FormulaSuggestion[]
) {
  if (text.trim() === "") return []
  const [first] = suggestions
  const followsSpace = /\s/.test(text.charAt(caret - 1))
  if (first?.kind === "operator" && !followsSpace) return []
  return suggestions.filter(
    ({ kind, insert, start, end }) =>
      kind === "function" || insert !== text.slice(start, end)
  )
}

function describeSignature({ definition, activeParam }: FormulaSignature) {
  const params = definition.params.map(formatParam).join(", ")
  const active = definition.params[activeParam]
  const position = active ? `, argument ${activeParam + 1}: ${active.name}` : ""
  return `${definition.name}(${params})${position}`
}

export function useFormulaAssist(
  text: string,
  schema: FormulaSchema,
  isEnabled: boolean
) {
  const [cursor, setCursor] = React.useState<{
    caret: number
    mode: SuggestMode
  }>({ caret: 0, mode: "closed" })
  const [dismissedSignature, setDismissedSignature] = React.useState<
    string | null
  >(null)
  const [highlightedIndex, setHighlightedIndex] = React.useState(-1)
  const caret = Math.min(cursor.caret, text.length)
  const { mode } = cursor

  const suggestions = React.useMemo(() => {
    if (!isEnabled || mode === "closed") return []
    const found = suggestFormula(text, caret, schema)
    return mode === "typing" ? suggestWhileTyping(text, caret, found) : found
  }, [text, caret, schema, isEnabled, mode])
  const found = React.useMemo(
    () => (isEnabled ? findSignature(text, caret, schema.functions) : null),
    [text, caret, schema, isEnabled]
  )
  const signatureKey = found && `${found.start}:${found.definition.name}`
  const signature = signatureKey === dismissedSignature ? null : found

  const [first] = suggestions
  const isListOpen = first !== undefined
  const listKey = first
    ? JSON.stringify([
        mode,
        first.start,
        text.slice(first.start, caret),
        suggestions.map(({ kind, insert }) => [kind, insert]),
      ])
    : ""
  const [previousListKey, setPreviousListKey] = React.useState(listKey)
  if (listKey !== previousListKey) {
    const isSafeToPreselect =
      first !== undefined &&
      (mode === "browsing" || first.kind === "value" || first.start < caret)
    setPreviousListKey(listKey)
    setHighlightedIndex(isSafeToPreselect ? 0 : -1)
  }
  if (dismissedSignature !== null && !found) setDismissedSignature(null)

  const announcement = [
    isListOpen &&
      `${suggestions.length} suggestion${suggestions.length === 1 ? "" : "s"}`,
    signature && describeSignature(signature),
  ]
    .filter(Boolean)
    .join(". ")

  function moveCaret(next: number) {
    setCursor((previous) =>
      previous.caret === next ? previous : { caret: next, mode: "closed" }
    )
  }

  function dismiss() {
    if (isListOpen) setCursor({ caret, mode: "closed" })
    else if (signature) setDismissedSignature(signatureKey)
  }

  return {
    caret,
    suggestions,
    signature,
    announcement,
    activeIndex: Math.min(highlightedIndex, suggestions.length - 1),
    setCursor,
    setHighlightedIndex,
    moveCaret,
    dismiss,
  }
}
