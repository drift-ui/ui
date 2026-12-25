"use client"

import * as React from "react"
import { flushSync } from "react-dom"

import { cn } from "@/registry/default/lib/utils"
import {
  editFormulaPair,
  findMatchingBrackets,
  segmentFormula,
  type FormulaEdit,
} from "@/registry/default/lib/formula-editing"
import { defaultFunctions } from "@/registry/default/lib/formula-functions"
import {
  analyzeFormula,
  type FormulaAnalysis,
  type FormulaField,
  type FormulaFunction,
  type FormulaValueType,
} from "@/registry/default/lib/formula-input-utils"
import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { useFormulaAssist } from "@/registry/default/hooks/use-formula-assist"
import {
  FormulaHighlights,
  FormulaSignatureHint,
  FormulaSuggestionList,
} from "@/registry/default/ui/formula-input-parts"
import { FormulaInputPopover } from "@/registry/default/ui/formula-input-popover"

const TEXT_BOX =
  "px-3 py-2 text-base break-words whitespace-pre-wrap [scrollbar-gutter:stable] md:text-sm"

type HoveredError = { index: number; left: number; top: number }

function findErrorAtPoint(
  overlay: HTMLElement,
  x: number,
  y: number
): HoveredError | null {
  const origin = overlay.getBoundingClientRect()
  for (const span of overlay.querySelectorAll<HTMLElement>("[data-error]")) {
    for (const rect of span.getClientRects()) {
      const isInside =
        x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom
      if (!isInside) continue
      return {
        index: Number(span.dataset.error),
        left: rect.left - origin.left,
        top: rect.bottom - origin.top,
      }
    }
  }
  return null
}

function replaceSelectionKeepingUndo(insert: string) {
  if (typeof document.execCommand !== "function") return false
  return insert === ""
    ? document.execCommand("delete")
    : document.execCommand("insertText", false, insert)
}

function useParseCallback(
  text: string,
  analysis: FormulaAnalysis,
  onParse?: (analysis: FormulaAnalysis) => void
) {
  const reportedKey = React.useRef<string | null>(null)
  React.useEffect(() => {
    const key = JSON.stringify([text, analysis.type, analysis.errors])
    if (key === reportedKey.current) return
    reportedKey.current = key
    onParse?.(analysis)
  }, [text, analysis, onParse])
}

