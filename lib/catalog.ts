import registry from "@/registry.json"

export type CategoryId = "inputs" | "structure" | "workflow" | "primitives"

export type RegistryFile = { path: string; type: string }

export type CatalogEntry = {
  slug: string
  name: string
  description: string
  category: CategoryId
  dependencies: string[]
  registryDependencies: string[]
  files: RegistryFile[]
  stageClassName?: string
  isExpandable?: boolean
  expandedClassName?: string
  isFlagship?: boolean
  added: string
  isNew: boolean
}

type RegistryItem = (typeof registry.items)[number] & {
  dependencies?: string[]
  registryDependencies?: string[]
  files?: RegistryFile[]
}

export const CATEGORIES: {
  id: CategoryId
  label: string
  description: string
}[] = [
  {
    id: "inputs",
    label: "Inputs",
    description: "Fields for the values a plain text input cannot hold.",
  },
  {
    id: "structure",
    label: "Structure",
    description: "Hierarchies, sequences and history.",
  },
  {
    id: "workflow",
    label: "Workflow",
    description:
      "Filters, selections and guided tours that sit on top of a screen.",
  },
  {
    id: "primitives",
    label: "Primitives",
    description: "Same API as shadcn/ui. Skip any you already have.",
  },
]

const ENTRY_LAYOUT: {
  slug: string
  category: CategoryId
  stageClassName?: string
  isExpandable?: boolean
  expandedClassName?: string
  isFlagship?: boolean
  added: string
}[] = [
  { slug: "address-input", category: "inputs", added: "2026-11-14" },
  { slug: "color-picker", category: "inputs", added: "2026-10-08" },
  { slug: "cron-input", category: "inputs", added: "2026-11-13" },
  {
    slug: "date-time-range",
    category: "inputs",
    added: "2026-09-26",
    isFlagship: true,
  },
  { slug: "duration-input", category: "inputs", added: "2026-10-31" },
  { slug: "emoji-picker", category: "inputs", added: "2026-10-30" },
  { slug: "file-dropzone", category: "inputs", added: "2026-09-17" },
  { slug: "formula-input", category: "inputs", added: "2026-12-22" },
  { slug: "histogram-range", category: "inputs", added: "2026-11-13" },
  { slug: "icon-picker", category: "inputs", added: "2026-11-25" },
  { slug: "image-cropper", category: "inputs", added: "2026-11-01" },
  { slug: "inline-edit", category: "inputs", added: "2026-10-15" },
  { slug: "key-value-editor", category: "inputs", added: "2026-11-09" },
  { slug: "locale-picker", category: "inputs", added: "2026-11-19" },
  { slug: "masked-input", category: "inputs", added: "2026-11-02" },
  { slug: "mention-textarea", category: "inputs", added: "2026-10-12" },
  { slug: "multi-select", category: "inputs", added: "2026-10-28" },
  { slug: "number-input", category: "inputs", added: "2026-09-13" },
  { slug: "password-input", category: "inputs", added: "2026-09-22" },
  { slug: "phone-input", category: "inputs", added: "2026-11-01" },
  { slug: "query-input", category: "inputs", added: "2026-11-12" },
  { slug: "rating", category: "inputs", added: "2026-10-30" },
  {
    slug: "recurrence-editor",
    category: "inputs",
    added: "2026-10-28",
    isFlagship: true,
  },
  { slug: "regex-input", category: "inputs", added: "2026-11-18" },
  { slug: "secret-field", category: "inputs", added: "2026-11-04" },
  {
    slug: "shortcut-recorder",
    category: "inputs",
    added: "2026-10-10",
    stageClassName: "gap-8",
  },
  { slug: "signature-pad", category: "inputs", added: "2026-11-01" },
  { slug: "snooze-picker", category: "inputs", added: "2026-11-17" },
  { slug: "tags-input", category: "inputs", added: "2026-09-05" },
  { slug: "template-input", category: "inputs", added: "2026-11-12" },
  {
    slug: "time-field",
    category: "inputs",
    added: "2026-10-14",
    stageClassName: "gap-8",
  },
  { slug: "timezone-picker", category: "inputs", added: "2026-11-04" },
  { slug: "unit-input", category: "inputs", added: "2026-11-11" },
  { slug: "weekly-hours", category: "inputs", added: "2026-11-16" },
  { slug: "activity-heatmap", category: "structure", added: "2026-11-10" },
  { slug: "avatar-group", category: "structure", added: "2026-10-30" },
  {
    slug: "data-grid",
    category: "structure",
    added: "2026-12-24",
    stageClassName: "flex-col flex-nowrap items-stretch",
    isExpandable: true,
    expandedClassName: "**:data-[slot=data-grid]:h-[65dvh]!",
  },
  { slug: "description-list", category: "structure", added: "2026-10-30" },
  {
    slug: "diff-viewer",
    category: "structure",
    added: "2026-10-30",
    isExpandable: true,
    expandedClassName: "**:data-[slot=diff-viewer]:max-h-[65dvh]",
  },
  {
    slug: "dock-layout",
    category: "structure",
    added: "2026-12-30",
    stageClassName: "flex-col flex-nowrap items-stretch",
    isExpandable: true,
  },
  {
    slug: "event-calendar",
    category: "structure",
    added: "2026-12-12",
    stageClassName: "flex-col flex-nowrap items-stretch",
    isExpandable: true,
  },
  {
    slug: "gantt-chart",
    category: "structure",
    added: "2026-12-29",
    stageClassName: "flex-col flex-nowrap items-stretch",
    isExpandable: true,
  },
  { slug: "json-viewer", category: "structure", added: "2026-10-30" },
  {
    slug: "kanban-board",
    category: "structure",
    added: "2026-11-21",
    isExpandable: true,
  },
  { slug: "log-viewer", category: "structure", added: "2026-11-07" },
  {
    slug: "org-chart",
    category: "structure",
    added: "2026-12-28",
    stageClassName: "flex-col flex-nowrap items-stretch",
    isExpandable: true,
    expandedClassName: "**:data-[slot=org-chart]:h-[65dvh]",
  },
  { slug: "relative-time", category: "structure", added: "2026-12-22" },
  { slug: "request-inspector", category: "structure", added: "2026-11-23" },
  { slug: "schema-viewer", category: "structure", added: "2026-12-01" },
  { slug: "sortable-list", category: "structure", added: "2026-10-30" },
  { slug: "stepper", category: "structure", added: "2026-09-10" },
  { slug: "timeline", category: "structure", added: "2026-09-20" },
  {
    slug: "trace-waterfall",
    category: "structure",
    added: "2026-11-09",
    isExpandable: true,
  },
  {
    slug: "tree-view",
    category: "structure",
    added: "2026-09-07",
    isFlagship: true,
  },
  { slug: "uptime-bar", category: "structure", added: "2026-11-04" },
  { slug: "usage-meter", category: "structure", added: "2026-11-22" },
  { slug: "version-history", category: "structure", added: "2026-12-04" },
  { slug: "virtual-list", category: "structure", added: "2026-10-30" },
  {
    slug: "bulk-action-bar",
    category: "workflow",
    added: "2026-10-06",
    stageClassName:
      "relative min-h-72 flex-col flex-nowrap items-stretch justify-start pb-20",
  },
  { slug: "comment-thread", category: "workflow", added: "2026-11-04" },
  { slug: "confirm-destructive", category: "workflow", added: "2026-12-12" },
  { slug: "copy-button", category: "workflow", added: "2026-12-13" },
  {
    slug: "csv-importer",
    category: "workflow",
    added: "2026-11-10",
    stageClassName: "flex-col flex-nowrap items-stretch",
  },
  {
    slug: "filter-builder",
    category: "workflow",
    added: "2026-10-03",
    isFlagship: true,
    stageClassName: "flex-col flex-nowrap items-stretch justify-start",
  },
  {
    slug: "merge-resolver",
    category: "workflow",
    added: "2026-11-14",
    stageClassName: "flex-col flex-nowrap items-stretch",
    isExpandable: true,
  },
  { slug: "notification-inbox", category: "workflow", added: "2026-11-05" },
  {
    slug: "onboarding-checklist",
    category: "workflow",
    added: "2026-11-07",
    stageClassName: "flex-col flex-nowrap items-stretch",
  },
  {
    slug: "permission-matrix",
    category: "workflow",
    added: "2026-11-04",
    stageClassName: "flex-col flex-nowrap items-stretch",
  },
  {
    slug: "saved-views",
    category: "workflow",
    added: "2026-11-02",
    isFlagship: true,
  },
  { slug: "share-dialog", category: "workflow", added: "2026-12-12" },
  { slug: "shortcut-cheatsheet", category: "workflow", added: "2026-11-01" },
  {
    slug: "toast",
    category: "workflow",
    added: "2026-11-13",
    stageClassName: "flex-col flex-nowrap items-stretch",
  },
  {
    slug: "tour",
    category: "workflow",
    added: "2026-10-04",
    stageClassName: "flex-col flex-nowrap items-stretch",
  },
  {
    slug: "transfer-list",
    category: "workflow",
    added: "2026-10-31",
    stageClassName: "flex-col flex-nowrap items-stretch",
  },
  {
    slug: "unsaved-changes-bar",
    category: "workflow",
    added: "2026-12-12",
    stageClassName:
      "relative min-h-72 flex-col flex-nowrap items-stretch justify-start pb-20",
  },
  { slug: "avatar", category: "primitives", added: "2026-10-30" },
  { slug: "badge", category: "primitives", added: "2026-08-30" },
  { slug: "button", category: "primitives", added: "2026-08-30" },
  { slug: "card", category: "primitives", added: "2026-09-01" },
  { slug: "dialog", category: "primitives", added: "2026-09-02" },
  { slug: "input", category: "primitives", added: "2026-08-31" },
  { slug: "label", category: "primitives", added: "2026-08-31" },
  { slug: "popover", category: "primitives", added: "2026-09-24" },
  { slug: "tooltip", category: "primitives", added: "2026-12-12" },
]

