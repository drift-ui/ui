import { describe, expect, it } from "vitest"

import {
  applyFillRange,
  applyPasteBlock,
  blockWidth,
  clampCoord,
  createHistoryState,
  detectSeries,
  formatCellValue,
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
  type DataGridColumnBase,
} from "@/registry/default/lib/data-grid-utils"

interface TestRow extends Record<string, unknown> {
  id: string
  sku: string
  price: number | null
  status: string
  date: string
  active: boolean
}

const COLUMNS: DataGridColumnBase<TestRow>[] = [
  { key: "sku", type: "text", frozen: true },
  {
    key: "price",
    type: "number",
    validate: (v) => (typeof v === "number" && v < 0 ? "Negative" : null),
  },
  {
    key: "status",
    type: "select",
    options: [
      { label: "Active", value: "active" },
      { label: "Draft", value: "draft" },
    ],
  },
  { key: "date", type: "date" },
  { key: "active", type: "boolean" },
]

describe("data-grid-utils", () => {
  it("normalizes, clamps, and moves coordinates across all navigation keys", () => {
    expect(
      normalizeRange({ start: { row: 3, col: 4 }, end: { row: 1, col: 2 } })
    ).toEqual({ top: 1, bottom: 3, left: 2, right: 4 })

    expect(clampCoord({ row: -2, col: 99 }, 5, 4)).toEqual({ row: 0, col: 3 })
    expect(
      isCellInRange(2, 3, {
        start: { row: 3, col: 4 },
        end: { row: 1, col: 2 },
      })
    ).toBe(true)
    expect(isCellInRange(0, 0, null)).toBe(false)

    expect(selectAllRange(3, 4)).toEqual({
      start: { row: 0, col: 0 },
      end: { row: 2, col: 3 },
    })
    expect(selectAllRange(0, 4)).toBeNull()
    expect(selectRowRange(1, 4)).toEqual({
      start: { row: 1, col: 0 },
      end: { row: 1, col: 3 },
    })
    expect(selectColumnRange(2, 5)).toEqual({
      start: { row: 0, col: 2 },
      end: { row: 4, col: 2 },
    })

    expect(moveCoord({ row: 1, col: 1 }, "ArrowUp", 5, 4)).toEqual({
      row: 0,
      col: 1,
    })
    expect(moveCoord({ row: 1, col: 1 }, "ArrowDown", 5, 4)).toEqual({
      row: 2,
      col: 1,
    })
    expect(moveCoord({ row: 1, col: 1 }, "ArrowLeft", 5, 4)).toEqual({
      row: 1,
      col: 0,
    })
    expect(moveCoord({ row: 1, col: 1 }, "ArrowRight", 5, 4)).toEqual({
      row: 1,
      col: 2,
    })
    expect(moveCoord({ row: 1, col: 2 }, "Home", 5, 4)).toEqual({
      row: 1,
      col: 0,
    })
    expect(moveCoord({ row: 1, col: 2 }, "End", 5, 4)).toEqual({
      row: 1,
      col: 3,
    })
    expect(moveCoord({ row: 3, col: 1 }, "PageUp", 5, 4, 2)).toEqual({
      row: 1,
      col: 1,
    })
    expect(moveCoord({ row: 1, col: 1 }, "PageDown", 5, 4, 2)).toEqual({
      row: 3,
      col: 1,
    })
    expect(moveCoord({ row: 0, col: 3 }, "Tab", 5, 4, 10, false)).toEqual({
      row: 1,
      col: 0,
    })
    expect(moveCoord({ row: 1, col: 0 }, "Tab", 5, 4, 10, true)).toEqual({
      row: 0,
      col: 3,
    })
    expect(moveCoord({ row: 0, col: 0 }, "Escape", 5, 4)).toBeNull()
  })

  it("parses and serializes TSV and HTML clipboard payloads", () => {
    expect(parseGridClipboard("A\t10\r\nB\t20\r\n")).toEqual([
      ["A", "10"],
      ["B", "20"],
    ])
    expect(parseGridClipboard('"hello\tworld"\t"line1\nline2"')).toEqual([
      ["hello\tworld", "line1\nline2"],
    ])
    expect(parseGridClipboard("")).toEqual([])

    const rows: TestRow[] = [
      {
        id: "1",
        sku: "SKU-1",
        price: 12.5,
        status: "active",
        date: "2026-12-01",
        active: true,
      },
      {
        id: "2",
        sku: "SKU-2",
        price: 25,
        status: "draft",
        date: "2026-12-02",
        active: false,
      },
    ]
    const range = { start: { row: 0, col: 0 }, end: { row: 1, col: 1 } }
    expect(serializeRangeToTsv(rows, COLUMNS, range)).toBe(
      "SKU-1\t12.5\nSKU-2\t25"
    )
    expect(serializeRangeToHtml(rows, COLUMNS, range)).toBe(
      "<table><tbody><tr><td>SKU-1</td><td>12.5</td></tr><tr><td>SKU-2</td><td>25</td></tr></tbody></table>"
    )
  })

  it("parses, formats, and validates cells by column type", () => {
    expect(parseCellValue("$1,234.50", COLUMNS[1]!)).toBe(1234.5)
    expect(parseCellValue("(42)", COLUMNS[1]!)).toBe(-42)
    expect(parseCellValue("9007199254740993", COLUMNS[1]!)).toBe(
      "9007199254740993"
    )
    expect(parseCellValue("", COLUMNS[1]!)).toBeNull()
    expect(parseCellValue("Active", COLUMNS[2]!)).toBe("active")
    expect(parseCellValue("yes", COLUMNS[4]!)).toBe(true)
    expect(parseCellValue("no", COLUMNS[4]!)).toBe(false)
    expect(parseCellValue("maybe", COLUMNS[4]!)).toBe("maybe")

    const sampleRow: TestRow = {
      id: "1",
      sku: "A",
      price: -5,
      status: "active",
      date: "2026-02-29",
      active: true,
    }
    expect(formatCellValue("active", COLUMNS[2]!, sampleRow)).toBe("Active")
    expect(validateGridCell(-5, sampleRow, COLUMNS[1]!)).toBe("Negative")
    expect(validateGridCell("not-a-num", sampleRow, COLUMNS[1]!)).toBe(
      "Must be a valid number"
    )
    expect(validateGridCell("unknown", sampleRow, COLUMNS[2]!)).toBe(
      "Must be one of the allowed options"
    )
    expect(validateGridCell("2026-02-29", sampleRow, COLUMNS[3]!)).toBe(
      "Must be a valid date"
    )
    expect(validateGridCell("2026-12-24", sampleRow, COLUMNS[3]!)).toBeNull()
    expect(validateGridCell("maybe", sampleRow, COLUMNS[4]!)).toBe(
      "Must be a boolean"
    )
  })

  it("grows rows when pasting past the bottom of the grid", () => {
    const rows: TestRow[] = [
      {
        id: "1",
        sku: "SKU-1",
        price: 10,
        status: "active",
        date: "2026-12-01",
        active: true,
      },
    ]
    const { nextRows, appliedRange } = applyPasteBlock(
      rows,
      COLUMNS,
      { row: 0, col: 0 },
      [
        ["SKU-10", "$20", "Draft"],
        ["SKU-11", "$30", "Active"],
      ],
      (idx) => ({
        id: `new-${idx}`,
        sku: "",
        price: null,
        status: "draft",
        date: "",
        active: false,
      })
    )
    expect(nextRows).toHaveLength(2)
    expect(nextRows[1]!.sku).toBe("SKU-11")
    expect(nextRows[1]!.price).toBe(30)
    expect(nextRows[1]!.status).toBe("active")
    expect(appliedRange).toEqual({ top: 0, bottom: 1, left: 0, right: 2 })
  })

  it("detects arithmetic, weekday, month, date, and prefixed series for fill handle", () => {
    const numSeries = detectSeries([1, 2, 3])
    expect([numSeries(3), numSeries(4)]).toEqual([4, 5])

    const daySeries = detectSeries(["Mon", "Tue"])
    expect([daySeries(2), daySeries(3), daySeries(-1)]).toEqual([
      "Wed",
      "Thu",
      "Sun",
    ])

    const monthSeries = detectSeries(["Jan", "Feb"])
    expect([monthSeries(2), monthSeries(3)]).toEqual(["Mar", "Apr"])

    const dateSeries = detectSeries(["2026-01-30", "2026-01-31"])
    expect([dateSeries(2), dateSeries(3)]).toEqual(["2026-02-01", "2026-02-02"])

    const historicalDateSeries = detectSeries(["0050-01-30", "0050-01-31"])
    expect(historicalDateSeries(2)).toBe("0050-02-01")

    const skuSeries = detectSeries(["SKU-001", "SKU-002"])
    expect([skuSeries(2), skuSeries(3)]).toEqual(["SKU-003", "SKU-004"])

    const bigSeries = detectSeries([
      "ID-9007199254740992",
      "ID-9007199254740993",
    ])
    expect(bigSeries(2)).toBe("ID-9007199254740994")

    const singleRepeat = detectSeries(["Fixed"])
    expect(singleRepeat(3)).toBe("Fixed")

    const rows: TestRow[] = [
      {
        id: "1",
        sku: "SKU-001",
        price: 10,
        status: "active",
        date: "",
        active: true,
      },
      {
        id: "2",
        sku: "SKU-002",
        price: 20,
        status: "active",
        date: "",
        active: true,
      },
      {
        id: "3",
        sku: "",
        price: null,
        status: "draft",
        date: "",
        active: false,
      },
    ]
    const filled = applyFillRange(
      rows,
      COLUMNS,
      { start: { row: 0, col: 0 }, end: { row: 1, col: 1 } },
      { start: { row: 0, col: 0 }, end: { row: 2, col: 1 } }
    )
    expect(filled[2]!.sku).toBe("SKU-003")
    expect(filled[2]!.price).toBe(30)

    const leftRows = [{ id: "1", a: 0, b: 20, c: 30 }] as Record<
      string,
      unknown
    >[]
    const leftCols: DataGridColumnBase<Record<string, unknown>>[] = [
      { key: "a", type: "number" },
      { key: "b", type: "number" },
      { key: "c", type: "number" },
    ]
    const filledLeft = applyFillRange(
      leftRows,
      leftCols,
      { start: { row: 0, col: 1 }, end: { row: 0, col: 2 } },
      { start: { row: 0, col: 0 }, end: { row: 0, col: 2 } }
    )
    expect(filledLeft[0]!.a).toBe(10)
  })

  it("manages undo/redo history and array reordering", () => {
    let history = createHistoryState([1])
    history = pushHistory(history, [1, 2])
    history = pushHistory(history, [1, 2, 3])

    const undone = undoHistory(history)!
    expect(undone.present).toEqual([1, 2])
    const redone = redoHistory(undone)!
    expect(redone.present).toEqual([1, 2, 3])
    expect(redoHistory(redone)).toBeNull()
    expect(undoHistory(createHistoryState([1]))).toBeNull()

    expect(reorderArray(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"])
    expect(reorderArray(["a", "b"], 0, 5)).toEqual(["a", "b"])

    // Trims history when exceeding maxEntries
    let trimmed = createHistoryState(0)
    trimmed = pushHistory(trimmed, 1, 2)
    trimmed = pushHistory(trimmed, 2, 2)
    trimmed = pushHistory(trimmed, 3, 2)
    expect(trimmed.past).toEqual([1, 2])
  })

  it("covers edge cases across parsing, formatting, validation, clipboard, and fill", () => {
    expect(selectRowRange(-1, 3)).toBeNull()
    expect(selectColumnRange(-1, 3)).toBeNull()
    expect(moveCoord({ row: 0, col: 0 }, "ArrowDown", 0, 0)).toBeNull()
    expect(moveCoord({ row: 0, col: 0 }, "Tab", 2, 2, 10, true)).toBeNull()
    expect(moveCoord({ row: 1, col: 1 }, "Tab", 2, 2, 10, false)).toBeNull()

    // Custom format / parse and null/boolean formatting
    const customCol: DataGridColumnBase<TestRow> = {
      key: "sku",
      parse: (raw) => `CUSTOM:${raw}`,
      format: (v) => `FMT:${String(v)}`,
    }
    const row: TestRow = {
      id: "1",
      sku: "A",
      price: null,
      status: "unknown",
      date: "not-a-date",
      active: false,
    }
    expect(parseCellValue("abc", customCol)).toBe("CUSTOM:abc")
    expect(formatCellValue("A", customCol, row)).toBe("FMT:A")
    expect(formatCellValue(null, COLUMNS[0]!, row)).toBe("")
    expect(formatCellValue(true, COLUMNS[4]!, row)).toBe("true")
    expect(formatCellValue(false, COLUMNS[4]!, row)).toBe("false")
    expect(formatCellValue("unknown", COLUMNS[2]!, row)).toBe("unknown")

    // Date parsing & validation edge cases
    expect(parseCellValue("", COLUMNS[3]!)).toBe("")
    expect(parseCellValue("2026-12-24", COLUMNS[3]!)).toBe("2026-12-24")
    expect(parseCellValue("Dec 24, 2026 UTC", COLUMNS[3]!)).toBe("2026-12-24")
    expect(parseCellValue("not-a-date", COLUMNS[3]!)).toBe("not-a-date")
    expect(validateGridCell("not-a-date", row, COLUMNS[3]!)).toBe(
      "Must be a valid date"
    )
    expect(parseCellValue("abc", COLUMNS[1]!)).toBe("abc")
    expect(parseCellValue("active", { key: "s", type: "select" })).toBe(
      "active"
    )

    // Escaped quotes & empty trailing newline in TSV
    expect(parseGridClipboard("\n")).toEqual([])
    expect(parseGridClipboard('"a""b"\tc')).toEqual([['a"b', "c"]])
    expect(
      serializeRangeToTsv(
        [
          {
            id: "1",
            sku: 'a"b',
            price: null,
            status: "",
            date: "",
            active: false,
          },
        ],
        COLUMNS,
        { start: { row: 0, col: 0 }, end: { row: 0, col: 1 } }
      )
    ).toBe('"a""b"\t')

    // Empty paste block and read-only column skip
    const roCols: DataGridColumnBase<Record<string, unknown>>[] = [
      { key: "a", editable: false },
      { key: "b" },
    ]
    expect(
      applyPasteBlock([], roCols, { row: 0, col: 0 }, [], () => ({
        a: "",
        b: "",
      })).nextRows
    ).toEqual([])
    const pasted = applyPasteBlock(
      [{ a: "keep", b: "" }],
      roCols,
      { row: 0, col: 0 },
      [["skip", "write"]],
      () => ({ a: "", b: "" })
    )
    expect(pasted.nextRows[0]).toEqual({ a: "keep", b: "write" })

    // Series edge cases: empty, uppercase/lowercase cycle, fallback negative modulo
    expect(detectSeries([])(0)).toBe("")
    expect(detectSeries(["MONDAY", "TUESDAY"])(2)).toBe("WEDNESDAY")
    expect(detectSeries(["monday", "tuesday"])(2)).toBe("wednesday")
    expect(detectSeries(["alpha", "beta"])(-1)).toBe("beta")

    // Diagonal & upward fill
    const diagRows = [
      { id: "1", a: 0, b: 0 },
      { id: "2", a: 1, b: 2 },
      { id: "3", a: 2, b: 4 },
      { id: "4", a: 0, b: 0 },
    ] as Record<string, unknown>[]
    const diagCols: DataGridColumnBase<Record<string, unknown>>[] = [
      { key: "a", type: "number" },
      { key: "b", type: "number" },
    ]
    const filledDiag = applyFillRange(
      diagRows,
      diagCols,
      { start: { row: 1, col: 0 }, end: { row: 2, col: 0 } },
      { start: { row: 0, col: 0 }, end: { row: 3, col: 1 } }
    )
    expect(filledDiag[0]!.a).toBe(0)
    expect(filledDiag[3]!.a).toBe(3)
    expect(filledDiag[3]!.b).toBe(3)
  })

  it("keeps the typed calendar day in any time zone and rejects bare digits", () => {
    const date = COLUMNS[3]!
    const originalZone = process.env.TZ
    try {
      for (const zone of [
        "Asia/Kolkata",
        "Pacific/Auckland",
        "America/New_York",
      ]) {
        process.env.TZ = zone
        expect(parseCellValue("12/10/2026", date)).toBe("2026-12-10")
        expect(parseCellValue("Dec 24, 2026 UTC", date)).toBe("2026-12-24")
        expect(parseCellValue("2026-12-10T23:30:00Z", date)).toBe("2026-12-10")
      }
    } finally {
      if (originalZone === undefined) delete process.env.TZ
      else process.env.TZ = originalZone
    }
    expect(parseCellValue("2026-12-10Tnot-a-date", date)).toBe(
      "2026-12-10Tnot-a-date"
    )
    expect(parseCellValue("1", date)).toBe("1")
    expect(validateGridCell("1", {} as TestRow, date)).toBe(
      "Must be a valid date"
    )
  })

  it("measures a 200,000-row block and grows a range toward a cell", () => {
    const block = Array.from({ length: 200_000 }, () => ["a"])
    block[150_000] = ["a", "b", "c"]
    expect(blockWidth(block)).toBe(3)
    expect(
      unionRange(
        { start: { row: 3, col: 1 }, end: { row: 1, col: 1 } },
        { row: 5, col: 0 }
      )
    ).toEqual({ start: { row: 1, col: 0 }, end: { row: 5, col: 1 } })
  })
})
