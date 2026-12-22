export type FormulaValueType = "number" | "string" | "boolean" | "date"

export type FormulaType = FormulaValueType | "unknown"

export type FormulaField = {
  name: string
  type: FormulaValueType
  label?: string
  values?: string[]
}

export type FormulaParam = {
  name: string
  type: FormulaValueType | "any"
  optional?: boolean
  rest?: boolean
}

export type FormulaReturn = FormulaType | { error: string }

export type FormulaFunction = {
  name: string
  description?: string
  params: FormulaParam[]
  returns: FormulaValueType | ((argumentTypes: FormulaType[]) => FormulaReturn)
}

export type FormulaBinaryOperator =
  "=" | "!=" | "<" | "<=" | ">" | ">=" | "&" | "+" | "-" | "*" | "/" | "%"

type NodeRange = { start: number; end: number }

export type FormulaNode = NodeRange &
  (
    | { kind: "number"; value: number }
    | { kind: "string"; value: string }
    | { kind: "boolean"; value: boolean }
    | { kind: "field"; name: string }
    | { kind: "call"; name: string; nameEnd: number; args: FormulaNode[] }
    | { kind: "unary"; operator: "+" | "-"; operand: FormulaNode }
    | {
        kind: "binary"
        operator: FormulaBinaryOperator
        left: FormulaNode
        right: FormulaNode
      }
    | { kind: "error"; parts: FormulaNode[] }
  )

export type FormulaError = NodeRange & { message: string }

export type FormulaTokenKind =
  | "number"
  | "string"
  | "name"
  | "field"
  | "operator"
  | "open"
  | "close"
  | "comma"
  | "invalid"

export type FormulaToken = NodeRange & {
  kind: FormulaTokenKind
  text: string
  isUnterminated?: boolean
}

export type FormulaSchema = {
  fields: FormulaField[]
  functions: FormulaFunction[]
}

export type FormulaAnalysis = {
  ast: FormulaNode | null
  errors: FormulaError[]
  type: FormulaType
}

export type FormulaSuggestion = NodeRange & {
  kind: "field" | "function" | "operator" | "value"
  label: string
  detail: string
  insert: string
  caret: number
}

export type FormulaSignature = {
  definition: FormulaFunction
  activeParam: number
  start: number
}

const MAX_NESTING = 200
const MAX_SUGGESTIONS = 50

