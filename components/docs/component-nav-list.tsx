import { StarIcon } from "lucide-react"
import { Tooltip } from "radix-ui"
import { useParams } from "next/navigation"

import { cn } from "@/registry/default/lib/utils"
import { ActivePill } from "@/components/docs/active-pill"
import { NewBadge } from "@/components/docs/new-badge"
import {
  componentPath,
  isPrimitiveLibrary,
  type PrimitiveLibrary,
} from "@/lib/primitive-library"
import { IntentLink } from "@/components/intent-link"

export type NavGroup = {
  id: string
  label: string
  entries: {
    slug: string
    name: string
    isNew?: boolean
    isFlagship?: boolean
  }[]
}

export const GUIDE_LINKS = [
  { href: "/docs", name: "Introduction" },
  { href: "/docs/installation", name: "Installation" },
  { href: "/docs/themes", name: "Themes" },
  { href: "/components", name: "All components" },
]

export function useActiveComponent() {
  const { library, slug } = useParams<{ library?: string; slug?: string }>()

  return {
    library: isPrimitiveLibrary(library) ? library : undefined,
    activeSlug: slug ?? null,
  }
}

function NavLink({
  href,
  isActive,
  pillId,
  onNavigate,
  children,
}: {
  href: string
  isActive: boolean
  pillId: string
  onNavigate?: () => void
  children: React.ReactNode
}) {
  return (
    <IntentLink
      href={href}
      onClick={onNavigate}
      aria-current={isActive ? "page" : undefined}
      className={cn(
        "relative isolate flex h-8 items-center rounded-md px-3 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50",
        isActive && "font-medium text-brand hover:text-brand"
      )}
    >
      {isActive && <ActivePill layoutId={pillId} className="bg-brand/10" />}
      {children}
    </IntentLink>
  )
}

function NavGroupLabel({
  id,
  children,
}: {
  id: string
  children: React.ReactNode
}) {
  return (
    <p
      id={id}
      className="flex items-baseline justify-between px-3 font-mono text-[11px] tracking-widest text-foreground uppercase"
    >
      {children}
    </p>
  )
}

function FlagshipMark() {
  return (
    <Tooltip.Provider delayDuration={150}>
      <Tooltip.Root>
        <Tooltip.Trigger asChild>
          <span
            aria-hidden
            data-slot="flagship-mark"
            className="absolute top-1/2 -left-[15px] flex -translate-y-1/2 rounded-full bg-background p-0.5 text-brand"
          >
            <StarIcon className="size-[9px] fill-current" />
          </span>
        </Tooltip.Trigger>
        <Tooltip.Portal>
          <Tooltip.Content
            side="top"
            sideOffset={6}
            className="z-50 origin-(--radix-tooltip-content-transform-origin) animate-in rounded-md bg-foreground px-2.5 py-1.5 text-xs font-medium text-background shadow-md fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
          >
            Flagship component
            <Tooltip.Arrow className="fill-foreground" />
          </Tooltip.Content>
        </Tooltip.Portal>
      </Tooltip.Root>
    </Tooltip.Provider>
  )
}

const GROUP_LIST = "ml-3 flex flex-col gap-0.5 border-l border-border pl-2"

export function ComponentNavList({
  groups,
  activeSlug,
  library,
  pathname,
  pillId,
  onNavigate,
  className,
}: {
  groups: NavGroup[]
  activeSlug: string | null
  library?: PrimitiveLibrary
  pathname: string | null
  pillId: string
  onNavigate?: () => void
  className?: string
}) {
  const guideLabelId = `${pillId}-guides`

  return (
    <div className={cn("flex flex-col gap-8", className)}>
      <div className="flex flex-col gap-2.5">
        <NavGroupLabel id={guideLabelId}>Getting started</NavGroupLabel>
        <ul aria-labelledby={guideLabelId} className={GROUP_LIST}>
          {GUIDE_LINKS.map((link) => (
            <li key={link.href}>
              <NavLink
                href={link.href}
                isActive={pathname === link.href}
                pillId={pillId}
                onNavigate={onNavigate}
              >
                {link.name}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
      {groups.map((group) => {
        const labelId = `${pillId}-${group.id}`

        return (
          <div key={group.id} className="flex flex-col gap-2.5">
            <NavGroupLabel id={labelId}>
              {group.label}
              <span aria-hidden className="text-muted-foreground tabular-nums">
                {group.entries.length}
              </span>
            </NavGroupLabel>
            <ul aria-labelledby={labelId} className={GROUP_LIST}>
              {group.entries.map((entry) => (
                <li key={entry.slug}>
                  <NavLink
                    href={componentPath(entry.slug, library)}
                    isActive={activeSlug === entry.slug}
                    pillId={pillId}
                    onNavigate={onNavigate}
                  >
                    {entry.isFlagship && <FlagshipMark />}
                    {entry.name}
                    {entry.isFlagship && (
                      <span className="sr-only"> (flagship)</span>
                    )}
                    {entry.isNew && <NewBadge className="ml-auto" />}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
