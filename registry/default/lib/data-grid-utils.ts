export type DataGridColumnType =
  "text" | "number" | "select" | "date" | "boolean"

export type DataGridSelectOption = string | { label: string; value: string }

export interface DataGridColumnBase<TRow = Record<string, unknown>> {
  key: string
  type?: DataGridColumnType
  width?: number
  minWidth?: number
  maxWidth?: number
  frozen?: boolean
  editable?: boolean
  options?: DataGridSelectOption[]
  format?: (value: unknown, row: TRow) => string
  parse?: (raw: string) => unknown
  validate?: (value: unknown, row: TRow) => string | null | undefined
}

export interface CellCoord {
  row: number
  col: number
}

export interface CellRange {
  start: CellCoord
  end: CellCoord
}

export interface NormalizedRange {
  top: number
  bottom: number
  left: number
  right: number
}

export type DataGridChangeType =
  "edit" | "paste" | "fill" | "clear" | "undo" | "redo"

export interface DataGridChange<TRow = Record<string, unknown>> {
  type: DataGridChangeType
  range: NormalizedRange
  before: TRow[]
  after: TRow[]
}

export interface HistoryState<T> {
  past: T[]
  present: T
  future: T[]
}

const WEEKDAYS_SHORT = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"]
const WEEKDAYS_LONG = [
  "sunday",
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
]
const MONTHS_SHORT = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
]
const MONTHS_LONG = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
]

const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const ISO_DAY_PREFIX_RE = /^(\d{4}-\d{2}-\d{2})[T ]/
const DIGITS_ONLY_RE = /^\d+$/
const TRAILING_UTC_RE = /\s*(?:UTC|GMT|Z)$/i
const PREFIX_NUMBER_RE = /^(.*?)(\d+)$/

function toCalendarDate(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0")
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function isValidCalendarDate(
  year: number,
  month: number,
  day: number
): boolean {
  if (month < 1 || month > 12 || day < 1) return false
  let maxDay = 31
  if (month === 2) {
    maxDay = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0) ? 29 : 28
  } else if (month === 4 || month === 6 || month === 9 || month === 11) {
    maxDay = 30
  }
  return day <= maxDay
}

export function normalizeRange(range: CellRange): NormalizedRange {
  return {
    top: Math.min(range.start.row, range.end.row),
    bottom: Math.max(range.start.row, range.end.row),
    left: Math.min(range.start.col, range.end.col),
    right: Math.max(range.start.col, range.end.col),
  }
}

export function unionRange(range: CellRange, coord: CellCoord): CellRange {
  const norm = normalizeRange(range)
  return {
    start: {
      row: Math.min(norm.top, coord.row),
      col: Math.min(norm.left, coord.col),
    },
    end: {
      row: Math.max(norm.bottom, coord.row),
      col: Math.max(norm.right, coord.col),
    },
  }
}

export function blockWidth(block: string[][]): number {
  return block.reduce((widest, line) => Math.max(widest, line.length), 0)
}

export function clampCoord(
  coord: CellCoord,
  rowCount: number,
  colCount: number
): CellCoord {
  return {
    row: Math.max(0, Math.min(coord.row, Math.max(0, rowCount - 1))),
    col: Math.max(0, Math.min(coord.col, Math.max(0, colCount - 1))),
  }
}

export function isCellInRange(
  row: number,
  col: number,
  range: CellRange | null
): boolean {
  if (!range) return false
  const norm = normalizeRange(range)
  return (
    row >= norm.top &&
    row <= norm.bottom &&
    col >= norm.left &&
    col <= norm.right
  )
}

export function selectAllRange(
  rowCount: number,
  colCount: number
): CellRange | null {
  if (rowCount <= 0 || colCount <= 0) return null
  return {
    start: { row: 0, col: 0 },
    end: { row: rowCount - 1, col: colCount - 1 },
  }
}

export function selectRowRange(
  row: number,
  colCount: number
): CellRange | null {
  if (row < 0 || colCount <= 0) return null
  return {
    start: { row, col: 0 },
    end: { row, col: colCount - 1 },
  }
}

export function selectColumnRange(
  col: number,
  rowCount: number
): CellRange | null {
  if (col < 0 || rowCount <= 0) return null
  return {
    start: { row: 0, col },
    end: { row: rowCount - 1, col },
  }
}

