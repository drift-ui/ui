"use client"

import * as React from "react"
import {
  ChartNoAxesColumnIcon,
  DatabaseIcon,
  FileCodeIcon,
  HistoryIcon,
  KeyRoundIcon,
  Table2Icon,
} from "lucide-react"

import { Button } from "@/registry/default/ui/button"
import {
  DockLayout,
  type DockNode,
  type DockPanelDefinition,
} from "@/registry/default/ui/dock-layout"

const WORKBENCH: DockNode = {
  type: "split",
  id: "workbench",
  direction: "row",
  sizes: [30, 70],
  children: [
    { type: "group", id: "sidebar", tabs: ["schema"] },
    {
      type: "split",
      id: "main",
      direction: "column",
      sizes: [52, 48],
      children: [
        { type: "group", id: "editors", tabs: ["orders", "refunds"] },
        { type: "group", id: "output", tabs: ["results", "chart", "history"] },
      ],
    },
  ],
}

const TABLES = [
  {
    name: "customers",
    columns: [
      { name: "id", type: "uuid", isKey: true },
      { name: "name", type: "text" },
      { name: "country", type: "text" },
    ],
  },
  {
    name: "orders",
    columns: [
      { name: "id", type: "bigint", isKey: true },
      { name: "customer_id", type: "uuid" },
      { name: "total", type: "numeric" },
      { name: "placed_at", type: "date" },
    ],
  },
  {
    name: "refunds",
    columns: [
      { name: "id", type: "bigint", isKey: true },
      { name: "order_id", type: "bigint" },
      { name: "amount", type: "numeric" },
    ],
  },
]

const ROWS = [
  { customer: "Halden Cycles", country: "NO", orders: 148, revenue: 48210 },
  { customer: "Mori Stationery", country: "JP", orders: 212, revenue: 39875 },
  { customer: "Casa Ferreira", country: "PT", orders: 97, revenue: 31440 },
  { customer: "Oak & Anchor", country: "GB", orders: 120, revenue: 28905 },
  { customer: "Kaveri Textiles", country: "IN", orders: 86, revenue: 22360 },
  { customer: "Atelier Noé", country: "FR", orders: 64, revenue: 17120 },
  { customer: "Blue Mesa Coffee", country: "US", orders: 71, revenue: 14785 },
]

const HISTORY = [
  { query: "orders.sql", detail: "7 rows in 42 ms", at: "14:32" },
  { query: "refunds.sql", detail: "18 rows in 12 ms", at: "14:27" },
  { query: "orders.sql", detail: "syntax error near GROUP", at: "14:25" },
]

const ORDERS_SQL = `SELECT c.name, c.country,
  count(*) AS orders,
  sum(o.total) AS revenue
FROM orders o
JOIN customers c ON c.id = o.customer_id
WHERE o.placed_at >= '2026-10-01'
GROUP BY c.id
ORDER BY revenue DESC
LIMIT 7;`

const REFUNDS_SQL = `SELECT o.id, r.amount, o.total
FROM refunds r
JOIN orders o ON o.id = r.order_id
WHERE r.amount = o.total;`

const currency = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
})

function SqlEditor({
  label,
  initialSql,
}: {
  label: string
  initialSql: string
}) {
  const [sql, setSql] = React.useState(initialSql)
  const lines = sql.split("\n")

  return (
    <div className="flex min-h-full w-max min-w-full py-2 font-mono text-xs leading-5">
      <div
        aria-hidden
        className="w-9 shrink-0 pr-3 text-right text-muted-foreground tabular-nums select-none"
      >
        {lines.map((_, index) => (
          <div key={index}>{index + 1}</div>
        ))}
      </div>
      <textarea
        aria-label={label}
        value={sql}
        onChange={(event) => setSql(event.target.value)}
        rows={lines.length}
        cols={Math.max(...lines.map((line) => line.length)) + 2}
        wrap="off"
        spellCheck={false}
        className="block flex-1 resize-none overflow-hidden bg-transparent outline-none"
      />
    </div>
  )
}

