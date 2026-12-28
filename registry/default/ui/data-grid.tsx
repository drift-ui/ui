"use client"

import * as React from "react"
import { Check } from "lucide-react"

import {
  applyFillRange,
  applyPasteBlock,
  blockWidth,
  clampCoord,
  createHistoryState,
  formatCellValue,
  getOptionLabel,
  getOptionValue,
  isCellInRange,
  moveCoord,
  normalizeRange,
  parseCellValue,
  parseGridClipboard,
  pushHistory,
  redoHistory,
  reorderArray,
  selectAllRange,
  selectColumnRange,
  selectRowRange,
  serializeRangeToHtml,
  serializeRangeToTsv,
  undoHistory,
  unionRange,
  validateGridCell,
  type CellCoord,
  type CellRange,
  type DataGridChange,
  type DataGridColumnBase,
  type HistoryState,
} from "@/registry/default/lib/data-grid-utils"
import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { cn } from "@/registry/default/lib/utils"
import {
  rowOffsets,
  scrollTopToReveal,
  visibleRange,
} from "@/registry/default/lib/virtual-list-utils"

export type {
  CellCoord,
  CellRange,
  DataGridChange,
  DataGridChangeType,
  DataGridColumnType,
  DataGridSelectOption,
  NormalizedRange,
} from "@/registry/default/lib/data-grid-utils"

export interface DataGridColumn<
  TRow = Record<string, unknown>,
> extends DataGridColumnBase<TRow> {
  header: React.ReactNode
}

export interface DataGridProps<
  TRow extends Record<string, unknown> = Record<string, unknown>,
> extends Omit<React.ComponentProps<"div">, "onChange"> {
  columns: DataGridColumn<TRow>[]
  rows?: TRow[]
  defaultRows?: TRow[]
  onRowsChange?: (rows: TRow[], change: DataGridChange<TRow>) => void
  getRowId?: (row: TRow, index: number) => string | number
  createRow?: (index: number) => TRow
  rowHeight?: number
  headerHeight?: number
  rowHeaderWidth?: number
  height?: number | string
  overscan?: number
  columnOverscan?: number
  onColumnResize?: (key: string, width: number) => void
  onColumnReorder?: (columns: DataGridColumn<TRow>[]) => void
}

const DEFAULT_COLUMN_WIDTH = 140
const MIN_COLUMN_WIDTH = 60
const MAX_COLUMN_WIDTH = 600

const FROZEN_EDGE_CLASS =
  "shadow-[4px_0_6px_-2px_color-mix(in_oklab,var(--foreground)_12%,transparent)]"

function draftForTypedKey<TRow>(
  col: DataGridColumn<TRow>,
  currentText: string,
  typedKey: string | undefined
): string {
  if (typedKey === undefined || col.type === "date") return currentText
  if (col.type !== "select" || !col.options) return typedKey
  const match = col.options.find((opt) =>
    getOptionLabel(opt).toLowerCase().startsWith(typedKey.toLowerCase())
  )
  return match ? getOptionValue(match) : currentText
}

function defaultRowKey<TRow>(_row: TRow, index: number): string | number {
  return index
}

function buildBlankRow<TRow extends Record<string, unknown>>(
  columns: DataGridColumn<TRow>[],
  index: number
): TRow {
  const row: Record<string, unknown> = { id: `row-${index + 1}` }
  for (const col of columns) {
    row[col.key] = col.type === "boolean" ? false : ""
  }
  return row as TRow
}

function DataGrid<
  TRow extends Record<string, unknown> = Record<string, unknown>,
