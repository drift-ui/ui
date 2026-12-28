import { describe, expect, it } from "vitest"

import {
  editFormulaPair,
  findMatchingBrackets,
  segmentFormula,
} from "@/registry/default/lib/formula-editing"
import { defaultFunctions } from "@/registry/default/lib/formula-functions"
import {
  analyzeFormula,
  checkFormula,
  findSignature,
  formatFieldName,
  formatFormulaString,
  formatParam,
  parseFormula,
  suggestFormula,
  tokenizeFormula,
  type FormulaField,
  type FormulaFunction,
  type FormulaNode,
} from "@/registry/default/lib/formula-input-utils"

const FIELDS: FormulaField[] = [
  { name: "seats", type: "number" },
  { name: "plan", type: "string", values: ["free", "pro", "enterprise"] },
  { name: "active", type: "boolean" },
  { name: "created_at", type: "date" },
  { name: "Renewal date", type: "date", label: "Renews" },
]
const SCHEMA = { fields: FIELDS, functions: defaultFunctions }

function show(node: FormulaNode | null): string {
  if (!node) return "null"
  switch (node.kind) {
    case "number":
    case "boolean":
      return String(node.value)
    case "string":
      return JSON.stringify(node.value)
    case "field":
      return node.name
    case "call":
      return `${node.name}(${node.args.map(show).join(", ")})`
    case "unary":
      return `(${node.operator}${show(node.operand)})`
    case "binary":
      return `(${show(node.left)} ${node.operator} ${show(node.right)})`
    case "error":
      return `<${node.parts.map(show).join(" ")}>`
  }
}

function tree(text: string) {
  return show(parseFormula(text).ast)
}

function messages(text: string) {
  return parseFormula(text).errors.map(({ message }) => message)
}

function underlined(text: string, expectedType?: "number") {
  return analyzeFormula(text, SCHEMA, expectedType).errors.map((error) => [
    text.slice(error.start, error.end),
    error.message,
  ])
}

function typeOf(text: string) {
  const { type, errors } = analyzeFormula(text, SCHEMA)
  expect(errors).toEqual([])
  return type
}

function at(marked: string) {
  const caret = marked.indexOf("|")
  return { text: marked.slice(0, caret) + marked.slice(caret + 1), caret }
}

function suggest(marked: string) {
  const { text, caret } = at(marked)
  return suggestFormula(text, caret, SCHEMA)
}

function accept(marked: string, label: string) {
  const { text } = at(marked)
  const picked = suggest(marked).find((option) => option.label === label)!
  const next =
    text.slice(0, picked.start) + picked.insert + text.slice(picked.end)
  return `${next.slice(0, picked.caret)}|${next.slice(picked.caret)}`
}

describe("tokenizeFormula", () => {
  it("splits a formula into tokens with positions", () => {
    expect(
      tokenizeFormula("IF({Renewal date} >= .5, \"a\", 'b')").map(
        ({ kind, text }) => `${kind} ${text}`
      )
    ).toEqual([
      "name IF",
      "open (",
      "field {Renewal date}",
      "operator >=",
      "number .5",
      "comma ,",
      'string "a"',
      "comma ,",
      "string 'b'",
      "close )",
    ])
  })

  it("reads non-ASCII names, dotted names and exponents", () => {
    expect(
      tokenizeFormula("prénom + user.größe * 1.5e-3").map(({ text }) => text)
    ).toEqual(["prénom", "+", "user.größe", "*", "1.5e-3"])
  })

  it("ends an unterminated string at the line break", () => {
    expect(tokenizeFormula('"open\nseats')).toEqual([
      { kind: "string", text: '"open', start: 0, end: 5, isUnterminated: true },
      { kind: "name", text: "seats", start: 6, end: 11 },
    ])
  })

  it("keeps an emoji in one token", () => {
    expect(tokenizeFormula("😀").map(({ text }) => text)).toEqual(["😀"])
  })
})

