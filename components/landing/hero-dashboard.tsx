"use client"

import { IntentLink } from "@/components/intent-link"
import {
  ArrowUpRightIcon,
  BoxIcon,
  DatabaseIcon,
  MailIcon,
  Share2Icon,
} from "lucide-react"

import { findEntry } from "@/lib/catalog"
import type { FilterField } from "@/registry/default/lib/filter"
import { cn } from "@/registry/default/lib/utils"
import type {
  UptimeDay,
  UptimeStatus,
} from "@/registry/default/lib/uptime-bar-utils"
import {
  AvatarGroup,
  AvatarGroupItem,
} from "@/registry/default/ui/avatar-group"
import { DateTimeRangePicker } from "@/registry/default/ui/date-time-range"
import { HistogramRange } from "@/registry/default/ui/histogram-range"
import {
  NotificationInbox,
  type InboxNotification,
} from "@/registry/default/ui/notification-inbox"
import { Button } from "@/registry/default/ui/button"
import { QueryInput } from "@/registry/default/ui/query-input"
import {
  ShareDialog,
  type ShareMember,
} from "@/registry/default/ui/share-dialog"
import {
  Timeline,
  TimelineContent,
  TimelineDescription,
  TimelineHeader,
  TimelineIndicator,
  TimelineItem,
  TimelineTime,
  TimelineTitle,
} from "@/registry/default/ui/timeline"
import {
  TraceWaterfall,
  type Span,
} from "@/registry/default/ui/trace-waterfall"
import { TreeView, type TreeNode } from "@/registry/default/ui/tree-view"
import { UptimeBar, UptimeBarLegend } from "@/registry/default/ui/uptime-bar"
import { UsageMeter } from "@/registry/default/ui/usage-meter"

const NOW = new Date(Date.UTC(2026, 11, 11, 15, 0))

function minutesAgo(minutes: number) {
  return new Date(NOW.getTime() - minutes * 60_000)
}

let seed = 42
function seededRandom() {
  seed = (seed * 16807) % 2147483647
  return (seed - 1) / 2147483646
}

const SERVICE_NAMES = [
  "api-gateway",
  "payment-svc",
  "inventory-svc",
  "mailer",
] as const

const QUERY_FIELDS: FilterField[] = [
  {
    id: "service",
    label: "Service",
    type: "select",
    options: SERVICE_NAMES.map((name) => ({ value: name, label: name })),
  },
  {
    id: "level",
    label: "Level",
    type: "select",
    options: [
      { value: "error", label: "Error" },
      { value: "warn", label: "Warn" },
      { value: "info", label: "Info" },
    ],
  },
  { id: "duration", label: "Duration", type: "number" },
]

const NOTIFICATIONS: InboxNotification[] = [
  {
    id: "1",
    title: "payment-svc error rate above 2%",
    body: "stripe.charge failing with card_declined since 14:41.",
    createdAt: minutesAgo(19),
  },
  {
    id: "2",
    title: "Noor Haddad requested your review on #482",
    body: "Retry failed webhooks with exponential backoff",
    createdAt: minutesAgo(24),
    actor: { name: "Noor Haddad" },
  },
  {
    id: "3",
    title: "Deploy to production finished",
    body: "api-gateway v2.14.0 is live in all regions.",
    createdAt: minutesAgo(28),
    read: true,
  },
]

const ON_CALL = [
  { name: "Noor Haddad", status: "online" },
  { name: "Tomasz Wierzba", status: "busy" },
  { name: "Priya Nair", status: "away" },
  { name: "Lee Chen" },
  { name: "Ines Moreau" },
] as const

const SHARE_MEMBERS: ShareMember[] = ON_CALL.slice(0, 3).map(
  (person, index) => ({
    id: person.name.toLowerCase().replace(/\s+/g, "-"),
    name: person.name,
    email: `${person.name.split(" ")[0].toLowerCase()}@northwind.dev`,
    role: index === 0 ? "owner" : "editor",
  })
)

const SERVICES: TreeNode[] = [
  {
    id: "checkout",
    label: "checkout",
    icon: <BoxIcon />,
    children: SERVICE_NAMES.slice(0, 3).map((name) => ({
      id: name,
      label: name,
      icon: <BoxIcon />,
    })),
  },
  {
    id: "data",
    label: "data",
    icon: <DatabaseIcon />,
    children: [
      { id: "postgres", label: "postgres", icon: <DatabaseIcon /> },
      { id: "redis", label: "redis", icon: <DatabaseIcon /> },
    ],
  },
  { id: "mailer", label: "mailer", icon: <MailIcon /> },
]

