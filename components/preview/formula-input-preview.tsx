"use client"

import * as React from "react"

import type {
  FormulaField,
  FormulaType,
} from "@/registry/default/lib/formula-input-utils"
import { FormulaInput } from "@/registry/default/ui/formula-input"

const FIELDS: FormulaField[] = [
  { name: "seats", type: "number" },
  { name: "price", type: "number" },
  { name: "plan", type: "string", values: ["free", "pro", "enterprise"] },
  { name: "is_annual", type: "boolean" },
  { name: "created_at", type: "date" },
]

export function FormulaInputPreview() {
  const [result, setResult] = React.useState<{
    type: FormulaType
    messages: string[]
  }>({ type: "unknown", messages: [] })

  return (
    <div className="flex w-full max-w-lg flex-col gap-2">
      <FormulaInput
        aria-label="Monthly total"
        placeholder='IF(plan = "pro", seats * 12, 0)'
        fields={FIELDS}
        expectedType="number"
        defaultValue={
          'IF(plan = "enterprise", seats * price * 0.8, seats + plan)'
        }
        onParse={({ type, errors }) =>
          setResult({ type, messages: errors.map(({ message }) => message) })
        }
      />
      {result.messages.length > 0 ? (
        <ul className="text-sm text-destructive">
          {result.messages.map((message, index) => (
            <li key={index}>{message}</li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          {result.type === "unknown"
            ? "Type a formula"
            : `Returns a ${result.type}`}
        </p>
      )}
    </div>
  )
}