export function moveCoord(
  coord: CellCoord,
  key: string,
  rowCount: number,
  colCount: number,
  pageSize = 10,
  shiftKey = false
): CellCoord | null {
  if (rowCount <= 0 || colCount <= 0) return null
  const maxRow = rowCount - 1
  const maxCol = colCount - 1

  switch (key) {
    case "ArrowUp":
      return { row: Math.max(0, coord.row - 1), col: coord.col }
    case "ArrowDown":
      return { row: Math.min(maxRow, coord.row + 1), col: coord.col }
    case "ArrowLeft":
      return { row: coord.row, col: Math.max(0, coord.col - 1) }
    case "ArrowRight":
      return { row: coord.row, col: Math.min(maxCol, coord.col + 1) }
    case "Home":
      return { row: coord.row, col: 0 }
    case "End":
      return { row: coord.row, col: maxCol }
    case "PageUp":
      return { row: Math.max(0, coord.row - pageSize), col: coord.col }
    case "PageDown":
      return { row: Math.min(maxRow, coord.row + pageSize), col: coord.col }
    case "Tab": {
      if (shiftKey) {
        if (coord.col > 0) return { row: coord.row, col: coord.col - 1 }
        if (coord.row > 0) return { row: coord.row - 1, col: maxCol }
        return null
      }
      if (coord.col < maxCol) return { row: coord.row, col: coord.col + 1 }
      if (coord.row < maxRow) return { row: coord.row + 1, col: 0 }
      return null
    }
    default:
      return null
  }
}

export function getOptionValue(option: DataGridSelectOption): string {
  return typeof option === "string" ? option : option.value
}

export function getOptionLabel(option: DataGridSelectOption): string {
  return typeof option === "string" ? option : option.label
}

export function formatCellValue<TRow>(
  value: unknown,
  column: DataGridColumnBase<TRow>,
  row: TRow
): string {
  if (column.format) return column.format(value, row)
  if (value === null || value === undefined) return ""
  if (column.type === "select" && column.options) {
    const match = column.options.find(
      (opt) => getOptionValue(opt) === String(value)
    )
    if (match) return getOptionLabel(match)
  }
  if (column.type === "boolean") {
    return value ? "true" : "false"
  }
  return String(value)
}

export function parseCellValue<TRow>(
  raw: string,
  column: DataGridColumnBase<TRow>
): unknown {
  if (column.parse) return column.parse(raw)
  const trimmed = raw.trim()

  switch (column.type) {
    case "number": {
      if (trimmed === "") return null
      const negativeParen = /^\((.+)\)$/.exec(trimmed)
      const unwrapped = negativeParen ? `-${negativeParen[1]}` : trimmed
      const cleaned = unwrapped.replace(/[$,\s]/g, "")
      const parsed = Number(cleaned)
      if (!Number.isFinite(parsed)) return trimmed
      if (/^[+-]?\d+$/.test(cleaned) && !Number.isSafeInteger(parsed)) {
        return trimmed
      }
      return parsed
    }
    case "boolean": {
      const lower = trimmed.toLowerCase()
      if (lower === "true" || lower === "1" || lower === "yes") return true
      if (lower === "false" || lower === "0" || lower === "no" || lower === "")
        return false
      return trimmed
    }
    case "date": {
      if (CALENDAR_DATE_RE.test(trimmed)) return trimmed
      const isoDay = ISO_DAY_PREFIX_RE.exec(trimmed)
      if (isoDay) {
        return Number.isNaN(Date.parse(trimmed)) ? trimmed : isoDay[1]
      }
      if (DIGITS_ONLY_RE.test(trimmed)) return trimmed
      const parsed = new Date(trimmed.replace(TRAILING_UTC_RE, ""))
      if (Number.isNaN(parsed.getTime())) return trimmed
      return toCalendarDate(parsed)
    }
    case "select": {
      if (!column.options) return trimmed
      const lower = trimmed.toLowerCase()
      const found = column.options.find(
        (opt) =>
          getOptionValue(opt).toLowerCase() === lower ||
          getOptionLabel(opt).toLowerCase() === lower
      )
      return found ? getOptionValue(found) : trimmed
    }
    default:
      return raw
  }
}

