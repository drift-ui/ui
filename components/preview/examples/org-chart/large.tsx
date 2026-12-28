"use client"

import { OrgChart } from "@/registry/default/ui/org-chart"

type Employee = { id: string; managerId: string | null; department: string }

const DEPARTMENTS = ["Engineering", "Operations", "Finance", "Sales", "People"]
const REPORTS_PER_MANAGER = 6

const EMPLOYEES: Employee[] = Array.from({ length: 5000 }, (_, index) => ({
  id: String(index + 1),
  managerId:
    index === 0
      ? null
      : String(Math.floor((index - 1) / REPORTS_PER_MANAGER) + 1),
  department: DEPARTMENTS[index % DEPARTMENTS.length]!,
}))

const NODE_SIZE = { width: 168, height: 56 }
const getId = (employee: Employee) => employee.id
const getManagerId = (employee: Employee) => employee.managerId
const getLabel = (employee: Employee) => `Employee ${employee.id}`

function renderEmployee(employee: Employee) {
  return (
    <div className="flex h-full flex-col justify-center rounded-box border bg-card px-3 text-card-foreground">
      <p className="text-sm font-medium tabular-nums">{getLabel(employee)}</p>
      <p className="text-xs text-muted-foreground">{employee.department}</p>
    </div>
  )
}

export function OrgChartLargePreview() {
  return (
    <OrgChart
      aria-label="All employees"
      nodes={EMPLOYEES}
      getId={getId}
      getParentId={getManagerId}
      getLabel={getLabel}
      nodeSize={NODE_SIZE}
      compact
      defaultExpandedDepth={6}
      renderNode={renderEmployee}
    />
  )
}