function FormulaInput({
  value,
  defaultValue = "",
  onValueChange,
  fields,
  functions = defaultFunctions,
  expectedType,
  onParse,
  ref,
  onKeyDown,
  onScroll,
  onFocus,
  onBlur,
  onPointerMove,
  onPointerLeave,
  onCompositionStart,
  onCompositionEnd,
  className,
  style,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...props
}: Omit<
  React.ComponentProps<"textarea">,
  "value" | "defaultValue" | "onChange" | "onSelect"
> & {
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  fields: FormulaField[]
  functions?: FormulaFunction[]
  expectedType?: FormulaValueType
  onParse?: (analysis: FormulaAnalysis) => void
}) {
  const listId = React.useId()
  const errorsId = React.useId()
  const rootRef = React.useRef<HTMLDivElement>(null)
  const overlayRef = React.useRef<HTMLDivElement>(null)
  const highlightsRef = React.useRef<HTMLDivElement>(null)
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  React.useImperativeHandle(
    ref,
    () => textareaRef.current as HTMLTextAreaElement
  )
  const { value: text, setValue: setText } = useControllableState({
    value,
    defaultValue,
    onChange: onValueChange,
  })
  const [isFocused, setIsFocused] = React.useState(false)
  const [isComposing, setIsComposing] = React.useState(false)
  const [hoveredError, setHoveredError] = React.useState<HoveredError | null>(
    null
  )
  const schema = React.useMemo(
    () => ({ fields, functions }),
    [fields, functions]
  )
  const analysis = React.useMemo(
    () => analyzeFormula(text, schema, expectedType),
    [text, schema, expectedType]
  )
  useParseCallback(text, analysis, onParse)

  const isUnwrapped = props.wrap === "off"
  const isEditable = !props.readOnly && !props.disabled
  const assist = useFormulaAssist(
    text,
    schema,
    isFocused && isEditable && !isComposing
  )
  const { caret, suggestions, signature, activeIndex } = assist
  const isListOpen = suggestions.length > 0
  const { errors } = analysis
  const segments = React.useMemo(
    () =>
      segmentFormula(
        text,
        errors,
        isFocused ? findMatchingBrackets(text, caret) : null
      ),
    [text, errors, isFocused, caret]
  )
  const hoveredMessage = hoveredError && errors[hoveredError.index]?.message
  const describedBy =
    [ariaDescribedBy, errors.length > 0 && errorsId]
      .filter(Boolean)
      .join(" ") || undefined

  function applyEdit(edit: FormulaEdit) {
    const textarea = textareaRef.current!
    const changesText = edit.start !== edit.end || edit.insert !== ""
    textarea.setSelectionRange(edit.start, edit.end)
    if (changesText && !replaceSelectionKeepingUndo(edit.insert)) {
      flushSync(() =>
        setText(text.slice(0, edit.start) + edit.insert + text.slice(edit.end))
      )
    }
    textarea.setSelectionRange(edit.caret, edit.caret)
    assist.setCursor({ caret: edit.caret, mode: "typing" })
  }

  function handleListKey(event: React.KeyboardEvent) {
    const count = suggestions.length
    switch (event.key) {
      case "ArrowDown":
        assist.setHighlightedIndex((activeIndex + 1) % count)
        return true
      case "ArrowUp":
        assist.setHighlightedIndex(
          (Math.max(activeIndex, 0) - 1 + count) % count
        )
        return true
      case "Enter":
      case "Tab": {
        const suggestion = suggestions[activeIndex]
        if (!suggestion || event.shiftKey) return false
        applyEdit(suggestion)
        return true
      }
      default:
        return false
    }
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    onKeyDown?.(event)
    setHoveredError(null)
    if (event.defaultPrevented || !isEditable) return
    if (event.nativeEvent.isComposing || event.keyCode === 229) return
    const { selectionStart: start, selectionEnd: end } = event.currentTarget
    const opensList =
      (event.altKey && event.key === "ArrowDown") ||
      (event.ctrlKey && event.key === " ")
    if (opensList) {
      event.preventDefault()
      assist.setCursor({ caret: start, mode: "browsing" })
      return
    }
    if (isListOpen && handleListKey(event)) {
      event.preventDefault()
      return
    }
    const isShortcut = event.metaKey || (event.ctrlKey && !event.altKey)
    if (isShortcut) return
    const edit = editFormulaPair(text, { start, end }, event.key)
    if (!edit) return
    event.preventDefault()
    applyEdit(edit)
  }

  return (
    <FormulaInputPopover
      open={isListOpen || signature !== null}
      onDismiss={assist.dismiss}
      anchorRef={rootRef}
      content={
        <>
          {signature && <FormulaSignatureHint signature={signature} />}
          {isListOpen && (
            <div className={cn(signature && "border-t")}>
              <FormulaSuggestionList
                id={listId}
                suggestions={suggestions}
                activeIndex={activeIndex}
                onHighlight={assist.setHighlightedIndex}
                onSelect={applyEdit}
              />
            </div>
          )}
        </>
      }
    >
      <div
        ref={rootRef}
        data-slot="formula-input"
        className={cn(
          "relative flex w-full min-w-0 rounded-box border border-input bg-transparent font-mono shadow-control transition-[color,box-shadow] dark:bg-input/30",
          "not-focus-within:has-aria-invalid:border-destructive has-[textarea:disabled]:cursor-not-allowed has-[textarea:disabled]:opacity-50",
          "has-[textarea:focus-visible]:border-ring has-[textarea:focus-visible]:ring-[3px] has-[textarea:focus-visible]:ring-ring/50",
          className
        )}
      >
        <div
          ref={overlayRef}
          aria-hidden
          data-slot="formula-input-highlights"
          dir={props.dir}
          lang={props.lang}
          style={style}
          className={cn(
            TEXT_BOX,
            isUnwrapped && "whitespace-pre",
            "pointer-events-none absolute inset-0 overflow-hidden select-none",
            isComposing && "invisible"
          )}
        >
          <div ref={highlightsRef}>
            <FormulaHighlights segments={segments} />
            {"\u200b"}
          </div>
        </div>
        <textarea
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          rows={1}
          {...props}
          ref={textareaRef}
          aria-autocomplete="list"
          aria-haspopup="listbox"
          aria-controls={isListOpen ? listId : undefined}
          aria-activedescendant={
            isListOpen && activeIndex >= 0
              ? `${listId}-${activeIndex}`
              : undefined
          }
          aria-describedby={describedBy}
          aria-invalid={ariaInvalid ?? (errors.length > 0 || undefined)}
          value={text}
          onChange={(event) => {
            setHoveredError(null)
            setText(event.target.value)
            assist.setCursor({
              caret: event.target.selectionStart,
              mode: "typing",
            })
          }}
          onSelect={(event) =>
            assist.moveCaret(event.currentTarget.selectionStart)
          }
          onKeyDown={handleKeyDown}
          onFocus={(event) => {
            setIsFocused(true)
            onFocus?.(event)
          }}
          onBlur={(event) => {
            setIsFocused(false)
            setIsComposing(false)
            assist.setCursor({ caret, mode: "closed" })
            onBlur?.(event)
          }}
          onCompositionStart={(event) => {
            setIsComposing(true)
            onCompositionStart?.(event)
          }}
          onCompositionEnd={(event) => {
            setIsComposing(false)
            onCompositionEnd?.(event)
          }}
          onPointerMove={(event) => {
            setHoveredError(
              findErrorAtPoint(
                overlayRef.current!,
                event.clientX,
                event.clientY
              )
            )
            onPointerMove?.(event)
          }}
          onPointerLeave={(event) => {
            setHoveredError(null)
            onPointerLeave?.(event)
          }}
          onScroll={(event) => {
            const { scrollLeft, scrollTop } = event.currentTarget
            highlightsRef.current!.style.transform = `translate(${-scrollLeft}px, ${-scrollTop}px)`
            setHoveredError(null)
            onScroll?.(event)
          }}
          style={isComposing ? style : { ...style, color: "transparent" }}
          className={cn(
            TEXT_BOX,
            isUnwrapped && "whitespace-pre",
            "relative field-sizing-content max-h-64 min-h-control w-full resize-none caret-foreground outline-none [background:none]! selection:bg-primary/20 placeholder:text-muted-foreground disabled:cursor-not-allowed",
            !isComposing && "text-transparent selection:text-transparent"
          )}
        />
        {hoveredMessage && (
          <div
            role="tooltip"
            data-slot="formula-input-error"
            style={{ left: hoveredError.left, top: hoveredError.top }}
            className="pointer-events-none absolute z-50 mt-1 w-max max-w-64 rounded-md bg-foreground px-3 py-1.5 font-sans text-xs text-background"
          >
            {hoveredMessage}
          </div>
        )}
        {errors.length > 0 && (
          <span id={errorsId} className="sr-only">
            {errors.length === 1 ? "1 error" : `${errors.length} errors`}:{" "}
            {errors.map(({ message }) => message).join(". ")}
          </span>
        )}
        <span role="status" className="sr-only">
          {assist.announcement}
        </span>
      </div>
    </FormulaInputPopover>
  )
}

export { FormulaInput }