const INCIDENTS: Record<number, UptimeStatus> = {
  11: "degraded",
  26: "down",
  44: "degraded",
}

const LAST_45_DAYS: UptimeDay[] = Array.from({ length: 45 }, (_, index) => {
  const status = INCIDENTS[index] ?? "operational"
  return {
    date: new Date(Date.UTC(2026, 9, 28 + index)).toISOString().slice(0, 10),
    status,
    uptime: status === "down" ? 96.1 : status === "degraded" ? 99.2 : 100,
  }
})

const LATENCY_SAMPLES = Array.from({ length: 220 }, () => {
  const bell = (seededRandom() + seededRandom() + seededRandom()) / 3
  const tail = seededRandom() > 0.9 ? seededRandom() * 260 : 0
  return Math.round(90 + bell * 420 + tail)
})

const P95_LATENCY = [...LATENCY_SAMPLES].sort((a, b) => a - b)[
  Math.floor(LATENCY_SAMPLES.length * 0.95)
]

const CHECKOUT_TRACE: Span[] = [
  {
    id: "root",
    name: "POST /checkout",
    start: 0,
    duration: 320,
    service: "api-gateway",
  },
  {
    id: "auth",
    parentId: "root",
    name: "jwt.verify",
    start: 12,
    duration: 28,
    service: "api-gateway",
  },
  {
    id: "inventory",
    parentId: "root",
    name: "inventory.checkStock",
    start: 45,
    duration: 65,
    service: "inventory-svc",
  },
  {
    id: "payment",
    parentId: "root",
    name: "stripe.charge",
    start: 115,
    duration: 140,
    service: "payment-svc",
    status: "error",
  },
  {
    id: "receipt",
    parentId: "root",
    name: "email.sendConfirmation",
    start: 260,
    duration: 45,
    service: "mailer",
  },
]

const DEPLOYS = [
  {
    title: "Rolled back to v2.13.4",
    detail: "Tomasz reverted payment-svc.",
    time: "14:52",
    variant: "current",
  },
  {
    title: "Error rate above 2%",
    detail: "stripe.charge started failing.",
    time: "14:41",
    variant: "destructive",
  },
  {
    title: "v2.14.0 to production",
    detail: "Noor shipped the retry change.",
    time: "14:32",
    variant: "success",
  },
  {
    title: "Canary passed",
    detail: "5% of traffic for 20 minutes.",
    time: "14:09",
    variant: "default",
  },
] as const

function Part({
  slug,
  className,
  children,
}: {
  slug: string
  className?: string
  children: React.ReactNode
}) {
  const name = findEntry(slug)?.name ?? slug

  return (
    <div
      className={cn(
        "group/part relative min-w-0 rounded-xl border border-dashed border-foreground/15 transition-colors hover:border-brand hover:bg-brand/[0.03] has-[[data-part-label]:focus-visible]:border-brand",
        className
      )}
    >
      <IntentLink
        data-part-label
        href={`/components/${slug}`}
        className="absolute -top-3 left-3 z-20 flex translate-y-1 items-center gap-1 rounded-md bg-brand-solid px-2 py-0.5 text-xs font-medium whitespace-nowrap text-brand-solid-foreground opacity-0 shadow-md shadow-brand-solid/30 transition-[opacity,translate] outline-none group-hover/part:translate-y-0 group-hover/part:opacity-100 focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:ring-[3px] focus-visible:ring-ring/50"
      >
        {name}
        <ArrowUpRightIcon aria-hidden className="size-3" />
      </IntentLink>
      {children}
    </div>
  )
}

function PanelTitle({
  children,
  detail,
}: {
  children: React.ReactNode
  detail?: React.ReactNode
}) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-3">
      <p className="text-sm font-medium">{children}</p>
      {detail && (
        <span className="text-xs text-muted-foreground">{detail}</span>
      )}
    </div>
  )
}

function Workspace({ className }: { className?: string }) {
  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-sm font-semibold text-background">
        N
      </span>
      <span className="flex flex-col leading-tight">
        <span className="text-sm font-semibold">Northwind</span>
        <span className="text-xs text-muted-foreground">Production</span>
      </span>
    </div>
  )
}

