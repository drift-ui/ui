import {
  BOOLEAN_NAME,
  isInsideText,
  tokenizeFormula,
  type FormulaError,
  type FormulaToken,
  type FormulaTokenKind,
} from "@/registry/default/lib/formula-input-utils"

type NodeRange = { start: number; end: number }

export type FormulaEdit = NodeRange & { insert: string; caret: number }

export type FormulaSegmentKind =
  | "field"
  | "function"
  | "string"
  | "number"
  | "boolean"
  | "operator"
  | "bracket"
  | "plain"

export type FormulaSegment = NodeRange & {
  kind: FormulaSegmentKind
  text: string
  errorIndex: number | null
  isMatchedBracket: boolean
}

const PAIRS: Record<string, string> = {
  "(": ")",
  "{": "}",
  '"': '"',
  "'": "'",
}

function pairBrackets(tokens: FormulaToken[]) {
  const pairs: [FormulaToken, FormulaToken][] = []
  const opened: FormulaToken[] = []
  let strayCount = 0
  for (const token of tokens) {
    if (token.kind === "open") opened.push(token)
    if (token.kind !== "close") continue
    const open = opened.pop()
    if (open) pairs.push([open, token])
    else strayCount++
  }
  return { pairs, isBalanced: opened.length === 0 && strayCount === 0 }
}

export function findMatchingBrackets(
  text: string,
  caret: number
): [number, number] | null {
  const { pairs } = pairBrackets(tokenizeFormula(text))
  const touches = (position: number) =>
    pairs.find(([open, close]) => [open.start, close.start].includes(position))
  const pair = touches(caret - 1) ?? touches(caret)
  return pair ? [pair[0].start, pair[1].start] : null
}

export function editFormulaPair(
  text: string,
  selection: NodeRange,
  key: string
): FormulaEdit | null {
  const { start, end } = selection
  const next = text.charAt(end)
  const isCollapsed = start === end
  const tokens = tokenizeFormula(text)
  const enclosing = tokens.find((token) => isInsideText(token, start))

  if (key === "Backspace") {
    const previous = text.charAt(start - 1)
    const isEmptyPair = isCollapsed && next !== "" && PAIRS[previous] === next
    const isPairStart =
      tokens.some((token) => token.start === start - 1) &&
      (previous !== "(" || pairBrackets(tokens).isBalanced)
    if (!isEmptyPair || !isPairStart) return null
    return { start: start - 1, end: end + 1, insert: "", caret: start - 1 }
  }

  const isClosing = Object.values(PAIRS).includes(key)
  if (isClosing && isCollapsed && next === key) {
    const closesText =
      enclosing !== undefined &&
      !enclosing.isUnterminated &&
      enclosing.end === end + 1
    const closesGroup =
      key === ")" && !enclosing && pairBrackets(tokens).isBalanced
    if (closesText || closesGroup) {
      return { start, end, insert: "", caret: end + 1 }
    }
  }

  const close = PAIRS[key]
  if (!close || enclosing) return null
  if (!isCollapsed) {
    if (key !== "(") return null
    return {
      start,
      end,
      insert: `(${text.slice(start, end)})`,
      caret: end + 2,
    }
  }
  if (next !== "" && !/[\s),]/.test(next)) return null
  return { start, end, insert: `${key}${close}`, caret: start + 1 }
}

const SEGMENT_KINDS: Record<FormulaTokenKind, FormulaSegmentKind> = {
  number: "number",
  string: "string",
  name: "field",
  field: "field",
  operator: "operator",
  open: "bracket",
  close: "bracket",
  comma: "operator",
  invalid: "plain",
}

function segmentKind(token: FormulaToken, next: FormulaToken | undefined) {
  if (token.kind !== "name") return SEGMENT_KINDS[token.kind]
  if (next?.kind === "open") return "function"
  return BOOLEAN_NAME.test(token.text) ? "boolean" : "field"
}

export function segmentFormula(
  text: string,
  errors: FormulaError[],
  brackets: [number, number] | null
): FormulaSegment[] {
  const tokens = tokenizeFormula(text)
  const cuts = new Set([0, text.length])
  for (const { start, end } of [...tokens, ...errors]) {
    cuts.add(start)
    cuts.add(end)
  }
  const boundaries = [...cuts].sort((first, second) => first - second)
  const errorAt = new Map<number, number>()
  const positions = new Map(boundaries.map((cut, order) => [cut, order]))
  const narrowestFirst = errors
    .map(({ start, end }, order) => ({ start, end, order }))
    .sort((a, b) => a.end - a.start - (b.end - b.start))
  for (const { start, end, order } of narrowestFirst) {
    const last = positions.get(end)!
    for (let cut = positions.get(start)!; cut < last; cut++) {
      if (!errorAt.has(cut)) errorAt.set(cut, order)
    }
  }

  const segments: FormulaSegment[] = []
  let tokenIndex = 0
  for (let cut = 0; cut < boundaries.length - 1; cut++) {
    const start = boundaries[cut]!
    const end = boundaries[cut + 1]!
    while (tokens[tokenIndex] && tokens[tokenIndex]!.end <= start) tokenIndex++
    const token = tokens[tokenIndex]
    const isInToken = token !== undefined && token.start <= start
    segments.push({
      start,
      end,
      text: text.slice(start, end),
      kind: isInToken ? segmentKind(token, tokens[tokenIndex + 1]) : "plain",
      errorIndex: errorAt.get(cut) ?? null,
      isMatchedBracket: brackets?.includes(start) ?? false,
    })
  }
  return segments
}
