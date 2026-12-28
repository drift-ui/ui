"use client"

import * as React from "react"

import type {
  FormulaAnalysis,
  FormulaField,
} from "@/registry/default/lib/formula-input-utils"
import { FormulaInput } from "@/registry/default/ui/formula-input"

const FIELDS: FormulaField[] = [
  { name: "visits", type: "number" },
  { name: "signups", type: "number" },
]

export function FormulaInputSyntaxTreePreview() {
  const [analysis, setAnalysis] = React.useState<FormulaAnalysis | null>(null)

  return (
    <div className="flex w-full max-w-lg flex-col gap-2">
      <FormulaInput
        aria-label="Conversion rate"
        fields={FIELDS}
        defaultValue="ROUND(signups / visits * 100, 1)"
        onParse={setAnalysis}
      />
      <pre
        tabIndex={0}
        aria-label="Parsed result"
        className="max-h-80 overflow-auto rounded-box bg-muted p-3 text-xs"
      >
        {JSON.stringify(analysis, null, 2)}
      </pre>
    </div>
  )
}