const NUMBER = /(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/y
const NAME = /[\p{L}_$][\p{L}\p{M}\p{N}_$.]*/uy
const WHOLE_NAME = /^[\p{L}_$][\p{L}\p{M}\p{N}_$.]*$/u
const WORDS_REST = /^[\p{L}\p{M}\p{N}_\s-]*$/u
const OPERATOR = /==|<>|!=|<=|>=|[=<>&+\-*/%]/y
const FOREIGN_OPERATOR = /&&|\|\||[!|^]/y
export const BOOLEAN_NAME = /^(?:true|false)$/i
const ESCAPES: Record<string, string> = { n: "\n", t: "\t" }

const PRECEDENCE: Record<FormulaBinaryOperator, number> = {
  "=": 1,
  "!=": 1,
  "<": 1,
  "<=": 1,
  ">": 1,
  ">=": 1,
  "&": 2,
  "+": 3,
  "-": 3,
  "*": 4,
  "/": 4,
  "%": 4,
}

const OPERATOR_DETAILS: Record<FormulaBinaryOperator, string> = {
  "+": "Add",
  "-": "Subtract",
  "*": "Multiply",
  "/": "Divide",
  "%": "Remainder",
  "&": "Join text",
  "=": "Equal to",
  "!=": "Not equal to",
  "<": "Less than",
  "<=": "At most",
  ">": "Greater than",
  ">=": "At least",
}

const OPERATORS_BY_TYPE: Record<FormulaType, FormulaBinaryOperator[]> = {
  number: ["+", "-", "*", "/", "%", "=", "!=", "<", "<=", ">", ">="],
  string: ["=", "!=", "&", "<", "<=", ">", ">="],
  date: ["+", "-", "=", "!=", "<", "<=", ">", ">="],
  boolean: ["=", "!="],
  unknown: ["+", "-", "*", "/", "%", "&", "=", "!=", "<", "<=", ">", ">="],
}

const ALIASES: Record<
  string,
  { operator: FormulaBinaryOperator; hint: string }
> = {
  "==": { operator: "=", hint: "Use = to compare, not ==" },
  "<>": { operator: "!=", hint: "Use != for not equal, not <>" },
}

const FOREIGN_HINTS: Record<string, string> = {
  "&&": "Use AND(a, b) instead of &&",
  "||": "Use OR(a, b) instead of ||",
  "!": "Use NOT(a) instead of !",
}

function matchAt(pattern: RegExp, text: string, index: number) {
  pattern.lastIndex = index
  return pattern.exec(text)?.[0]
}

function readDelimited(text: string, start: number, close: string) {
  let index = start + 1
  while (index < text.length && text[index] !== "\n") {
    if (text[index] === close) return { end: index + 1, isUnterminated: false }
    const isEscape = text[index] === "\\" && close !== "}"
    index += isEscape && index + 1 < text.length ? 2 : 1
  }
  return { end: index, isUnterminated: true }
}

function readToken(text: string, start: number): FormulaToken {
  function token(kind: FormulaTokenKind, length: number): FormulaToken {
    const end = start + length
    return { kind, start, end, text: text.slice(start, end) }
  }

  const char = text.charAt(start)
  switch (char) {
    case "(":
      return token("open", 1)
    case ")":
      return token("close", 1)
    case ",":
      return token("comma", 1)
    case '"':
    case "'":
    case "{": {
      const { end, isUnterminated } = readDelimited(
        text,
        start,
        char === "{" ? "}" : char
      )
      return {
        ...token(char === "{" ? "field" : "string", end - start),
        isUnterminated,
      }
    }
  }
  const number = matchAt(NUMBER, text, start)
  if (number) return token("number", number.length)
  const name = matchAt(NAME, text, start)
  if (name) return token("name", name.length)
  const foreign = text.startsWith("!=", start)
    ? undefined
    : matchAt(FOREIGN_OPERATOR, text, start)
  if (foreign) return token("invalid", foreign.length)
  const operator = matchAt(OPERATOR, text, start)
  if (operator) return token("operator", operator.length)
  return token("invalid", String.fromCodePoint(text.codePointAt(start)!).length)
}

export function tokenizeFormula(text: string): FormulaToken[] {
  const tokens: FormulaToken[] = []
  let index = 0
  while (index < text.length) {
    if (/\s/.test(text.charAt(index))) {
      index++
      continue
    }
    const token = readToken(text, index)
    tokens.push(token)
    index = token.end
  }
  return tokens
}

function innerText(token: FormulaToken) {
  return token.text.slice(1, token.isUnterminated ? undefined : -1)
}

function readString(token: FormulaToken) {
  return innerText(token).replace(
    /\\([\s\S])/g,
    (_, escaped: string) => ESCAPES[escaped] ?? escaped
  )
}

function losesPrecision(text: string, value: number) {
  const isScientific = /e/i.test(text)
  return (
    value === Infinity || (!isScientific && value > Number.MAX_SAFE_INTEGER)
  )
}

function describeInvalid(token: FormulaToken) {
  return FOREIGN_HINTS[token.text] ?? `Unexpected ${token.text}`
}

function errorNode(parts: FormulaNode[], range: NodeRange): FormulaNode {
  return { kind: "error", parts, start: range.start, end: range.end }
}

function parseTokens(tokens: FormulaToken[]) {
  const errors: FormulaError[] = []
  let position = 0
  let nesting = 0

  function report({ start, end }: NodeRange, message: string) {
    errors.push({ start, end, message })
  }

  function reportMissingOperand() {
    const token = tokens[position]
    if (token) {
      report(token, `Expected a value before ${token.text}`)
      return errorNode([], { start: token.start, end: token.start })
    }
    const last = tokens[position - 1]!
    report(last, `Expected a value after ${last.text}`)
    return errorNode([], { start: last.end, end: last.end })
  }

  function parseList(open: FormulaToken) {
    const items: FormulaNode[] = []
    const commas: FormulaToken[] = []
    if (tokens[position]?.kind === "close") {
      return { items, commas, end: tokens[position++]!.end }
    }
    if (position === tokens.length) {
      report(open, "Missing closing )")
      return { items, commas, end: open.end }
    }
    while (true) {
      items.push(parseExpression(0))
      const next = tokens[position]
      if (!next) {
        report(open, "Missing closing )")
        return { items, commas, end: tokens[position - 1]!.end }
      }
      position++
      if (next.kind === "close") return { items, commas, end: next.end }
      commas.push(next)
    }
  }

  function parseGroup(open: FormulaToken): FormulaNode {
    const { items, commas, end } = parseList(open)
    const range = { start: open.start, end }
    const [only] = items
    if (!only) {
      report(range, "Expected a value inside the parentheses")
      return errorNode([], range)
    }
    if (commas[0]) {
      report(commas[0], "Unexpected , outside a function")
      return errorNode(items, range)
    }
    return { ...only, ...range }
  }

  function parseName(token: FormulaToken): FormulaNode {
    const { start, end, text } = token
    const open = tokens[position]
    if (open?.kind === "open") {
      position++
      const list = parseList(open)
      return {
        kind: "call",
        name: text,
        nameEnd: end,
        args: list.items,
        start,
        end: list.end,
      }
    }
    if (BOOLEAN_NAME.test(text)) {
      return {
        kind: "boolean",
        value: text.toLowerCase() === "true",
        start,
        end,
      }
    }
    return { kind: "field", name: text, start, end }
  }

  function parsePrefix(): FormulaNode {
    const token = tokens[position]
    if (!token || token.kind === "close" || token.kind === "comma") {
      return reportMissingOperand()
    }
    if (nesting >= MAX_NESTING) {
      report(token, "This formula is nested too deeply")
      position = tokens.length
      return errorNode([], token)
    }
    const { start, end } = token
    switch (token.kind) {
      case "operator": {
        if (token.text !== "-" && token.text !== "+") {
          return reportMissingOperand()
        }
        position++
        nesting++
        const operand = parsePrefix()
        nesting--
        return {
          kind: "unary",
          operator: token.text,
          operand,
          start,
          end: operand.end,
        }
      }
      case "invalid": {
        report(token, describeInvalid(token))
        position++
        if (position === tokens.length) return errorNode([], token)
        nesting++
        const operand = parsePrefix()
        nesting--
        return errorNode([operand], { start, end: operand.end })
      }
      case "open": {
        position++
        nesting++
        const group = parseGroup(token)
        nesting--
        return group
      }
      case "name": {
        position++
        nesting++
        const node = parseName(token)
        nesting--
        return node
      }
      case "number": {
        position++
        const value = Number(token.text)
        if (losesPrecision(token.text, value)) {
          report(token, "This number is too large to store exactly")
          return errorNode([], token)
        }
        return { kind: "number", value, start, end }
      }
      case "string":
        position++
        if (token.isUnterminated) report(token, "Missing closing quote")
        return { kind: "string", value: readString(token), start, end }
      case "field":
        position++
        if (token.isUnterminated) report(token, "Missing closing }")
        return { kind: "field", name: innerText(token).trim(), start, end }
    }
  }

  function joinParts(left: FormulaNode, right: FormulaNode): FormulaNode {
    if (left.kind !== "error") {
      return errorNode([left, right], { start: left.start, end: right.end })
    }
    left.parts.push(right)
    left.end = right.end
    return left
  }

  function parseInfix(start: FormulaNode, minPrecedence: number): FormulaNode {
    let left = start
    while (true) {
      const token = tokens[position]
      if (!token || token.kind === "close" || token.kind === "comma") {
        return left
      }
      if (token.kind !== "operator") {
        if (minPrecedence > 0) return left
        if (token.kind === "invalid") {
          report(token, describeInvalid(token))
          position++
          if (position === tokens.length) return errorNode([left], left)
        } else if (left.kind !== "error") {
          report(token, `Expected an operator before ${token.text}`)
        }
        left = joinParts(left, parseExpression(1))
        continue
      }
      const alias = ALIASES[token.text]
      const operator = alias?.operator ?? (token.text as FormulaBinaryOperator)
      const precedence = PRECEDENCE[operator]
      if (precedence < minPrecedence) return left
      if (alias) report(token, alias.hint)
      position++
      const right = parseExpression(precedence + 1)
      left = {
        kind: "binary",
        operator,
        left,
        right,
        start: left.start,
        end: right.end,
      }
    }
  }

  function parseExpression(minPrecedence: number) {
    return parseInfix(parsePrefix(), minPrecedence)
  }

  if (tokens.length === 0) return { ast: null, errors }
  let ast = parseExpression(0)
  while (position < tokens.length) {
    const stray = tokens[position++]!
    report(stray, `Unexpected ${stray.text}`)
    ast = parseInfix(errorNode([ast], { start: ast.start, end: stray.end }), 0)
  }
  return { ast, errors }
}

export function parseFormula(text: string): {
  ast: FormulaNode | null
  errors: FormulaError[]
} {
  return parseTokens(tokenizeFormula(text))
}

function indexSchema({ fields, functions }: FormulaSchema) {
  return {
    fields: new Map(fields.map((field) => [field.name, field])),
    fieldsByFold: new Map(
      fields.map((field) => [field.name.toLowerCase(), field])
    ),
    functions: new Map(
      functions.map((definition) => [definition.name.toUpperCase(), definition])
    ),
  }
}

type SchemaIndex = ReturnType<typeof indexSchema>

function describeType(type: FormulaValueType) {
  return `a ${type}`
}

function describeMismatch(
  operator: FormulaBinaryOperator,
  left: FormulaValueType,
  right: FormulaValueType
) {
  switch (operator) {
    case "+":
      return `Cannot add ${left} and ${right}`
    case "-":
      return `Cannot subtract ${right} from ${left}`
    case "*":
      return `Cannot multiply ${left} by ${right}`
    case "/":
      return `Cannot divide ${left} by ${right}`
    case "%":
      return `Cannot take the remainder of ${left} by ${right}`
    case "&":
      return `Cannot join ${left} and ${right}`
    default:
      return left === right
        ? `Cannot order ${left} values`
        : `Cannot compare ${left} with ${right}`
  }
}

function resultOfBinary(
  operator: FormulaBinaryOperator,
  left: FormulaValueType,
  right: FormulaValueType
): FormulaValueType | null {
  const areNumbers = left === "number" && right === "number"
  switch (operator) {
    case "+":
      if (left === "date" && right === "number") return "date"
      if (left === "number" && right === "date") return "date"
      return areNumbers ? "number" : null
    case "-":
      if (left === "date" && right === "number") return "date"
      if (left === "date" && right === "date") return "number"
      return areNumbers ? "number" : null
    case "*":
    case "/":
    case "%":
      return areNumbers ? "number" : null
    case "&":
      return left === "string" && right === "string" ? "string" : null
    case "=":
    case "!=":
      return left === right ? "boolean" : null
    default:
      return left === right && left !== "boolean" ? "boolean" : null
  }
}

function typeWhenOperandUnknown(operator: FormulaBinaryOperator): FormulaType {
  if (PRECEDENCE[operator] === PRECEDENCE["="]) return "boolean"
  if (operator === "&") return "string"
  return PRECEDENCE[operator] === PRECEDENCE["*"] ? "number" : "unknown"
}

function plural(count: number, noun: string) {
  return `${count} ${noun}${count === 1 ? "" : "s"}`
}

function checkNode(
  root: FormulaNode,
  index: SchemaIndex,
  errors: FormulaError[]
): FormulaType {
  function report({ start, end }: NodeRange, message: string): "unknown" {
    errors.push({ start, end, message })
    return "unknown"
  }

  function checkField(node: FormulaNode & { kind: "field" }): FormulaType {
    const field = index.fields.get(node.name)
    if (field) return field.type
    if (!node.name) return report(node, "Expected a field name")
    if (index.functions.has(node.name.toUpperCase())) {
      return report(node, `${node.name} is a function, add parentheses`)
    }
    const similar = index.fieldsByFold.get(node.name.toLowerCase())
    return report(
      node,
      similar
        ? `Unknown field ${node.name}, did you mean ${similar.name}?`
        : `Unknown field ${node.name}`
    )
  }

  function checkCount(
    node: FormulaNode & { kind: "call" },
    { name, params }: FormulaFunction
  ) {
    const required = params.filter((param) => !param.optional).length
    const maximum = params.at(-1)?.rest ? Infinity : params.length
    const count = node.args.length
    if (count >= required && count <= maximum) return true
    const bound = count < required ? required : maximum
    const limit =
      required === maximum ? "" : count < required ? "at least " : "at most "
    report(
      { start: node.start, end: node.nameEnd },
      `${name} takes ${limit}${plural(bound, "argument")}, got ${count}`
    )
    return false
  }

  function checkCall(node: FormulaNode & { kind: "call" }): FormulaType {
    const types = node.args.map(check)
    const definition = index.functions.get(node.name.toUpperCase())
    if (!definition) {
      return report(
        { start: node.start, end: node.nameEnd },
        `Unknown function ${node.name}`
      )
    }
    const hasValidCount = checkCount(node, definition)
    node.args.forEach((argument, position) => {
      const last = definition.params.at(-1)
      const param =
        definition.params[position] ?? (last?.rest ? last : undefined)
      const actual = types[position]!
      if (!param || param.type === "any" || actual === "unknown") return
      if (actual === param.type) return
      report(
        argument,
        `${definition.name} expects ${describeType(param.type)} for ${param.name}, got ${describeType(actual)}`
      )
    })
    if (typeof definition.returns !== "function") return definition.returns
    if (!hasValidCount) return "unknown"
    const returned = definition.returns(types)
    return typeof returned === "string"
      ? returned
      : report(node, returned.error)
  }

  function checkUnary(node: FormulaNode & { kind: "unary" }): FormulaType {
    const type = check(node.operand)
    if (type === "number" || type === "unknown") return "number"
    return report(
      node,
      node.operator === "-"
        ? `Cannot negate a ${type}`
        : `Cannot use + on a ${type}`
    )
  }

  function checkBinary(node: FormulaNode & { kind: "binary" }): FormulaType {
    const chain = [node]
    let first = node.left
    while (first.kind === "binary") {
      chain.push(first)
      first = first.left
    }
    let type = check(first)
    for (const { operator, right, start, end } of chain.reverse()) {
      const rightType = check(right)
      if (type === "unknown" || rightType === "unknown") {
        type = typeWhenOperandUnknown(operator)
        continue
      }
      type =
        resultOfBinary(operator, type, rightType) ??
        report({ start, end }, describeMismatch(operator, type, rightType))
    }
    return type
  }

  function check(node: FormulaNode): FormulaType {
    switch (node.kind) {
      case "number":
      case "string":
      case "boolean":
        return node.kind
      case "field":
        return checkField(node)
      case "call":
        return checkCall(node)
      case "unary":
        return checkUnary(node)
      case "binary":
        return checkBinary(node)
      case "error":
        node.parts.forEach(check)
        return "unknown"
    }
  }

  return check(root)
}

export function checkFormula(
  ast: FormulaNode | null,
  schema: FormulaSchema,
  expectedType?: FormulaValueType
): { type: FormulaType; errors: FormulaError[] } {
  if (!ast) return { type: "unknown", errors: [] }
  const errors: FormulaError[] = []
  const type = checkNode(ast, indexSchema(schema), errors)
  if (expectedType && type !== "unknown" && type !== expectedType) {
    errors.push({
      start: ast.start,
      end: ast.end,
      message: `Expected ${describeType(expectedType)}, got ${describeType(type)}`,
    })
  }
  return { type, errors }
}

export function analyzeFormula(
  text: string,
  schema: FormulaSchema,
  expectedType?: FormulaValueType
): FormulaAnalysis {
  const { ast, errors } = parseFormula(text)
  const checked = checkFormula(ast, schema, expectedType)
  return {
    ast,
    type: checked.type,
    errors: [...errors, ...checked.errors].sort(
      (first, second) => first.start - second.start
    ),
  }
}

export function isInsideText(token: FormulaToken, caret: number) {
  if (token.kind !== "string" && token.kind !== "field") return false
  return (
    token.start < caret &&
    (token.isUnterminated ? caret <= token.end : caret < token.end)
  )
}

export function findSignature(
  text: string,
  caret: number,
  functions: FormulaFunction[]
): FormulaSignature | null {
  const tokens = tokenizeFormula(text)
  const stack: { name: string; start: number; commas: number }[] = []
  for (const [position, token] of tokens.entries()) {
    if (token.end > caret) break
    switch (token.kind) {
      case "open": {
        const previous = tokens[position - 1]
        const name = previous?.kind === "name" ? previous.text : ""
        stack.push({ name, start: token.start, commas: 0 })
        break
      }
      case "close":
        stack.pop()
        break
      case "comma": {
        const current = stack.at(-1)
        if (current) current.commas++
        break
      }
    }
  }
  for (const { name, start, commas } of stack.reverse()) {
    const definition = functions.find(
      (candidate) => candidate.name.toUpperCase() === name.toUpperCase()
    )
    if (!definition) continue
    const last = definition.params.length - 1
    const activeParam = definition.params[last]?.rest
      ? Math.min(commas, last)
      : commas
    return { definition, activeParam, start }
  }
  return null
}

export function formatParam({ name, optional, rest }: FormulaParam) {
  const label = rest ? `${name}, ...` : name
  return optional ? `[${label}]` : label
}

function foldText(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
}

function rankMatches<Item>(
  items: Item[],
  query: string,
  textsOf: (item: Item) => string[]
) {
  const needle = foldText(query)
  const starting: Item[] = []
  const containing: Item[] = []
  for (const item of items) {
    const texts = textsOf(item).map(foldText)
    if (texts.some((text) => text.startsWith(needle))) starting.push(item)
    else if (texts.some((text) => text.includes(needle))) containing.push(item)
  }
  return [...starting, ...containing]
}

export function formatFieldName(name: string) {
  return WHOLE_NAME.test(name) && !BOOLEAN_NAME.test(name) ? name : `{${name}}`
}

export function formatFormulaString(value: string) {
  const escaped = value
    .replace(/["\\]/g, "\\$&")
    .replaceAll("\n", "\\n")
    .replaceAll("\t", "\\t")
  return `"${escaped}"`
}

function endsOperand(token: FormulaToken | undefined) {
  switch (token?.kind) {
    case "number":
    case "string":
    case "name":
    case "field":
    case "close":
      return true
    default:
      return false
  }
}

function findComparedField(
  before: FormulaToken[],
  fields: FormulaField[]
): FormulaField | undefined {
  const operator = before.at(-1)
  const operand = before.at(-2)
  if (operator?.kind !== "operator" || !operand) return undefined
  if (!["=", "==", "!=", "<>"].includes(operator.text)) return undefined
  const name = operand.kind === "field" ? innerText(operand) : operand.text
  return fields.find((field) => field.name === name.trim())
}

function borrowsLaterDelimiter(
  text: string,
  token: FormulaToken,
  caret: number,
  tokens: FormulaToken[]
) {
  if (token.kind === "field") return text.slice(caret, token.end).includes("{")
  return tokens.some(
    ({ kind, isUnterminated, start }) =>
      kind === "string" &&
      isUnterminated &&
      start >= token.end &&
      !text.slice(token.end, start).includes("\n")
  )
}

function findReplacedEnd(
  text: string,
  token: FormulaToken,
  caret: number,
  tokens: FormulaToken[],
  fields: FormulaField[]
) {
  if (token.kind === "name") return token.end
  if (token.isUnterminated) return caret
  const inner = innerText(token)
  const hasOnlyWords = WORDS_REST.test(
    token.text.slice(caret - token.start, -1)
  )
  const isKnown = fields.some(
    ({ name, values }) => name === inner || values?.includes(inner)
  )
  if (hasOnlyWords || isKnown) return token.end
  return borrowsLaterDelimiter(text, token, caret, tokens) ? caret : token.end
}

function suggestOperators(
  text: string,
  caret: number,
  before: FormulaToken[],
  { fields }: FormulaSchema
): FormulaSuggestion[] {
  const operand = before.at(-1)
  const name = operand?.kind === "field" ? innerText(operand) : operand?.text
  const type = fields.find((field) => field.name === name?.trim())?.type
  const prefix = /\s/.test(text.charAt(caret - 1)) ? "" : " "
  const suffix = /[^\S\n]/.test(text.charAt(caret)) ? "" : " "
  return OPERATORS_BY_TYPE[type ?? "unknown"].map((operator) => {
    const insert = `${prefix}${operator}${suffix}`
    return {
      kind: "operator",
      label: operator,
      detail: OPERATOR_DETAILS[operator],
      insert,
      start: caret,
      end: caret,
      caret: caret + prefix.length + operator.length + 1,
    }
  })
}

export function suggestFormula(
  text: string,
  caret: number,
  schema: FormulaSchema
): FormulaSuggestion[] {
  const tokens = tokenizeFormula(text)
  const current = tokens.find(
    (token) =>
      isInsideText(token, caret) ||
      (token.kind === "name" && token.start < caret && caret <= token.end)
  )
  const before = tokens.filter((token) =>
    current ? token.end <= current.start : token.end <= caret
  )
  const isInsideNumber = tokens.some(
    (token) =>
      token.kind === "number" && token.start < caret && caret < token.end
  )
  if (isInsideNumber) return []
  if (endsOperand(before.at(-1))) {
    return current ? [] : suggestOperators(text, caret, before, schema)
  }

  const start = current?.start ?? caret
  const end = current
    ? findReplacedEnd(text, current, caret, tokens, schema.fields)
    : caret
  const isDelimited = current !== undefined && current.kind !== "name"
  const query = text.slice(start + (isDelimited ? 1 : 0), caret)
  const range = { start, end }

  const values = findComparedField(before, schema.fields)?.values ?? []
  const valueSuggestions: FormulaSuggestion[] =
    current?.kind === "field"
      ? []
      : rankMatches(values, query, (value) => [value]).map((value) => {
          const insert = formatFormulaString(value)
          return {
            ...range,
            kind: "value",
            label: value,
            detail: "value",
            insert,
            caret: start + insert.length,
          }
        })
  if (current?.kind === "string") {
    return valueSuggestions.slice(0, MAX_SUGGESTIONS)
  }

  const fieldSuggestions = rankMatches(schema.fields, query, (field) => [
    field.name,
    field.label ?? "",
  ]).map((field): FormulaSuggestion => {
    const insert = formatFieldName(field.name)
    return {
      ...range,
      kind: "field",
      label: field.label ?? field.name,
      detail: field.type,
      insert,
      caret: start + insert.length,
    }
  })

  const gapBeforeParenthesis = /^(\s*)\(/.exec(text.slice(end))?.[1]
  const hasParentheses = gapBeforeParenthesis !== undefined
  const functionSuggestions =
    current?.kind === "field"
      ? []
      : rankMatches(schema.functions, query, ({ name }) => [name]).map(
          ({ name, description, params }): FormulaSuggestion => ({
            ...range,
            kind: "function",
            label: name,
            detail: description ?? "function",
            insert: hasParentheses ? name : `${name}()`,
            caret:
              start +
              name.length +
              (gapBeforeParenthesis?.length ?? 0) +
              (params.length === 0 && !hasParentheses ? 2 : 1),
          })
        )
  return [
    ...valueSuggestions,
    ...fieldSuggestions,
    ...functionSuggestions,
  ].slice(0, MAX_SUGGESTIONS)
}