describe("parseFormula", () => {
  it.each([
    ["1 + 2 * 3", "(1 + (2 * 3))"],
    ["(1 + 2) * 3", "((1 + 2) * 3)"],
    ["10 - 4 - 3", "((10 - 4) - 3)"],
    ["-seats * 2", "((-seats) * 2)"],
    ["2 - -1", "(2 - (-1))"],
    ['a & "x" = b', '((a & "x") = b)'],
    ["a + 1 >= b % 2", "((a + 1) >= (b % 2))"],
    ["IF(TRUE, MAX(1, 2), 0)", "IF(true, MAX(1, 2), 0)"],
    ["TODAY()", "TODAY()"],
    ["{Created at} = {true}", "(Created at = true)"],
    ["false", "false"],
    ["", "null"],
    ["  \n ", "null"],
  ])("parses %s", (text, expected) => {
    expect(tree(text)).toBe(expected)
    expect(messages(text)).toEqual([])
  })

  it("reads string escapes", () => {
    expect(parseFormula('"a\\"b\\\\c\\n\\t\\q"').ast).toMatchObject({
      value: 'a"b\\c\n\tq',
    })
  })

  it.each(["9007199254740993", "9007199254740993.0", "1e400"])(
    "reports %s instead of rounding it",
    (text) => {
      expect(parseFormula(text)).toEqual({
        ast: { kind: "error", parts: [], start: 0, end: text.length },
        errors: [
          {
            start: 0,
            end: text.length,
            message: "This number is too large to store exactly",
          },
        ],
      })
    }
  )

  it.each([
    ["9007199254740991", 9007199254740991],
    ["1e20", 1e20],
    ["0.1", 0.1],
  ])("keeps %s as a number", (text, value) => {
    expect(parseFormula(text)).toMatchObject({
      ast: { kind: "number", value },
      errors: [],
    })
  })

  it("gives nodes the range they cover", () => {
    expect(parseFormula(" (1 + 2) * MIN(3)").ast).toMatchObject({
      start: 1,
      end: 17,
      left: { start: 1, end: 8 },
      right: { start: 11, nameEnd: 14, end: 17 },
    })
  })

  it.each([
    ["1 + * 2", "(1 + (<> * 2))", ["Expected a value before *"]],
    ["1 +", "(1 + <>)", ["Expected a value after +"]],
    [
      "seats plan + 1",
      "<seats (plan + 1)>",
      ["Expected an operator before plan"],
    ],
    ["a b c", "<a b c>", ["Expected an operator before b"]],
    ["IF(a, , 1)", "IF(a, <>, 1)", ["Expected a value before ,"]],
    ["IF(a, 1", "IF(a, 1)", ["Missing closing )"]],
    ["IF(", "IF()", ["Missing closing )"]],
    ["(1", "1", ["Missing closing )"]],
    ["()", "<>", ["Expected a value inside the parentheses"]],
    ["(1, 2)", "<1 2>", ["Unexpected , outside a function"]],
    ["1) + 2", "(<1> + 2)", ["Unexpected )"]],
    ["1, 2", "<1 2>", ["Unexpected ,"]],
    ['"abc', '"abc"', ["Missing closing quote"]],
    ["{Created", "Created", ["Missing closing }"]],
    ["a == 1", "(a = 1)", ["Use = to compare, not =="]],
    ["a <> 1", "(a != 1)", ["Use != for not equal, not <>"]],
    ["a && b", "<a b>", ["Use AND(a, b) instead of &&"]],
    ["a || b", "<a b>", ["Use OR(a, b) instead of ||"]],
    ["!a", "<a>", ["Use NOT(a) instead of !"]],
    ["a #", "<a>", ["Unexpected #"]],
    ["#", "<>", ["Unexpected #"]],
  ])("recovers from %s", (text, expected, errors) => {
    expect(tree(text)).toBe(expected)
    expect(messages(text)).toEqual(errors)
  })

  it("keeps parsing after an error early in the line", () => {
    const { errors } = analyzeFormula("1 + * 2 + missing", SCHEMA)
    expect(errors.map(({ message }) => message)).toEqual([
      "Expected a value before *",
      "Unknown field missing",
    ])
  })

  it.each(["(", "-", "!", "ABS("])(
    "stops at a nesting limit instead of overflowing on repeated %s",
    (text) => {
      expect(messages(text.repeat(50_000))).toContain(
        "This formula is nested too deeply"
      )
    }
  )

  it("checks a very long flat formula without overflowing", () => {
    const text = Array.from({ length: 50_000 }, () => "1").join("+")
    expect(typeOf(text)).toBe("number")
  })
})