>({
  columns: columnsProp,
  rows: rowsProp,
  defaultRows = [],
  onRowsChange,
  getRowId = defaultRowKey,
  createRow,
  rowHeight = 36,
  headerHeight = 38,
  rowHeaderWidth = 48,
  height = 420,
  overscan = 4,
  columnOverscan = 3,
  onColumnResize,
  onColumnReorder,
  className,
  style,
  onKeyDown,
  onScroll,
  onCopy,
  onPaste,
  ref,
  ...props
}: DataGridProps<TRow>) {
  const { value: rowsState, setValue: setRowsState } = useControllableState<
    TRow[]
  >({
    value: rowsProp,
    defaultValue: defaultRows,
  })

  const [columnOrder, setColumnOrder] = React.useState<string[] | null>(null)
  const [columnWidths, setColumnWidths] = React.useState<
    Record<string, number>
  >({})

  const columns = React.useMemo(() => {
    if (!columnOrder) return columnsProp
    const byKey = new Map(columnsProp.map((c) => [c.key, c]))
    const ordered: DataGridColumn<TRow>[] = []
    for (const key of columnOrder) {
      const col = byKey.get(key)
      if (col) {
        ordered.push(col)
        byKey.delete(key)
      }
    }
    for (const col of byKey.values()) {
      ordered.push(col)
    }
    return ordered
  }, [columnsProp, columnOrder])

  const getColWidth = React.useCallback(
    (col: DataGridColumn<TRow>) =>
      columnWidths[col.key] ?? col.width ?? DEFAULT_COLUMN_WIDTH,
    [columnWidths]
  )

  // Separate frozen and scrollable column indices while preserving logical col index
  const {
    frozenEntries,
    scrollableEntries,
    frozenWidth,
    scrollableOffsets,
    totalColWidth,
  } = React.useMemo(() => {
    const frozen: {
      col: DataGridColumn<TRow>
      colIndex: number
      left: number
      width: number
    }[] = []
    const scrollable: {
      col: DataGridColumn<TRow>
      colIndex: number
      width: number
    }[] = []
    let fLeft = 0
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i]!
      const width = getColWidth(col)
      if (col.frozen) {
        frozen.push({ col, colIndex: i, left: fLeft, width })
        fLeft += width
      } else {
        scrollable.push({ col, colIndex: i, width })
      }
    }
    const sOffsets = rowOffsets(
      scrollable.length,
      (idx) => scrollable[idx]!.width
    )
    const sWidth = sOffsets[scrollable.length] ?? 0
    return {
      frozenEntries: frozen,
      scrollableEntries: scrollable,
      frozenWidth: fLeft,
      scrollableOffsets: sOffsets,
      totalColWidth: fLeft + sWidth,
    }
  }, [columns, getColWidth])

  const rowOffsetsArr = React.useMemo(
    () => rowOffsets(rowsState.length, () => rowHeight),
    [rowsState.length, rowHeight]
  )
  const totalRowHeight = rowOffsetsArr[rowsState.length] ?? 0
  const totalCanvasWidth = rowHeaderWidth + totalColWidth
  const totalCanvasHeight = headerHeight + totalRowHeight

  const containerRef = React.useRef<HTMLDivElement>(null)
  React.useImperativeHandle(ref, () => containerRef.current!, [])
  const [scrollState, setScrollState] = React.useState({
    top: 0,
    left: 0,
    height: typeof height === "number" ? height : 420,
    width: 800,
  })

  React.useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return
    const updateSize = () => {
      setScrollState((prev) => ({
        ...prev,
        height: el.clientHeight || (typeof height === "number" ? height : 420),
        width: el.clientWidth || 800,
      }))
    }
    updateSize()
    if (typeof ResizeObserver === "undefined") return
    const observer = new ResizeObserver(updateSize)
    observer.observe(el)
    return () => observer.disconnect()
  }, [height])

  const rowRange = React.useMemo(() => {
    if (rowsState.length === 0) return { first: 0, last: -1 }
    const vis = visibleRange(
      rowOffsetsArr,
      scrollState.top,
      Math.max(rowHeight, scrollState.height - headerHeight)
    )
    return {
      first: Math.max(0, vis.first - overscan),
      last: Math.min(rowsState.length - 1, vis.last + overscan),
    }
  }, [
    rowsState.length,
    rowOffsetsArr,
    scrollState.top,
    scrollState.height,
    rowHeight,
    headerHeight,
    overscan,
  ])

  const scrollColRange = React.useMemo(() => {
    if (scrollableEntries.length === 0) return { first: 0, last: -1 }
    const viewportColsWidth = Math.max(
      DEFAULT_COLUMN_WIDTH,
      scrollState.width - rowHeaderWidth - frozenWidth
    )
    const vis = visibleRange(
      scrollableOffsets,
      scrollState.left,
      viewportColsWidth
    )
    return {
      first: Math.max(0, vis.first - columnOverscan),
      last: Math.min(scrollableEntries.length - 1, vis.last + columnOverscan),
    }
  }, [
    scrollableEntries.length,
    scrollableOffsets,
    scrollState.left,
    scrollState.width,
    rowHeaderWidth,
    frozenWidth,
    columnOverscan,
  ])

  // Selection, editing, fill handle, and history state
  const [rawActiveCell, setActiveCell] = React.useState<CellCoord | null>(null)
  const [rawSelection, setSelection] = React.useState<CellRange | null>(null)
  const activeCell = React.useMemo<CellCoord | null>(() => {
    if (rowsState.length === 0 || columns.length === 0) return null
    if (!rawActiveCell) return { row: 0, col: 0 }
    return clampCoord(rawActiveCell, rowsState.length, columns.length)
  }, [rawActiveCell, rowsState.length, columns.length])
  const selection = React.useMemo<CellRange | null>(() => {
    if (rowsState.length === 0 || columns.length === 0) return null
    if (!rawSelection) {
      return { start: { row: 0, col: 0 }, end: { row: 0, col: 0 } }
    }
    return {
      start: clampCoord(rawSelection.start, rowsState.length, columns.length),
      end: clampCoord(rawSelection.end, rowsState.length, columns.length),
    }
  }, [rawSelection, rowsState.length, columns.length])
  const [editingCell, setEditingCell] = React.useState<CellCoord | null>(null)
  const [editDraft, setEditDraft] = React.useState<string>("")
  const [fillTarget, setFillTarget] = React.useState<CellRange | null>(null)
  const [dragSelecting, setDragSelecting] = React.useState(false)
  const [dragFilling, setDragFilling] = React.useState(false)
  const [draggedColKey, setDraggedColKey] = React.useState<string | null>(null)

  const historyRef = React.useRef<HistoryState<TRow[]>>(
    createHistoryState(rowsState)
  )
  const lastCommittedRowsRef = React.useRef<TRow[]>(rowsState)

  // Reset undo/redo history when controlled rows change externally
  React.useEffect(() => {
    if (rowsState !== lastCommittedRowsRef.current) {
      historyRef.current = createHistoryState(rowsState)
      lastCommittedRowsRef.current = rowsState
    }
  }, [rowsState])

  const commitRows = React.useCallback(
    (nextRows: TRow[], change: DataGridChange<TRow>, recordHistory = true) => {
      if (recordHistory) {
        historyRef.current = pushHistory(historyRef.current, nextRows)
      }
      lastCommittedRowsRef.current = nextRows
      setRowsState(nextRows)
      onRowsChange?.(nextRows, change)
    },
    [setRowsState, onRowsChange]
  )

  const revealCell = React.useCallback(
    (coord: CellCoord) => {
      const container = containerRef.current
      if (!container) return
      const nextTop = scrollTopToReveal(
        rowOffsetsArr,
        coord.row,
        container.scrollTop,
        Math.max(rowHeight, container.clientHeight - headerHeight)
      )
      container.scrollTop = nextTop

      const sIdx = scrollableEntries.findIndex(
        (entry) => entry.colIndex === coord.col
      )
      if (sIdx !== -1) {
        const nextLeft = scrollTopToReveal(
          scrollableOffsets,
          sIdx,
          container.scrollLeft,
          Math.max(
            DEFAULT_COLUMN_WIDTH,
            container.clientWidth - rowHeaderWidth - frozenWidth
          )
        )
        container.scrollLeft = nextLeft
      }
    },
    [
      rowOffsetsArr,
      rowHeight,
      headerHeight,
      scrollableEntries,
      scrollableOffsets,
      rowHeaderWidth,
      frozenWidth,
    ]
  )

  const pendingFocusCoordRef = React.useRef<CellCoord | null>(null)

  React.useLayoutEffect(() => {
    const coord = pendingFocusCoordRef.current
    if (!coord) return
    if (coord.row !== activeCell?.row || coord.col !== activeCell.col) {
      pendingFocusCoordRef.current = null
      return
    }
    const el = containerRef.current?.querySelector<HTMLElement>(
      `[data-row="${coord.row}"][data-col="${coord.col}"]`
    )
    if (!el) return
    pendingFocusCoordRef.current = null
    el.focus({ preventScroll: true })
  })

  const focusCellElement = React.useCallback(
    (coord: CellCoord, defer = false) => {
      pendingFocusCoordRef.current = coord
      if (defer) return
      const el = containerRef.current?.querySelector<HTMLElement>(
        `[data-row="${coord.row}"][data-col="${coord.col}"]`
      )
      if (el && document.activeElement !== el) {
        el.focus({ preventScroll: true })
      }
    },
    []
  )

  const selectSingleCell = React.useCallback(
    (coord: CellCoord, extend = false) => {
      const clamped = clampCoord(coord, rowsState.length, columns.length)
      setActiveCell(clamped)
      setSelection((prev) =>
        extend && prev
          ? { start: prev.start, end: clamped }
          : { start: clamped, end: clamped }
      )
      revealCell(clamped)
    },
    [rowsState.length, columns.length, revealCell]
  )

  const startEditing = React.useCallback(
    (coord: CellCoord, initialText?: string) => {
      const col = columns[coord.col]
      const row = rowsState[coord.row]
      if (!col || !row || col.editable === false) return

      if (col.type === "boolean") {
        const current = Boolean(row[col.key])
        const nextRows = rowsState.map((r, idx) =>
          idx === coord.row ? { ...r, [col.key]: !current } : r
        )
        commitRows(nextRows, {
          type: "edit",
          range: normalizeRange({ start: coord, end: coord }),
          before: [row],
          after: [nextRows[coord.row]!],
        })
        return
      }

      const currentRaw = row[col.key]
      const currentText =
        currentRaw === null || currentRaw === undefined
          ? ""
          : String(currentRaw)
      revealCell(coord)
      setEditingCell(coord)
      setEditDraft(draftForTypedKey(col, currentText, initialText))
    },
    [columns, rowsState, commitRows, revealCell]
  )

  const commitEdit = React.useCallback(
    (moveAfter?: "down" | "right" | "left") => {
      if (!editingCell) return
      const col = columns[editingCell.col]
      const row = rowsState[editingCell.row]
      if (col && row) {
        const parsed = parseCellValue(editDraft, col)
        if (parsed !== row[col.key]) {
          const nextRows = rowsState.map((r, idx) =>
            idx === editingCell.row ? { ...r, [col.key]: parsed } : r
          )
          commitRows(nextRows, {
            type: "edit",
            range: normalizeRange({ start: editingCell, end: editingCell }),
            before: [row],
            after: [nextRows[editingCell.row]!],
          })
        }
      }

      const finishedCoord = editingCell
      setEditingCell(null)
      if (moveAfter) {
        const key =
          moveAfter === "down"
            ? "ArrowDown"
            : moveAfter === "right"
              ? "Tab"
              : "Tab"
        const next = moveCoord(
          finishedCoord,
          key,
          rowsState.length,
          columns.length,
          10,
          moveAfter === "left"
        )
        const target = next ?? finishedCoord
        selectSingleCell(target)
        focusCellElement(target, true)
      }
    },
    [
      editingCell,
      columns,
      rowsState,
      editDraft,
      commitRows,
      selectSingleCell,
      focusCellElement,
    ]
  )

  const cancelEdit = React.useCallback(() => {
    const coord = editingCell
    setEditingCell(null)
    if (coord) focusCellElement(coord, true)
  }, [editingCell, focusCellElement])

  const applyClipboardText = React.useCallback(
    (text: string) => {
      if (!selection || columns.length === 0) return
      const { top, left } = normalizeRange(selection)
      const origin = { row: top, col: left }
      const block = parseGridClipboard(text)
      if (block.length === 0) return
      const maxWidth = blockWidth(block)
      let hasWritableTarget = false
      for (
        let cOffset = 0;
        cOffset < maxWidth && origin.col + cOffset < columns.length;
        cOffset++
      ) {
        if (columns[origin.col + cOffset]!.editable !== false) {
          hasWritableTarget = true
          break
        }
      }
      if (!hasWritableTarget) return

      const before = rowsState
      const { nextRows, appliedRange } = applyPasteBlock(
        rowsState,
        columns,
        origin,
        block,
        (idx) => createRow?.(idx) ?? buildBlankRow(columns, idx)
      )
      commitRows(nextRows, {
        type: "paste",
        range: appliedRange,
        before: before.slice(appliedRange.top, appliedRange.bottom + 1),
        after: nextRows.slice(appliedRange.top, appliedRange.bottom + 1),
      })
      setSelection({
        start: { row: appliedRange.top, col: appliedRange.left },
        end: { row: appliedRange.bottom, col: appliedRange.right },
      })
    },
    [selection, columns, rowsState, createRow, commitRows]
  )

  const clearSelection = React.useCallback(() => {
    if (!selection) return
    const norm = normalizeRange(selection)
    let hasWritable = false
    for (let c = norm.left; c <= norm.right && c < columns.length; c++) {
      if (columns[c]!.editable !== false) {
        hasWritable = true
        break
      }
    }
    if (!hasWritable) return
    const before = rowsState.slice(norm.top, norm.bottom + 1)
    const nextRows = rowsState.map((r, rIdx) => {
      if (rIdx < norm.top || rIdx > norm.bottom) return r
      const copy = { ...r }
      for (let c = norm.left; c <= norm.right && c < columns.length; c++) {
        const col = columns[c]!
        if (col.editable === false) continue
        ;(copy as Record<string, unknown>)[col.key] =
          col.type === "boolean" ? false : col.type === "number" ? null : ""
      }
      return copy
    })
    commitRows(nextRows, {
      type: "clear",
      range: norm,
      before,
      after: nextRows.slice(norm.top, norm.bottom + 1),
    })
  }, [selection, rowsState, columns, commitRows])

  const handleUndo = React.useCallback(() => {
    const prev = undoHistory(historyRef.current)
    if (!prev) return
    const before = historyRef.current.present
    historyRef.current = prev
    lastCommittedRowsRef.current = prev.present
    setRowsState(prev.present)
    onRowsChange?.(prev.present, {
      type: "undo",
      range: {
        top: 0,
        bottom: Math.max(0, prev.present.length - 1),
        left: 0,
        right: Math.max(0, columns.length - 1),
      },
      before,
      after: prev.present,
    })
  }, [setRowsState, onRowsChange, columns.length])

  const handleRedo = React.useCallback(() => {
    const next = redoHistory(historyRef.current)
    if (!next) return
    const before = historyRef.current.present
    historyRef.current = next
    lastCommittedRowsRef.current = next.present
    setRowsState(next.present)
    onRowsChange?.(next.present, {
      type: "redo",
      range: {
        top: 0,
        bottom: Math.max(0, next.present.length - 1),
        left: 0,
        right: Math.max(0, columns.length - 1),
      },
      before,
      after: next.present,
    })
  }, [setRowsState, onRowsChange, columns.length])

  // Pointer up finalizes drag selection or fill-handle drag
  React.useEffect(() => {
    if (!dragSelecting && !dragFilling) return
    const onPointerUp = () => {
      if (dragFilling && selection && fillTarget) {
        const normTarget = normalizeRange(fillTarget)
        const source = normalizeRange(selection)
        const extendsSource =
          normTarget.top < source.top ||
          normTarget.bottom > source.bottom ||
          normTarget.left < source.left ||
          normTarget.right > source.right
        let hasWritable = false
        for (
          let c = normTarget.left;
          c <= normTarget.right && c < columns.length;
          c++
        ) {
          if (columns[c]!.editable !== false) {
            hasWritable = true
            break
          }
        }
        if (extendsSource && hasWritable) {
          const before = rowsState.slice(normTarget.top, normTarget.bottom + 1)
          const nextRows = applyFillRange(
            rowsState,
            columns,
            selection,
            fillTarget
          )
          commitRows(nextRows, {
            type: "fill",
            range: normTarget,
            before,
            after: nextRows.slice(normTarget.top, normTarget.bottom + 1),
          })
          setSelection(fillTarget)
        }
      }
      setDragSelecting(false)
      setDragFilling(false)
      setFillTarget(null)
    }
    window.addEventListener("pointerup", onPointerUp)
    return () => window.removeEventListener("pointerup", onPointerUp)
  }, [
    dragSelecting,
    dragFilling,
    selection,
    fillTarget,
    rowsState,
    columns,
    commitRows,
  ])

  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e)
    if (e.defaultPrevented) return
    if (editingCell) return

    const mod = e.ctrlKey || e.metaKey
    if (mod && e.key.toLowerCase() === "a") {
      e.preventDefault()
      const all = selectAllRange(rowsState.length, columns.length)
      if (all) {
        setSelection(all)
        setActiveCell({ row: 0, col: 0 })
      }
      return
    }

    if (mod && e.key.toLowerCase() === "z") {
      e.preventDefault()
      if (e.shiftKey) handleRedo()
      else handleUndo()
      return
    }

    if (mod && e.key.toLowerCase() === "y") {
      e.preventDefault()
      handleRedo()
      return
    }

    if (!activeCell) return

    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault()
      clearSelection()
      return
    }

    if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault()
      startEditing(activeCell)
      return
    }

    if (e.key === " " && columns[activeCell.col]?.type === "boolean") {
      if (e.target instanceof HTMLInputElement) return
      e.preventDefault()
      startEditing(activeCell)
      return
    }

    const nextCoord = moveCoord(
      activeCell,
      e.key,
      rowsState.length,
      columns.length,
      Math.max(1, Math.floor((scrollState.height - headerHeight) / rowHeight)),
      e.shiftKey
    )
    if (nextCoord) {
      e.preventDefault()
      selectSingleCell(nextCoord, e.shiftKey && e.key !== "Tab")
      focusCellElement(nextCoord)
      return
    }

    if (!mod && !e.altKey && e.key.length === 1 && e.key !== " ") {
      e.preventDefault()
      startEditing(activeCell, e.key)
    }
  }

  const handleGridCopy = (e: React.ClipboardEvent<HTMLDivElement>) => {
    onCopy?.(e)
    if (e.defaultPrevented || editingCell || !selection) return
    e.preventDefault()
    e.clipboardData.setData(
      "text/plain",
      serializeRangeToTsv(rowsState, columns, selection)
    )
    e.clipboardData.setData(
      "text/html",
      serializeRangeToHtml(rowsState, columns, selection)
    )
  }

  const handleGridPaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    onPaste?.(e)
    if (e.defaultPrevented || editingCell) return
    const text = e.clipboardData.getData("text/plain")
    if (!text) return
    e.preventDefault()
    applyClipboardText(text)
  }

  const resizeCleanupRef = React.useRef<(() => void) | null>(null)

  React.useEffect(() => {
    return () => {
      resizeCleanupRef.current?.()
    }
  }, [])

  const startColumnResize = (
    e: React.PointerEvent<HTMLDivElement>,
    col: DataGridColumn<TRow>
  ) => {
    e.preventDefault()
    e.stopPropagation()
    resizeCleanupRef.current?.()
    const startX = e.clientX
    const startWidth = getColWidth(col)
    const minW = col.minWidth ?? MIN_COLUMN_WIDTH
    const maxW = col.maxWidth ?? MAX_COLUMN_WIDTH

    const onMove = (moveEvent: PointerEvent) => {
      const nextWidth = Math.max(
        minW,
        Math.min(maxW, startWidth + (moveEvent.clientX - startX))
      )
      setColumnWidths((prev) => ({ ...prev, [col.key]: nextWidth }))
      onColumnResize?.(col.key, nextWidth)
    }
    const cleanup = () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", cleanup)
      if (resizeCleanupRef.current === cleanup) {
        resizeCleanupRef.current = null
      }
    }
    resizeCleanupRef.current = cleanup
    window.addEventListener("pointermove", onMove)
    window.addEventListener("pointerup", cleanup)
  }

  const handleColumnDrop = (targetKey: string) => {
    if (!draggedColKey || draggedColKey === targetKey) return
    const fromIdx = columns.findIndex((c) => c.key === draggedColKey)
    const toIdx = columns.findIndex((c) => c.key === targetKey)
    if (fromIdx === -1 || toIdx === -1) return
    if (Boolean(columns[fromIdx]!.frozen) !== Boolean(columns[toIdx]!.frozen)) {
      setDraggedColKey(null)
      return
    }
    const nextCols = reorderArray(columns, fromIdx, toIdx)
    setColumnOrder(nextCols.map((c) => c.key))
    onColumnReorder?.(nextCols)
    setDraggedColKey(null)
  }

  const visibleScrollableCols = React.useMemo(() => {
    if (scrollColRange.last < scrollColRange.first) return []
    const items: {
      col: DataGridColumn<TRow>
      colIndex: number
      left: number
      width: number
    }[] = []
    for (let sIdx = scrollColRange.first; sIdx <= scrollColRange.last; sIdx++) {
      const entry = scrollableEntries[sIdx]
      if (!entry) continue
      items.push({
        col: entry.col,
        colIndex: entry.colIndex,
        left: rowHeaderWidth + frozenWidth + scrollableOffsets[sIdx]!,
        width: entry.width,
      })
    }
    return items
  }, [
    scrollColRange,
    scrollableEntries,
    scrollableOffsets,
    rowHeaderWidth,
    frozenWidth,
  ])

  const normSelection = selection ? normalizeRange(selection) : null
  const isRangeSelection =
    normSelection !== null &&
    (normSelection.top !== normSelection.bottom ||
      normSelection.left !== normSelection.right)
  const isScrolledX = scrollState.left > 0
  const lastFrozenKey = frozenEntries.at(-1)?.col.key

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    switch (e.key) {
      case "Enter":
        e.preventDefault()
        commitEdit("down")
        return
      case "Tab":
        if (
          editingCell &&
          !moveCoord(
            editingCell,
            "Tab",
            rowsState.length,
            columns.length,
            1,
            e.shiftKey
          )
        ) {
          return
        }
        e.preventDefault()
        commitEdit(e.shiftKey ? "left" : "right")
        return
      case "Escape":
        e.preventDefault()
        cancelEdit()
        return
    }
  }

  const headerClassName = (col: DataGridColumn<TRow>, colIndex: number) =>
    cn(
      "group/header top-0 flex shrink-0 cursor-pointer items-center border-r border-b border-border bg-muted px-3 text-xs font-medium text-muted-foreground transition-colors select-none hover:text-foreground",
      col.type === "number" && "justify-end",
      col.type === "boolean" && "justify-center",
      normSelection &&
        colIndex >= normSelection.left &&
        colIndex <= normSelection.right &&
        "text-foreground",
      col.key === lastFrozenKey && isScrolledX && FROZEN_EDGE_CLASS
    )

  const renderCell = (
    row: TRow,
    rowIndex: number,
    col: DataGridColumn<TRow>,
    colIndex: number,
    width: number,
    isFrozen: boolean,
    leftPx: number
  ) => {
    const isActive =
      activeCell?.row === rowIndex && activeCell?.col === colIndex
    const isSelected = isCellInRange(rowIndex, colIndex, selection)
    const isFillPreview =
      fillTarget !== null &&
      isCellInRange(rowIndex, colIndex, fillTarget) &&
      !isSelected
    const isEditing =
      editingCell?.row === rowIndex && editingCell?.col === colIndex
    const rawValue = row[col.key]
    const validationError = validateGridCell(rawValue, row, col)
    const hasEditableInSelection =
      normSelection !== null &&
      columns
        .slice(normSelection.left, normSelection.right + 1)
        .some((c) => c.editable !== false)
    const isFillCorner =
      hasEditableInSelection &&
      normSelection !== null &&
      normSelection.bottom === rowIndex &&
      normSelection.right === colIndex &&
      !isEditing

    return (
      <div
        key={col.key}
        role="gridcell"
        aria-colindex={colIndex + 2}
        aria-selected={isSelected}
        aria-invalid={validationError ? true : undefined}
        data-slot="data-grid-cell"
        data-row={rowIndex}
        data-col={colIndex}
        data-frozen={isFrozen ? "true" : undefined}
        data-selected={isSelected ? "true" : undefined}
        data-active={isActive ? "true" : undefined}
        data-invalid={validationError ? "true" : undefined}
        title={validationError ?? undefined}
        tabIndex={isActive ? 0 : -1}
        style={{
          width,
          height: rowHeight,
          left: leftPx,
          position: isFrozen ? "sticky" : "absolute",
        }}
        className={cn(
          "top-0 flex shrink-0 cursor-default items-center border-r border-b border-border bg-background px-3 text-sm outline-none select-none",
          "before:pointer-events-none before:absolute before:inset-0 group-hover/row:before:bg-muted/50",
          "after:pointer-events-none after:absolute after:top-0 after:-right-px after:-bottom-px after:left-0 after:border-primary",
          isFrozen && "z-20",
          col.type === "boolean" && "justify-center",
          col.editable === false && "text-muted-foreground",
          isSelected &&
            isRangeSelection &&
            "before:bg-primary/8 group-hover/row:before:bg-primary/8",
          isFillPreview &&
            "before:bg-primary/5 group-hover/row:before:bg-primary/5",
          isSelected && normSelection?.top === rowIndex && "after:border-t",
          isSelected && normSelection?.bottom === rowIndex && "after:border-b",
          isSelected && normSelection?.left === colIndex && "after:border-l",
          isSelected && normSelection?.right === colIndex && "after:border-r",
          validationError && "after:border after:border-destructive",
          isActive && "after:border-2",
          (isActive || isFillCorner) && !isFrozen && "z-10",
          col.key === lastFrozenKey && isScrolledX && FROZEN_EDGE_CLASS
        )}
        onPointerDown={(e) => {
          if (e.button !== 0 || isEditing) return
          if (
            (e.target as HTMLElement).dataset.slot === "data-grid-fill-handle"
          )
            return
          selectSingleCell({ row: rowIndex, col: colIndex }, e.shiftKey)
          setDragSelecting(true)
        }}
        onPointerEnter={() => {
          if (dragFilling && selection) {
            setFillTarget(
              unionRange(selection, { row: rowIndex, col: colIndex })
            )
          } else if (dragSelecting) {
            selectSingleCell({ row: rowIndex, col: colIndex }, true)
          }
        }}
        onDoubleClick={() => {
          if (isEditing || col.type === "boolean") return
          startEditing({ row: rowIndex, col: colIndex })
        }}
      >
        {isEditing ? (
          col.type === "select" && col.options ? (
            <select
              autoFocus
              aria-label={typeof col.header === "string" ? col.header : col.key}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onBlur={() => commitEdit()}
              onKeyDown={handleEditorKeyDown}
              className="relative h-full w-full bg-background text-sm text-foreground outline-none"
            >
              {!col.options.some(
                (opt) => getOptionValue(opt) === editDraft
              ) && <option value={editDraft}>{editDraft}</option>}
              {col.options.map((opt) => {
                const val = getOptionValue(opt)
                return (
                  <option key={val} value={val}>
                    {getOptionLabel(opt)}
                  </option>
                )
              })}
            </select>
          ) : (
            <input
              autoFocus
              type={col.type === "date" ? "date" : "text"}
              inputMode={col.type === "number" ? "decimal" : undefined}
              aria-label={typeof col.header === "string" ? col.header : col.key}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onBlur={() => commitEdit()}
              onKeyDown={handleEditorKeyDown}
              className={cn(
                "relative h-full w-full min-w-0 bg-transparent text-sm text-foreground outline-none",
                col.type === "number" && "text-right tabular-nums"
              )}
            />
          )
        ) : col.type === "boolean" ? (
          <span className="relative flex size-4">
            <input
              type="checkbox"
              tabIndex={-1}
              aria-label={typeof col.header === "string" ? col.header : col.key}
              checked={Boolean(rawValue)}
              disabled={col.editable === false}
              onChange={() => startEditing({ row: rowIndex, col: colIndex })}
              className="peer size-4 cursor-pointer appearance-none rounded-[4px] border border-input bg-background transition-colors outline-none checked:border-primary checked:bg-primary disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30 dark:checked:bg-primary"
            />
            <Check
              aria-hidden="true"
              strokeWidth={3}
              className="pointer-events-none absolute inset-0 m-auto size-3 text-primary-foreground opacity-0 peer-checked:opacity-100"
            />
          </span>
        ) : (
          <span
            className={cn(
              "relative w-full truncate",
              col.type === "number" && "text-right tabular-nums",
              validationError && "text-destructive"
            )}
          >
            {formatCellValue(rawValue, col, row)}
          </span>
        )}

        {isFillCorner && (
          <div
            data-slot="data-grid-fill-handle"
            aria-label="Fill handle"
            onPointerDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              setDragFilling(true)
              setFillTarget(selection)
            }}
            className="absolute -right-1 -bottom-1 z-30 size-2.5 cursor-crosshair touch-none rounded-full border-2 border-background bg-primary"
          />
        )}
      </div>
    )
  }

  const isActiveCellRendered =
    activeCell !== null &&
    activeCell.row >= rowRange.first &&
    activeCell.row <= rowRange.last &&
    (columns[activeCell.col]?.frozen ||
      visibleScrollableCols.some((c) => c.colIndex === activeCell.col))

  const visibleRows: number[] = []
  for (let r = rowRange.first; r <= rowRange.last; r++) {
    visibleRows.push(r)
  }

  return (
    <div
      ref={containerRef}
      role="grid"
      aria-rowcount={rowsState.length + 1}
      aria-colcount={columns.length + 1}
      aria-multiselectable="true"
      data-slot="data-grid"
      tabIndex={isActiveCellRendered ? -1 : 0}
      style={{ height, ...style }}
      onScroll={(e) => {
        const el = e.currentTarget
        setScrollState((prev) => ({
          ...prev,
          top: el.scrollTop,
          left: el.scrollLeft,
        }))
        onScroll?.(e)
      }}
      onKeyDown={handleGridKeyDown}
      onCopy={handleGridCopy}
      onPaste={handleGridPaste}
      className={cn(
        "relative w-full overflow-auto rounded-box border border-border bg-background text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className
      )}
      {...props}
    >
      <div
        style={{
          width: totalCanvasWidth,
          height: totalCanvasHeight,
          position: "relative",
        }}
        className="min-w-full"
      >
        {/* Sticky header row */}
        <div
          role="row"
          aria-rowindex={1}
          data-slot="data-grid-header"
          style={{
            height: headerHeight,
            width: totalCanvasWidth,
          }}
          className="sticky top-0 z-30 flex min-w-full bg-muted shadow-[inset_0_-1px_0_var(--border)]"
        >
          <div
            role="columnheader"
            aria-colindex={1}
            aria-label="Select all"
            style={{ width: rowHeaderWidth, height: headerHeight, left: 0 }}
            onClick={() => {
              const all = selectAllRange(rowsState.length, columns.length)
              if (all) {
                setSelection(all)
                setActiveCell({ row: 0, col: 0 })
              }
            }}
            className="sticky left-0 z-40 flex shrink-0 cursor-pointer items-center justify-center border-r border-b border-border bg-muted text-xs font-medium text-muted-foreground select-none"
          >
            #
          </div>

          {frozenEntries.map(({ col, colIndex, left, width }) => (
            <div
              key={col.key}
              role="columnheader"
              aria-colindex={colIndex + 2}
              draggable
              onDragStart={() => setDraggedColKey(col.key)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleColumnDrop(col.key)}
              onClick={() => {
                const colRange = selectColumnRange(colIndex, rowsState.length)
                if (colRange) {
                  setSelection(colRange)
                  setActiveCell({ row: 0, col: colIndex })
                }
              }}
              style={{
                width,
                height: headerHeight,
                left: rowHeaderWidth + left,
                position: "sticky",
              }}
              className={cn("z-40", headerClassName(col, colIndex))}
            >
              <span className="truncate">{col.header}</span>
              <div
                data-slot="data-grid-resize-handle"
                onPointerDown={(e) => startColumnResize(e, col)}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-0 right-0 flex h-full w-2 cursor-col-resize touch-none justify-end after:h-full after:w-0.5 after:bg-primary after:opacity-0 after:transition-opacity hover:after:opacity-100"
              />
            </div>
          ))}

          {visibleScrollableCols.map(({ col, colIndex, left, width }) => (
            <div
              key={col.key}
              role="columnheader"
              aria-colindex={colIndex + 2}
              draggable
              onDragStart={() => setDraggedColKey(col.key)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => handleColumnDrop(col.key)}
              onClick={() => {
                const colRange = selectColumnRange(colIndex, rowsState.length)
                if (colRange) {
                  setSelection(colRange)
                  setActiveCell({ row: 0, col: colIndex })
                }
              }}
              style={{
                width,
                height: headerHeight,
                left,
                position: "absolute",
              }}
              className={headerClassName(col, colIndex)}
            >
              <span className="truncate">{col.header}</span>
              <div
                data-slot="data-grid-resize-handle"
                onPointerDown={(e) => startColumnResize(e, col)}
                onClick={(e) => e.stopPropagation()}
                className="absolute top-0 right-0 flex h-full w-2 cursor-col-resize touch-none justify-end after:h-full after:w-0.5 after:bg-primary after:opacity-0 after:transition-opacity hover:after:opacity-100"
              />
            </div>
          ))}
        </div>

        {/* Virtualized rows */}
        {visibleRows.map((rowIndex) => {
          const row = rowsState[rowIndex]!
          return (
            <div
              key={getRowId(row, rowIndex)}
              role="row"
              aria-rowindex={rowIndex + 2}
              data-slot="data-grid-row"
              data-row-index={rowIndex}
              style={{
                top: headerHeight + rowOffsetsArr[rowIndex]!,
                height: rowHeight,
                width: totalCanvasWidth,
                position: "absolute",
                left: 0,
              }}
              className="group/row flex"
            >
              <div
                role="rowheader"
                aria-colindex={1}
                onClick={(e) => {
                  const range = selectRowRange(rowIndex, columns.length)
                  if (!range) return
                  if (e.shiftKey && selection) {
                    setSelection({
                      start: { row: selection.start.row, col: 0 },
                      end: { row: rowIndex, col: columns.length - 1 },
                    })
                  } else {
                    setSelection(range)
                    setActiveCell({ row: rowIndex, col: 0 })
                  }
                }}
                style={{
                  width: rowHeaderWidth,
                  height: rowHeight,
                  left: 0,
                  position: "sticky",
                }}
                className={cn(
                  "top-0 z-20 flex shrink-0 cursor-pointer items-center justify-center border-r border-b border-border bg-muted text-xs text-muted-foreground tabular-nums transition-colors select-none hover:text-foreground",
                  normSelection &&
                    rowIndex >= normSelection.top &&
                    rowIndex <= normSelection.bottom &&
                    "font-medium text-foreground"
                )}
              >
                {rowIndex + 1}
              </div>

              {frozenEntries.map(({ col, colIndex, left, width }) =>
                renderCell(
                  row,
                  rowIndex,
                  col,
                  colIndex,
                  width,
                  true,
                  rowHeaderWidth + left
                )
              )}

              {visibleScrollableCols.map(({ col, colIndex, left, width }) =>
                renderCell(row, rowIndex, col, colIndex, width, false, left)
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

export { DataGrid }
