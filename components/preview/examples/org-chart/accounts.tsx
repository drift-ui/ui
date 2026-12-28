"use client"

import * as React from "react"

import { Badge } from "@/registry/default/ui/badge"
import { Button } from "@/registry/default/ui/button"
import { OrgChart } from "@/registry/default/ui/org-chart"

type Account = {
  id: string
  name: string
  parentId: string | null
  openDeals: number
  annualRevenue?: string
}

const ACCOUNTS: Account[] = [
  {
    id: "northwind",
    name: "Northwind Group",
    parentId: null,
    openDeals: 3,
    annualRevenue: "$4.2M",
  },
  {
    id: "logistics",
    name: "Northwind Logistics",
    parentId: "northwind",
    openDeals: 2,
    annualRevenue: "$1.8M",
  },
  {
    id: "retail",
    name: "Northwind Retail",
    parentId: "northwind",
    openDeals: 1,
    annualRevenue: "$2.1M",
  },
  {
    id: "freight",
    name: "Harbor Freight Lines",
    parentId: "logistics",
    openDeals: 1,
  },
  {
    id: "cold",
    name: "Polar Cold Storage",
    parentId: "logistics",
    openDeals: 0,
  },
  { id: "grocer", name: "Corner Grocer", parentId: "retail", openDeals: 0 },
  {
    id: "outdoor",
    name: "Trailhead Outdoor",
    parentId: "retail",
    openDeals: 1,
  },
]

const PARENT_IDS = ["northwind", "logistics", "retail"]

const getId = (account: Account) => account.id
const getParentId = (account: Account) => account.parentId
const getName = (account: Account) => account.name
const sizeOf = (account: Account) =>
  account.annualRevenue
    ? { width: 224, height: 112 }
    : { width: 184, height: 64 }

function renderAccount({ name, openDeals, annualRevenue }: Account) {
  return (
    <div className="flex h-full flex-col justify-center gap-1 rounded-box border bg-card px-3 text-card-foreground">
      <p className="truncate text-sm font-medium">{name}</p>
      {annualRevenue && (
        <p className="text-xl font-semibold tabular-nums">{annualRevenue}</p>
      )}
      {openDeals > 0 ? (
        <Badge variant="secondary">{openDeals} open</Badge>
      ) : (
        <p className="text-xs text-muted-foreground">No open deals</p>
      )}
    </div>
  )
}

export function OrgChartAccountsPreview() {
  const [expanded, setExpanded] = React.useState(["northwind"])

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setExpanded(PARENT_IDS)}
        >
          Expand all
        </Button>
        <Button variant="outline" size="sm" onClick={() => setExpanded([])}>
          Collapse all
        </Button>
      </div>
      <OrgChart
        aria-label="Northwind accounts"
        nodes={ACCOUNTS}
        getId={getId}
        getParentId={getParentId}
        getLabel={getName}
        nodeSize={sizeOf}
        expanded={expanded}
        onExpandedChange={setExpanded}
        renderNode={renderAccount}
      />
    </div>
  )
}
