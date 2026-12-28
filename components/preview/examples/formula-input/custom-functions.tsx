"use client"

import * as React from "react"

import { defaultFunctions } from "@/registry/default/lib/formula-functions"
import type {
  FormulaField,
  FormulaFunction,
} from "@/registry/default/lib/formula-input-utils"
import { FormulaInput } from "@/registry/default/ui/formula-input"

const FIELDS: FormulaField[] = [
  { name: "Deal value", type: "number" },
  { name: "Currency", type: "string", values: ["EUR", "GBP", "USD"] },
  { name: "Close date", type: "date" },
]

const FUNCTIONS: FormulaFunction[] = [
  ...defaultFunctions,
  {
    name: "CONVERT",
    description: "Converts an amount between currencies",
    params: [
      { name: "amount", type: "number" },
      { name: "from", type: "string" },
      { name: "to", type: "string" },
      { name: "on", type: "date", optional: true },
    ],
    returns: "number",
  },
]

export function FormulaInputCustomFunctionsPreview() {
  const [formula, setFormula] = React.useState(
    'CONVERT({Deal value}, Currency, "USD", {Close date})'
  )

  return (
    <div className="w-full max-w-lg">
      <FormulaInput
        aria-label="Value in US dollars"
        fields={FIELDS}
        functions={FUNCTIONS}
        expectedType="number"
        value={formula}
        onValueChange={setFormula}
      />
    </div>
  )
}