export function HeroDashboard() {
  return (
    <div className="grid gap-4 rounded-2xl border bg-background/80 p-3 shadow-2xl shadow-brand-solid/10 backdrop-blur-sm md:p-4 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside className="hidden flex-col gap-4 border-r border-dashed pr-4 lg:flex">
        <Workspace className="px-1 pt-1" />
        <Part slug="tree-view" className="p-3">
          <PanelTitle>Services</PanelTitle>
          <TreeView
            aria-label="Services"
            items={SERVICES}
            defaultExpanded={["checkout", "data"]}
            defaultSelected="payment-svc"
          />
        </Part>
        <Part slug="timeline" className="p-3">
          <PanelTitle>Activity</PanelTitle>
          <Timeline>
            {DEPLOYS.map((event) => (
              <TimelineItem key={event.title}>
                <TimelineIndicator variant={event.variant} />
                <TimelineContent>
                  <TimelineHeader>
                    <TimelineTitle>{event.title}</TimelineTitle>
                    <TimelineTime>{event.time}</TimelineTime>
                  </TimelineHeader>
                  <TimelineDescription>{event.detail}</TimelineDescription>
                </TimelineContent>
              </TimelineItem>
            ))}
          </Timeline>
        </Part>
        <Part slug="usage-meter" className="mt-auto grid gap-4 p-3">
          <UsageMeter
            label="Build minutes"
            value={2140}
            max={3000}
            unit="min"
            warningAt={0.8}
          />
          <UsageMeter
            label="Bandwidth"
            value={812}
            max={1000}
            unit="GB"
            warningAt={0.8}
          />
        </Part>
      </aside>

      <div className="grid min-w-0 content-start gap-4">
        <Workspace className="px-1 lg:hidden" />
        <div className="flex flex-wrap items-center gap-3">
          <Part slug="date-time-range" className="hidden p-1 xl:block">
            <DateTimeRangePicker
              aria-label="Time range"
              locale="en-US"
              defaultValue={{
                from: new Date(2026, 11, 11, 14, 0),
                to: new Date(2026, 11, 11, 15, 0),
              }}
            />
          </Part>
          <Part slug="query-input" className="min-w-56 flex-1 p-1">
            <QueryInput
              aria-label="Search traces"
              placeholder="service:payment-svc level:error"
              fields={QUERY_FIELDS}
              defaultValue="service:payment-svc level:error"
            />
          </Part>
          <Part slug="share-dialog" className="hidden p-1 md:block">
            <ShareDialog
              title="Share payment-svc"
              members={SHARE_MEMBERS}
              roles={["viewer", "editor", "owner"]}
              linkRoles={["viewer", "editor"]}
              linkUrl="https://northwind.dev/services/payment-svc"
            >
              <Button variant="outline">
                <Share2Icon />
                Share
              </Button>
            </ShareDialog>
          </Part>
          <Part slug="avatar-group" className="hidden px-2 py-1.5 sm:block">
            <AvatarGroup aria-label="On call" max={4}>
              {ON_CALL.map((person) => (
                <AvatarGroupItem
                  key={person.name}
                  name={person.name}
                  status={"status" in person ? person.status : undefined}
                />
              ))}
            </AvatarGroup>
          </Part>
          <Part slug="notification-inbox" className="p-1">
            <NotificationInbox defaultItems={NOTIFICATIONS} now={NOW} />
          </Part>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-2 px-1 pt-2">
          <div>
            <p className="text-2xl font-medium tracking-tight">payment-svc</p>
            <p className="text-sm text-muted-foreground">
              Checkout payments, owned by Platform
            </p>
          </div>
          <p className="text-sm text-muted-foreground">
            <span className="font-medium text-destructive">Degraded</span> since
            14:41
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <Part slug="uptime-bar" className="p-4">
            <UptimeBar title="Uptime, 45 days" days={LAST_45_DAYS} />
            <UptimeBarLegend
              statuses={["operational", "degraded", "down"]}
              className="mt-5"
            />
          </Part>
          <Part slug="histogram-range" className="p-4">
            <PanelTitle detail={`p95 ${P95_LATENCY} ms`}>
              Request latency
            </PanelTitle>
            <HistogramRange
              data={LATENCY_SAMPLES}
              min={0}
              max={800}
              step={10}
              defaultValue={[120, 480]}
              formatValue={(value) => `${value} ms`}
              minThumbLabel="Fastest request"
              maxThumbLabel="Slowest request"
              barHeight={56}
              showValues
            />
          </Part>
        </div>

        <Part slug="trace-waterfall" className="hidden p-4 md:block">
          <PanelTitle detail="14:41:03">Failed checkout</PanelTitle>
          <TraceWaterfall
            spans={CHECKOUT_TRACE}
            defaultExpandedSpanIds={["root"]}
            defaultSelectedSpanId="payment"
            showSpanDetails={false}
          />
        </Part>
      </div>
    </div>
  )
}
