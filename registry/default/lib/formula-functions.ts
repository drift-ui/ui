import type {
  FormulaFunction,
  FormulaType,
} from "@/registry/default/lib/formula-input-utils"

function returnOfIf([, whenTrue = "unknown", whenFalse]: FormulaType[]) {
  if (whenFalse === undefined || whenFalse === "unknown") return whenTrue
  if (whenTrue === "unknown" || whenTrue === whenFalse) return whenFalse
  return {
    error: `IF needs the same type in both branches, got ${whenTrue} and ${whenFalse}`,
  }
}

export const defaultFunctions: FormulaFunction[] = [
  {
    name: "ABS",
    description: "Distance from zero",
    params: [{ name: "value", type: "number" }],
    returns: "number",
  },
  {
    name: "AND",
    description: "True when every condition is true",
    params: [{ name: "condition", type: "boolean", rest: true }],
    returns: "boolean",
  },
  {
    name: "CONTAINS",
    description: "Whether text includes a search string",
    params: [
      { name: "text", type: "string" },
      { name: "search", type: "string" },
    ],
    returns: "boolean",
  },
  {
    name: "DATE",
    description: 'A date from text like "2026-12-22"',
    params: [{ name: "text", type: "string" }],
    returns: "date",
  },
  {
    name: "IF",
    description: "One value when a condition is true, another when it is not",
    params: [
      { name: "condition", type: "boolean" },
      { name: "then", type: "any" },
      { name: "else", type: "any", optional: true },
    ],
    returns: returnOfIf,
  },
  {
    name: "LEN",
    description: "Number of characters",
    params: [{ name: "text", type: "string" }],
    returns: "number",
  },
  {
    name: "LOWER",
    description: "Text in lower case",
    params: [{ name: "text", type: "string" }],
    returns: "string",
  },
  {
    name: "MAX",
    description: "Largest number",
    params: [{ name: "value", type: "number", rest: true }],
    returns: "number",
  },
  {
    name: "MIN",
    description: "Smallest number",
    params: [{ name: "value", type: "number", rest: true }],
    returns: "number",
  },
  {
    name: "NOT",
    description: "Opposite of a condition",
    params: [{ name: "condition", type: "boolean" }],
    returns: "boolean",
  },
  {
    name: "OR",
    description: "True when any condition is true",
    params: [{ name: "condition", type: "boolean", rest: true }],
    returns: "boolean",
  },
  {
    name: "ROUND",
    description: "Rounds to a number of decimal places",
    params: [
      { name: "value", type: "number" },
      { name: "places", type: "number", optional: true },
    ],
    returns: "number",
  },
  {
    name: "SUM",
    description: "Total of the numbers",
    params: [{ name: "value", type: "number", rest: true }],
    returns: "number",
  },
  {
    name: "TEXT",
    description: "Turns a value into text",
    params: [{ name: "value", type: "any" }],
    returns: "string",
  },
  {
    name: "TODAY",
    description: "The current date",
    params: [],
    returns: "date",
  },
  {
    name: "UPPER",
    description: "Text in upper case",
    params: [{ name: "text", type: "string" }],
    returns: "string",
  },
]