export function validateGridCell<TRow>(
  value: unknown,
  row: TRow,
  column: DataGridColumnBase<TRow>
): string | null {
  if (
    column.type === "number" &&
    value !== null &&
    value !== undefined &&
    value !== ""
  ) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return "Must be a valid number"
    }
  }
  if (column.type === "date" && typeof value === "string" && value !== "") {
    const isoMatch = CALENDAR_DATE_RE.exec(value)
    if (isoMatch) {
      if (
        !isValidCalendarDate(
          Number(isoMatch[1]),
          Number(isoMatch[2]),
          Number(isoMatch[3])
        )
      ) {
        return "Must be a valid date"
      }
    } else if (DIGITS_ONLY_RE.test(value) || Number.isNaN(Date.parse(value))) {
      return "Must be a valid date"
    }
  }
  if (column.type === "boolean" && value !== null && value !== undefined) {
    if (typeof value !== "boolean") {
      return "Must be a boolean"
    }
  }
  if (
    column.type === "select" &&
    column.options &&
    value !== null &&
    value !== undefined &&
    value !== ""
  ) {
    const allowed = column.options.some(
      (opt) => getOptionValue(opt) === String(value)
    )
    if (!allowed) {
      return "Must be one of the allowed options"
    }
  }
  if (column.validate) {
    return column.validate(value, row) ?? null
  }
  return null
}

