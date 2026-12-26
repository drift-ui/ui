"use client"

import * as React from "react"

import {
  applyFillRange,
  applyPasteBlock,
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
      setEditingCell(coord)
      setEditDraft(
        initialText !== undefined
          ? initialText
          : currentRaw === null || currentRaw === undefined
            ? ""
            : String(currentRaw)
      )
    },
    [columns, rowsState, commitRows]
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
        if (next) {
          selectSingleCell(next)
          focusCellElement(next, true)
          return
        }
      }
      focusCellElement(finishedCoord, true)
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
      if (!activeCell || columns.length === 0) return
      const block = parseGridClipboard(text)
      if (block.length === 0) return
      const maxWidth = Math.max(...block.map((r) => r.length))
      let hasWritableTarget = false
      for (
        let cOffset = 0;
        cOffset < maxWidth && activeCell.col + cOffset < columns.length;
        cOffset++
      ) {
        if (columns[activeCell.col + cOffset]!.editable !== false) {
          hasWritableTarget = true
          break
        }
      }
      if (!hasWritableTarget) return

      const before = rowsState
      const { nextRows, appliedRange } = applyPasteBlock(
        rowsState,
        columns,
        activeCell,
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
    [activeCell, columns, rowsState, createRow, commitRows]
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
        if (hasWritable) {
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

    if (mod && e.key.toLowerCase() === "c" && selection) {
      const tsv = serializeRangeToTsv(rowsState, columns, selection)
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(tsv).catch(() => {})
      }
      return
    }

    if (mod && e.key.toLowerCase() === "v") {
      // Allow the browser's native paste event to trigger handleGridPaste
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
          "top-0 flex shrink-0 items-center border-r border-b border-border px-2.5 text-sm outline-none select-none",
          isFrozen ? "z-20 bg-background" : "bg-background",
          isSelected &&
            (isFrozen
              ? "before:pointer-events-none before:absolute before:inset-0 before:bg-primary/10"
              : "bg-primary/10"),
          isFillPreview && "bg-primary/15 ring-1 ring-primary/50 ring-inset",
          isActive &&
            (isFrozen
              ? "z-20 ring-2 ring-ring ring-inset"
              : "z-10 ring-2 ring-ring ring-inset"),
          validationError && "ring-2 ring-destructive ring-inset"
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
            setFillTarget({
              start: selection.start,
              end: { row: rowIndex, col: colIndex },
            })
          } else if (dragSelecting) {
            selectSingleCell({ row: rowIndex, col: colIndex }, true)
          }
        }}
        onDoubleClick={() => startEditing({ row: rowIndex, col: colIndex })}
      >
        {isEditing ? (
          col.type === "select" && col.options ? (
            <select
              autoFocus
              aria-label={typeof col.header === "string" ? col.header : col.key}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onBlur={() => commitEdit()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  commitEdit("down")
                } else if (e.key === "Tab") {
                  e.preventDefault()
                  commitEdit(e.shiftKey ? "left" : "right")
                } else if (e.key === "Escape") {
                  e.preventDefault()
                  cancelEdit()
                }
              }}
              className="h-full w-full bg-background text-sm text-foreground outline-none"
            >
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
              type={
                col.type === "number"
                  ? "number"
                  : col.type === "date"
                    ? "date"
                    : "text"
              }
              step={col.type === "number" ? "any" : undefined}
              aria-label={typeof col.header === "string" ? col.header : col.key}
              value={editDraft}
              onChange={(e) => setEditDraft(e.target.value)}
              onBlur={() => commitEdit()}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  commitEdit("down")
                } else if (e.key === "Tab") {
                  e.preventDefault()
                  commitEdit(e.shiftKey ? "left" : "right")
                } else if (e.key === "Escape") {
                  e.preventDefault()
                  cancelEdit()
                }
              }}
              className="h-full w-full bg-transparent text-sm text-foreground outline-none"
            />
          )
        ) : col.type === "boolean" ? (
          <input
            type="checkbox"
            tabIndex={-1}
            aria-label={typeof col.header === "string" ? col.header : col.key}
            checked={Boolean(rawValue)}
            disabled={col.editable === false}
            onChange={() => startEditing({ row: rowIndex, col: colIndex })}
            className="size-4 accent-primary"
          />
        ) : (
          <span
            className={cn(
              "w-full truncate",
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
            className="absolute right-0 bottom-0 z-30 size-2 cursor-crosshair border border-background bg-primary"
          />
        )}
      </div>
    )
  }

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
      tabIndex={activeCell ? -1 : 0}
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
          className="sticky top-0 z-30 flex bg-muted/80 backdrop-blur-xs"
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
              className="top-0 z-40 flex shrink-0 cursor-pointer items-center justify-between border-r border-b border-border bg-muted px-2.5 text-xs font-medium text-muted-foreground select-none"
            >
              <span className="truncate">{col.header}</span>
              <div
                data-slot="data-grid-resize-handle"
                onPointerDown={(e) => startColumnResize(e, col)}
                className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize hover:bg-primary/50"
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
              className="top-0 flex shrink-0 cursor-pointer items-center justify-between border-r border-b border-border bg-muted px-2.5 text-xs font-medium text-muted-foreground select-none"
            >
              <span className="truncate">{col.header}</span>
              <div
                data-slot="data-grid-resize-handle"
                onPointerDown={(e) => startColumnResize(e, col)}
                className="absolute top-0 right-0 h-full w-1.5 cursor-col-resize hover:bg-primary/50"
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
              className="flex"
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
                className="top-0 z-20 flex shrink-0 cursor-pointer items-center justify-center border-r border-b border-border bg-muted text-xs text-muted-foreground tabular-nums select-none"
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