describe("analyzeFormula", () => {
  it.each([
    ['IF(plan = "pro", seats * 12, 0)', "number"],
    ["if(active, 1)", "number"],
    ["created_at + 30", "date"],
    ["30 + created_at", "date"],
    ["created_at - 30", "date"],
    ["TODAY() - created_at", "number"],
    ['UPPER(plan) & "!"', "string"],
    ['TEXT(seats) & " seats"', "string"],
    ["-seats", "number"],
    ["active != TRUE", "boolean"],
    ["plan < plan", "boolean"],
    ["ROUND(seats / 3, 2) % 2", "number"],
    ["{Renewal date} > created_at", "boolean"],
    ["", "unknown"],
  ])("types %s as %s", (text, expected) => {
    expect(typeOf(text)).toBe(expected)
  })

  it.each([
    ["seats + plan", "seats + plan", "Cannot add number and string"],
    ["seats - plan", "seats - plan", "Cannot subtract string from number"],
    ["seats * plan", "seats * plan", "Cannot multiply number by string"],
    ["plan / 2", "plan / 2", "Cannot divide string by number"],
    ["plan % 2", "plan % 2", "Cannot take the remainder of string by number"],
    ["plan & seats", "plan & seats", "Cannot join string and number"],
    ["plan = 1", "plan = 1", "Cannot compare string with number"],
    ["active < active", "active < active", "Cannot order boolean values"],
    ["-plan", "-plan", "Cannot negate a string"],
    ["+plan", "+plan", "Cannot use + on a string"],
    ["Seats", "Seats", "Unknown field Seats, did you mean seats?"],
    ["nope", "nope", "Unknown field nope"],
    ["{}", "{}", "Expected a field name"],
    ["round", "round", "round is a function, add parentheses"],
    ["NOPE(1)", "NOPE", "Unknown function NOPE"],
    ["ABS()", "ABS", "ABS takes 1 argument, got 0"],
    ["TODAY(1)", "TODAY", "TODAY takes 0 arguments, got 1"],
    ["IF(active)", "IF", "IF takes at least 2 arguments, got 1"],
    ['ROUND(1, 2, "x")', "ROUND", "ROUND takes at most 2 arguments, got 3"],
    ["MIN()", "MIN", "MIN takes at least 1 argument, got 0"],
    ["MIN(1, 2, plan)", "plan", "MIN expects a number for value, got a string"],
    [
      "IF(active, 1, plan)",
      "IF(active, 1, plan)",
      "IF needs the same type in both branches, got number and string",
    ],
  ])("reports %s", (text, range, message) => {
    expect(underlined(text)).toEqual([[range, message]])
  })

  it("does not cascade one mistake into more errors", () => {
    expect(underlined("ABS((seats + plan) * 2 - 1) = 4")).toEqual([
      ["(seats + plan)", "Cannot add number and string"],
    ])
    expect(
      underlined("IF(active, nope, 1) + IF(active, 1, nope)")
    ).toHaveLength(2)
  })

  it("compares the result with the expected type", () => {
    expect(underlined("plan", "number")).toEqual([
      ["plan", "Expected a number, got a string"],
    ])
    expect(underlined("seats", "number")).toEqual([])
    expect(underlined("nope", "number")).toHaveLength(1)
    expect(checkFormula(null, SCHEMA, "number")).toEqual({
      type: "unknown",
      errors: [],
    })
  })

  it("treats field names like constructor as unknown", () => {
    expect(underlined("constructor + __proto__")).toHaveLength(2)
    expect(underlined("toString()")).toEqual([
      ["toString", "Unknown function toString"],
    ])
  })

  it("orders errors by position", () => {
    expect(underlined("nope + * 2").map(([range]) => range)).toEqual([
      "nope",
      "*",
    ])
  })
})