const NEW_FOR_DAYS = 14
const DAY_MS = 24 * 60 * 60 * 1000

export function isRecentlyAdded(added: string, now = Date.now()) {
  return now - Date.parse(added) < NEW_FOR_DAYS * DAY_MS
}

const REGISTRY_ITEMS = new Map(
  (registry.items as RegistryItem[]).map((item) => [item.name, item])
)

function toEntry(layout: (typeof ENTRY_LAYOUT)[number]): CatalogEntry {
  const item = REGISTRY_ITEMS.get(layout.slug)
  if (!item) throw new Error(`registry.json has no item named ${layout.slug}`)

  return {
    ...layout,
    isNew: isRecentlyAdded(layout.added),
    name: item.title,
    description: item.description,
    dependencies: item.dependencies ?? [],
    registryDependencies: item.registryDependencies ?? [],
    files: item.files ?? [],
  }
}

export const CATALOG: CatalogEntry[] = ENTRY_LAYOUT.map(toEntry)

export function findEntry(slug: string) {
  return CATALOG.find((entry) => entry.slug === slug)
}

export function findNeighbors(slug: string) {
  const index = CATALOG.findIndex((entry) => entry.slug === slug)

  return {
    previous: index > 0 ? CATALOG[index - 1] : undefined,
    next: CATALOG[index + 1],
  }
}

export function findCategory(id: CategoryId) {
  return CATEGORIES.find((category) => category.id === id)
}

export function findRegistryTitle(name: string) {
  return REGISTRY_ITEMS.get(name)?.title
}