function SchemaPanel() {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-3 p-3 text-xs">
      {TABLES.map((table) => (
        <section key={table.name}>
          <h3 className="flex items-center gap-1.5 font-medium">
            <Table2Icon className="size-3.5 text-muted-foreground" />
            {table.name}
          </h3>
          <ul className="mt-1 ml-1.5 border-l pl-3">
            {table.columns.map((column) => (
              <li
                key={column.name}
                className="flex items-center gap-1.5 py-0.5 font-mono"
              >
                <span className="truncate">{column.name}</span>
                {column.isKey && (
                  <KeyRoundIcon
                    aria-label="Primary key"
                    className="size-3 shrink-0 text-muted-foreground"
                  />
                )}
                <span className="ml-auto truncate text-muted-foreground">
                  {column.type}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function ResultsPanel() {
  return (
    <table className="w-full text-xs tabular-nums">
      <thead className="sticky top-0 bg-background text-muted-foreground">
        <tr className="[&>th]:border-b [&>th]:px-3 [&>th]:py-1.5 [&>th]:font-medium">
          <th className="text-left">name</th>
          <th className="text-left">country</th>
          <th className="text-right">orders</th>
          <th className="text-right">revenue</th>
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr
            key={row.customer}
            className="border-b last:border-0 hover:bg-muted/50 [&>td]:px-3 [&>td]:py-1.5"
          >
            <td className="whitespace-nowrap">{row.customer}</td>
            <td className="text-muted-foreground">{row.country}</td>
            <td className="text-right">{row.orders}</td>
            <td className="text-right">{currency.format(row.revenue)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ChartPanel() {
  const highest = ROWS[0]!.revenue

  return (
    <ul className="grid gap-2 p-3 text-xs">
      {ROWS.map((row) => (
        <li
          key={row.customer}
          className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2"
        >
          <span className="truncate">{row.customer}</span>
          <span className="h-2 rounded-full bg-muted">
            <span
              className="block h-full rounded-full bg-primary"
              style={{ width: `${(row.revenue / highest) * 100}%` }}
            />
          </span>
          <span className="text-right text-muted-foreground tabular-nums">
            {currency.format(row.revenue)}
          </span>
        </li>
      ))}
    </ul>
  )
}

function HistoryPanel() {
  return (
    <ul className="divide-y text-xs">
      {HISTORY.map((entry) => (
        <li key={entry.at} className="flex gap-3 px-3 py-2">
          <span className="font-mono">{entry.query}</span>
          <span className="truncate text-muted-foreground">{entry.detail}</span>
          <time className="ml-auto text-muted-foreground tabular-nums">
            {entry.at}
          </time>
        </li>
      ))}
    </ul>
  )
}

const PANELS: Record<string, DockPanelDefinition> = {
  schema: {
    title: "Schema",
    icon: <DatabaseIcon />,
    closable: false,
    render: () => <SchemaPanel />,
  },
  orders: {
    title: "orders.sql",
    icon: <FileCodeIcon />,
    render: () => <SqlEditor label="orders.sql" initialSql={ORDERS_SQL} />,
  },
  refunds: {
    title: "refunds.sql",
    icon: <FileCodeIcon />,
    render: () => <SqlEditor label="refunds.sql" initialSql={REFUNDS_SQL} />,
  },
  results: {
    title: "Results",
    icon: <Table2Icon />,
    render: () => <ResultsPanel />,
  },
  chart: {
    title: "Chart",
    icon: <ChartNoAxesColumnIcon />,
    render: () => <ChartPanel />,
  },
  history: {
    title: "History",
    icon: <HistoryIcon />,
    render: () => <HistoryPanel />,
  },
}

export function DockLayoutPreview() {
  const [layout, setLayout] = React.useState<DockNode | null>(WORKBENCH)

  return (
    <div className="grid w-full gap-3">
      <div className="overflow-x-auto">
        <DockLayout
          layout={layout}
          onLayoutChange={setLayout}
          panels={PANELS}
          height={480}
          className="min-w-xl"
        />
      </div>
      <div className="flex min-h-8 items-center justify-between gap-4 text-xs text-muted-foreground">
        <p>
          Drag a tab to split, merge or reorder. Double-click one to maximize.
        </p>
        {layout !== WORKBENCH && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setLayout(WORKBENCH)}
          >
            Reset layout
          </Button>
        )}
      </div>
    </div>
  )
}