describe("suggestFormula", () => {
  it("offers fields and functions where a value goes", () => {
    const kinds = suggest("seats * |").map(({ kind }) => kind)
    expect(kinds.slice(0, 5)).toEqual(Array(5).fill("field"))
    expect(kinds.slice(5)).toEqual(
      Array(defaultFunctions.length).fill("function")
    )
  })

  it("ranks prefix matches first and searches labels", () => {
    expect(suggest("a|").map(({ label }) => label)).toEqual([
      "active",
      "seats",
      "plan",
      "created_at",
      "Renews",
      "ABS",
      "AND",
      "CONTAINS",
      "DATE",
      "MAX",
      "TODAY",
    ])
    expect(suggest("renews|").map(({ insert }) => insert)).toEqual([
      "{Renewal date}",
    ])
  })

  it("offers operators that fit the field after a value", () => {
    expect(suggest("active |").map(({ label }) => label)).toEqual(["=", "!="])
    expect(suggest("{Renewal date} |")[0]!.label).toBe("+")
    expect(suggest("(seats) |")).toHaveLength(12)
  })

  it("offers enum values in a comparison, before the fields", () => {
    expect(
      suggest("plan = |")
        .slice(0, 4)
        .map(({ insert }) => insert)
    ).toEqual(['"free"', '"pro"', '"enterprise"', "seats"])
    expect(suggest('IF({plan} != "p|", 1)').map(({ label }) => label)).toEqual([
      "pro",
      "enterprise",
    ])
    expect(suggest('plan & "p|"')).toEqual([])
    expect(suggest('seats = "p|"')).toEqual([])
    expect(suggest("= |")[0]!.kind).toBe("field")
  })

  it("stays quiet inside numbers and on a name after a value", () => {
    expect(suggest("12|34")).toEqual([])
    expect(suggest("seats pl|")).toEqual([])
  })

  it("only offers fields inside braces", () => {
    expect(suggest("{re|").map(({ label }) => label)).toEqual([
      "Renews",
      "created_at",
    ])
  })

  it.each([
    ["se| + 1", "seats", "seats| + 1"],
    ["pl|an", "plan", "plan|"],
    ["IF(ab|", "ABS", "IF(ABS(|)"],
    ["ab|(1)", "ABS", "ABS(|1)"],
    ["tod|", "TODAY", "TODAY()|"],
    ["{ren|}", "Renews", "{Renewal date}|"],
    ["{ren| + 1", "Renews", "{Renewal date}| + 1"],
    ['plan = "p|"', "pro", 'plan = "pro"|'],
    ['plan = "p|r"', "pro", 'plan = "pro"|'],
    ['IF(plan = "p|, "x", 1)', "pro", 'IF(plan = "pro"|, "x", 1)'],
    ["{Ren|ewal date}", "Renews", "{Renewal date}|"],
    ["seats|", "seats", "seats|"],
    ["(seats)|", "*", "(seats) * |"],
    ["seats | 2", "*", "seats * |2"],
    ["seats |\n+ 2", "*", "seats * |\n+ 2"],
    ["{Ren|ewal dat}", "Renews", "{Renewal date}|"],
    ["{Ren|ewal (dat}", "Renews", "{Renewal date}|"],
    ["{Ren| + {seats}", "Renews", "{Renewal date}| + {seats}"],
    ['plan = "p|ro tier"', "pro", 'plan = "pro"|'],
    ['plan = "p|ro, tier"', "pro", 'plan = "pro"|'],
    ['plan = "p|ro, tier"\n& "x', "pro", 'plan = "pro"|\n& "x'],
    ["ab| (1)", "ABS", "ABS (|1)"],
    ["tod|  ()", "TODAY", "TODAY  (|)"],
  ])("turns %s into the right text and caret", (marked, label, expected) => {
    expect(accept(marked, label)).toBe(expected)
  })
})

describe("findSignature", () => {
  function signature(marked: string, functions = defaultFunctions) {
    const { text, caret } = at(marked)
    const found = findSignature(text, caret, functions)
    return found && `${found.definition.name} ${found.activeParam}`
  }

  it.each([
    ["IF(|", "IF 0"],
    ["if(active, |", "IF 1"],
    ["IF(ABS(1), |", "IF 1"],
    ["IF(ABS(1|), 2)", "ABS 0"],
    ["IF((1, 2|", "IF 0"],
    ["MIN(1, 2, 3|", "MIN 0"],
    ['IF("a,b"|', "IF 0"],
    ["TODAY(|)", "TODAY 0"],
    ["IF(1)|", null],
    ["|IF(1)", null],
    ["NOPE(|", null],
    [", |) 1", null],
  ])("reads %s", (marked, expected) => {
    expect(signature(marked)).toBe(expected)
  })

  it("marks optional and repeating parameters", () => {
    expect(formatParam({ name: "a", type: "any" })).toBe("a")
    expect(formatParam({ name: "a", type: "any", rest: true })).toBe("a, ...")
    expect(formatParam({ name: "a", type: "any", optional: true })).toBe("[a]")
  })
})

describe("custom functions", () => {
  const between: FormulaFunction = {
    name: "firstOf",
    params: [{ name: "value", type: "any", rest: true }],
    returns: ([first = "unknown"]) => first,
  }
  const schema = { fields: FIELDS, functions: [between] }

  it("infers the return type from the arguments", () => {
    expect(analyzeFormula("FIRSTOF(plan, 1)", schema)).toMatchObject({
      type: "string",
      errors: [],
    })
  })

  it("falls back to a generic description", () => {
    expect(suggestFormula("fir", 3, schema)).toMatchObject([
      { label: "firstOf", detail: "function", insert: "firstOf()" },
    ])
  })
})