export function parseGridClipboard(text: string): string[][] {
  if (text === "") return []
  const normalized = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n")
  const stripped = normalized.endsWith("\n")
    ? normalized.slice(0, -1)
    : normalized
  if (stripped === "") return []

  const rows: string[][] = []
  let row: string[] = []
  let cell = ""
  let inQuotes = false

  for (let i = 0; i < stripped.length; i++) {
    const ch = stripped[i]!
    if (inQuotes) {
      if (ch === '"' && stripped[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        inQuotes = false
      } else {
        cell += ch
      }
    } else if (ch === '"' && cell === "") {
      inQuotes = true
    } else if (ch === "\t") {
      row.push(cell)
      cell = ""
    } else if (ch === "\n") {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ""
    } else {
      cell += ch
    }
  }

  row.push(cell)
  rows.push(row)
  return rows
}

function escapeTsvCell(text: string): string {
  if (text.includes("\t") || text.includes("\n") || text.includes('"')) {
    return `"${text.replace(/"/g, '""')}"`
  }
  return text
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

export function serializeRangeToTsv<TRow extends Record<string, unknown>>(
  rows: TRow[],
  columns: DataGridColumnBase<TRow>[],
  range: CellRange
): string {
  const norm = normalizeRange(range)
  const lines: string[] = []
  for (let r = norm.top; r <= norm.bottom && r < rows.length; r++) {
    const row = rows[r]!
    const cells: string[] = []
    for (let c = norm.left; c <= norm.right && c < columns.length; c++) {
      const col = columns[c]!
      const raw = row[col.key]
      const text = raw === null || raw === undefined ? "" : String(raw)
      cells.push(escapeTsvCell(text))
    }
    lines.push(cells.join("\t"))
  }
  return lines.join("\n")
}

export function serializeRangeToHtml<TRow extends Record<string, unknown>>(
  rows: TRow[],
  columns: DataGridColumnBase<TRow>[],
  range: CellRange
): string {
  const norm = normalizeRange(range)
  const trs: string[] = []
  for (let r = norm.top; r <= norm.bottom && r < rows.length; r++) {
    const row = rows[r]!
    const tds: string[] = []
    for (let c = norm.left; c <= norm.right && c < columns.length; c++) {
      const col = columns[c]!
      const raw = row[col.key]
      const text = raw === null || raw === undefined ? "" : String(raw)
      tds.push(`<td>${escapeHtml(text)}</td>`)
    }
    trs.push(`<tr>${tds.join("")}</tr>`)
  }
  return `<table><tbody>${trs.join("")}</tbody></table>`
}

function applyCasing(template: string, value: string): string {
  if (template === template.toUpperCase()) return value.toUpperCase()
  if (template === template.toLowerCase()) return value.toLowerCase()
  if (template[0] === template[0]?.toUpperCase()) {
    return value[0]!.toUpperCase() + value.slice(1)
  }
  return value
}

function matchCycleList(
  values: string[],
  list: string[]
): ((stepIndex: number) => string) | null {
  const indices = values.map((v) => list.indexOf(v.trim().toLowerCase()))
  if (indices.some((idx) => idx === -1)) return null

  const step =
    indices.length >= 2
      ? (indices[1]! - indices[0]! + list.length) % list.length || 1
      : 1

  for (let i = 2; i < indices.length; i++) {
    const diff = (indices[i]! - indices[i - 1]! + list.length) % list.length
    if (diff !== step) return null
  }

  const template = values[values.length - 1]!.trim()
  const baseIdx = indices[0]!
  return (stepIndex: number) => {
    const rawIdx = baseIdx + step * stepIndex
    const nextIdx = ((rawIdx % list.length) + list.length) % list.length
    return applyCasing(template, list[nextIdx]!)
  }
}

const DAY_MS = 24 * 60 * 60 * 1000

function parseIsoDateUtcMs(value: string): number | null {
  const match = CALENDAR_DATE_RE.exec(value.trim())
  if (!match) return null
  const y = Number(match[1])
  const m = Number(match[2])
  const d = Number(match[3])
  if (!isValidCalendarDate(y, m, d)) return null
  const date = new Date(0)
  date.setUTCFullYear(y, m - 1, d)
  return date.getTime()
}

export function detectSeries(
  values: unknown[]
): (stepIndex: number) => unknown {
  if (values.length === 0) return () => ""
  if (values.length === 1) {
    const single = values[0]
    return () => single
  }

  if (values.every((v) => typeof v === "number" && Number.isFinite(v))) {
    const nums = values as number[]
    const step = nums[1]! - nums[0]!
    const isArithmetic = nums.every(
      (n, i) => i === 0 || Math.abs(n - nums[i - 1]! - step) < 1e-9
    )
    if (isArithmetic) {
      return (stepIndex: number) => nums[0]! + step * stepIndex
    }
  }

  if (values.every((v) => typeof v === "string")) {
    const strs = values as string[]
    for (const list of [
      WEEKDAYS_SHORT,
      WEEKDAYS_LONG,
      MONTHS_SHORT,
      MONTHS_LONG,
    ]) {
      const matcher = matchCycleList(strs, list)
      if (matcher) return matcher
    }

    const utcDates = strs.map(parseIsoDateUtcMs)
    if (utcDates.every((ms) => ms !== null)) {
      const msList = utcDates as number[]
      const stepDays = Math.round((msList[1]! - msList[0]!) / DAY_MS)
      const isDateSeries = msList.every(
        (ms, i) =>
          i === 0 || Math.round((ms - msList[i - 1]!) / DAY_MS) === stepDays
      )
      if (isDateSeries) {
        return (stepIndex: number) => {
          const next = new Date(msList[0]! + stepDays * stepIndex * DAY_MS)
          return next.toISOString().slice(0, 10)
        }
      }
    }

    const prefixMatches = strs.map((s) => PREFIX_NUMBER_RE.exec(s))
    if (prefixMatches.every((m) => m !== null)) {
      const firstPrefix = prefixMatches[0]![1]!
      const samePrefix = prefixMatches.every((m) => m![1] === firstPrefix)
      if (samePrefix) {
        const nums = prefixMatches.map((m) => BigInt(m![2]!))
        const padWidth = prefixMatches[0]![2]!.length
        const step = nums[1]! - nums[0]!
        const isArithmetic = nums.every(
          (n, i) => i === 0 || n - nums[i - 1]! === step
        )
        if (isArithmetic) {
          return (stepIndex: number) => {
            const nextNum = nums[0]! + step * BigInt(stepIndex)
            const clamped = nextNum < BigInt(0) ? BigInt(0) : nextNum
            return `${firstPrefix}${clamped.toString().padStart(padWidth, "0")}`
          }
        }
      }
    }
  }

  return (stepIndex: number) => {
    const idx = ((stepIndex % values.length) + values.length) % values.length
    return values[idx]
  }
}

export function applyPasteBlock<TRow extends Record<string, unknown>>(
  rows: TRow[],
  columns: DataGridColumnBase<TRow>[],
  start: CellCoord,
  block: string[][],
  createEmptyRow: (index: number) => TRow
): {
  nextRows: TRow[]
  appliedRange: NormalizedRange
} {
  if (block.length === 0 || columns.length === 0) {
    return {
      nextRows: rows,
      appliedRange: normalizeRange({ start, end: start }),
    }
  }

  const maxWidth = blockWidth(block)
  const neededRows = start.row + block.length
  const nextRows = rows.map((r) => ({ ...r }))

  while (nextRows.length < neededRows) {
    nextRows.push(createEmptyRow(nextRows.length))
  }

  for (let rOffset = 0; rOffset < block.length; rOffset++) {
    const targetRowIdx = start.row + rOffset
    const rowData = { ...nextRows[targetRowIdx]! }
    const line = block[rOffset]!
    for (let cOffset = 0; cOffset < line.length; cOffset++) {
      const targetColIdx = start.col + cOffset
      if (targetColIdx >= columns.length) break
      const col = columns[targetColIdx]!
      if (col.editable === false) continue
      ;(rowData as Record<string, unknown>)[col.key] = parseCellValue(
        line[cOffset]!,
        col
      )
    }
    nextRows[targetRowIdx] = rowData
  }

  return {
    nextRows,
    appliedRange: {
      top: start.row,
      bottom: neededRows - 1,
      left: start.col,
      right: Math.min(columns.length - 1, start.col + maxWidth - 1),
    },
  }
}

export function applyFillRange<TRow extends Record<string, unknown>>(
  rows: TRow[],
  columns: DataGridColumnBase<TRow>[],
  sourceRange: CellRange,
  targetRange: CellRange
): TRow[] {
  const src = normalizeRange(sourceRange)
  const tgt = normalizeRange(targetRange)
  const nextRows = rows.map((r) => ({ ...r }))

  const hasVertical = tgt.bottom > src.bottom || tgt.top < src.top
  if (hasVertical) {
    for (let c = src.left; c <= src.right && c < columns.length; c++) {
      const col = columns[c]!
      if (col.editable === false) continue
      const sourceValues: unknown[] = []
      for (let r = src.top; r <= src.bottom; r++) {
        sourceValues.push(rows[r]?.[col.key])
      }
      const generator = detectSeries(sourceValues)
      for (
        let r = src.bottom + 1;
        r <= tgt.bottom && r < nextRows.length;
        r++
      ) {
        ;(nextRows[r] as Record<string, unknown>)[col.key] = generator(
          r - src.top
        )
      }
      for (let r = src.top - 1; r >= tgt.top && r >= 0; r--) {
        ;(nextRows[r] as Record<string, unknown>)[col.key] = generator(
          r - src.top
        )
      }
    }
  }

  const hasHorizontal = tgt.right > src.right || tgt.left < src.left
  if (hasHorizontal) {
    const rowStart = hasVertical ? Math.max(0, tgt.top) : src.top
    const rowEnd = hasVertical
      ? Math.min(nextRows.length - 1, tgt.bottom)
      : src.bottom
    for (let r = rowStart; r <= rowEnd && r < nextRows.length; r++) {
      const sourceValues: unknown[] = []
      for (let c = src.left; c <= src.right && c < columns.length; c++) {
        sourceValues.push(nextRows[r]?.[columns[c]!.key])
      }
      const generator = detectSeries(sourceValues)
      for (let c = src.right + 1; c <= tgt.right && c < columns.length; c++) {
        const col = columns[c]!
        if (col.editable === false) continue
        ;(nextRows[r] as Record<string, unknown>)[col.key] = generator(
          c - src.left
        )
      }
      for (let c = src.left - 1; c >= tgt.left && c >= 0; c--) {
        const col = columns[c]!
        if (col.editable === false) continue
        ;(nextRows[r] as Record<string, unknown>)[col.key] = generator(
          c - src.left
        )
      }
    }
  }

  return nextRows
}

export function createHistoryState<T>(initial: T): HistoryState<T> {
  return { past: [], present: initial, future: [] }
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  maxEntries = 100
): HistoryState<T> {
  const past = [...state.past, state.present]
  if (past.length > maxEntries) {
    past.splice(0, past.length - maxEntries)
  }
  return { past, present: next, future: [] }
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> | null {
  if (state.past.length === 0) return null
  const previous = state.past[state.past.length - 1]!
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
  }
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> | null {
  if (state.future.length === 0) return null
  const next = state.future[0]!
  return {
    past: [...state.past, state.present],
    present: next,
    future: state.future.slice(1),
  }
}

export function reorderArray<T>(
  items: T[],
  fromIndex: number,
  toIndex: number
): T[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= items.length ||
    toIndex >= items.length
  ) {
    return items
  }
  const next = [...items]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved!)
  return next
}