describe("formatting", () => {
  it("braces names that would not parse on their own", () => {
    expect(["seats", "Created at", "true", "2x"].map(formatFieldName)).toEqual([
      "seats",
      "{Created at}",
      "{true}",
      "{2x}",
    ])
  })

  it("round-trips strings", () => {
    const value = 'say "hi" \\ \n\t'
    expect(parseFormula(formatFormulaString(value)).ast).toMatchObject({
      value,
    })
  })
})

describe("editFormulaPair", () => {
  function press(marked: string, key: string) {
    const start = marked.indexOf("|")
    const text = marked.replaceAll("|", "")
    const end = Math.max(start, marked.lastIndexOf("|") - 1)
    const edit = editFormulaPair(text, { start, end }, key)
    if (!edit) return null
    const next = text.slice(0, edit.start) + edit.insert + text.slice(edit.end)
    return `${next.slice(0, edit.caret)}|${next.slice(edit.caret)}`
  }

  it.each([
    ["IF|", "(", "IF(|)"],
    ["(|)", "(", "((|))"],
    ["|", '"', '"|"'],
    ["|", "{", "{|}"],
    ["|seats|", "(", "(seats)|"],
    ["|seats|", '"', null],
    ["|seats", "(", null],
    ['"a|"', "(", null],
    ["|", "x", null],
    ["ABS(1|)", ")", "ABS(1)|"],
    ["((1|)", ")", null],
    ['"a|"', '"', '"a"|'],
    ['"a|', '"', null],
    ['"a|)"', ")", null],
    ["{a|}", "}", "{a}|"],
    ["1|", ")", null],
    ["(|)", "Backspace", "|"],
    ["((|)", "Backspace", null],
    ['"|"', "Backspace", "|"],
    ['"(|)"', "Backspace", null],
    ["(1|)", "Backspace", null],
    ["|", "Backspace", null],
  ])("%s then %s", (marked, key, expected) => {
    expect(press(marked, key)).toBe(expected)
  })
})

describe("findMatchingBrackets", () => {
  it.each([
    ["|(1)", [0, 2]],
    ["(|1)", [0, 2]],
    ["(1)|", [0, 2]],
    ["((1)|)", [1, 3]],
    ["(1|", null],
    ["1)|", null],
    ['"("|', null],
  ])("matches %s", (marked, expected) => {
    const { text, caret } = at(marked)
    expect(findMatchingBrackets(text, caret)).toEqual(expected)
  })
})

describe("segmentFormula", () => {
  it("covers the text without gaps and names each part", () => {
    const text = "IF(TRUE, {a b}, #) "
    const segments = segmentFormula(text, [], [2, 17])

    expect(segments.map((segment) => segment.text).join("")).toBe(text)
    expect(
      segments.filter((segment) => segment.text.trim()).map(({ kind }) => kind)
    ).toEqual([
      "function",
      "bracket",
      "boolean",
      "operator",
      "field",
      "operator",
      "plain",
      "bracket",
    ])
    expect(
      segments.filter((segment) => segment.isMatchedBracket).map((s) => s.start)
    ).toEqual([2, 17])
  })

  it("puts the narrowest error on top where errors overlap", () => {
    const segments = segmentFormula(
      "a + b",
      [
        { start: 0, end: 5, message: "wide" },
        { start: 4, end: 5, message: "narrow" },
      ],
      null
    )
    expect(segments.map(({ errorIndex }) => errorIndex)).toEqual([
      0, 0, 0, 0, 1,
    ])
  })
})

describe("scale", () => {
  it("reparses a 2,000-character formula within one frame", () => {
    const unit = 'IF(plan = "pro", ROUND(seats * 12.5, 2), 0) + '
    const text = `${unit.repeat(Math.ceil(2000 / unit.length))}1`
    const durations = Array.from({ length: 30 }, () => {
      const startedAt = performance.now()
      const { errors } = analyzeFormula(text, SCHEMA, "number")
      segmentFormula(text, errors, findMatchingBrackets(text, 3))
      suggestFormula(text, text.length, SCHEMA)
      findSignature(text, text.length, defaultFunctions)
      expect(errors).toEqual([])
      return performance.now() - startedAt
    }).sort((a, b) => a - b)
    const median = durations[15]!
    expect(median).toBeLessThan(16)
  })
})
