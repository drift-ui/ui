import { diffLines } from "@/registry/default/lib/diff"

export interface VersionAuthor {
  name: string
  avatarUrl?: string
}

export interface VersionEntry {
  id: string
  name?: string
  timestamp: Date | string | number
  author: VersionAuthor
  content?: string
  description?: string
  current?: boolean
}

export interface VersionSelection {
  selectedIds: string[]
  baseVersion: VersionEntry | null
  targetVersion: VersionEntry | null
}

export interface VersionDiffSummary {
  added: number
  removed: number
  unchanged: number
}

export function toVersionDate(timestamp: Date | string | number): Date | null {
  const date = timestamp instanceof Date ? timestamp : new Date(timestamp)
  return Number.isNaN(date.getTime()) ? null : date
}

function timestampMs(version: VersionEntry): number {
  const date = toVersionDate(version.timestamp)
  return date ? date.getTime() : Number.MIN_SAFE_INTEGER
}

export function sortVersionsNewestFirst(
  versions: readonly VersionEntry[]
): VersionEntry[] {
  return versions
    .map((version, index) => ({ version, index }))
    .sort((a, b) => {
      const timeDiff = timestampMs(b.version) - timestampMs(a.version)
      if (timeDiff !== 0) return timeDiff
      if (Boolean(a.version.current) !== Boolean(b.version.current)) {
        return a.version.current ? -1 : 1
      }
      return a.index - b.index
    })
    .map((entry) => entry.version)
}

export function resolveCurrentVersion(
  versions: readonly VersionEntry[]
): VersionEntry | null {
  if (versions.length === 0) return null
  const explicit = versions.find((version) => version.current)
  if (explicit) return explicit
  return sortVersionsNewestFirst(versions)[0] ?? null
}

export function getDefaultSelectedIds(
  versions: readonly VersionEntry[]
): string[] {
  if (versions.length === 0) return []
  const sorted = sortVersionsNewestFirst(versions)
  const current = resolveCurrentVersion(sorted)
  const previous = sorted.find((version) => version.id !== current?.id)
  return previous ? [previous.id] : [sorted[0]!.id]
}

export function toggleVersionSelection(
  currentIds: readonly string[],
  clickedId: string,
  multiSelect: boolean
): string[] {
  if (!multiSelect) return [clickedId]

  const existingIndex = currentIds.indexOf(clickedId)
  if (existingIndex !== -1) {
    if (currentIds.length <= 1) return [clickedId]
    return currentIds.filter((id) => id !== clickedId)
  }

  if (currentIds.length === 0) return [clickedId]
  if (currentIds.length === 1) return [currentIds[0]!, clickedId]
  return [currentIds[1]!, clickedId]
}

export function resolveComparisonPair(
  versions: readonly VersionEntry[],
  selectedIds: readonly string[]
): VersionSelection {
  if (versions.length === 0) {
    return { selectedIds: [], baseVersion: null, targetVersion: null }
  }

  const byId = new Map(versions.map((version) => [version.id, version]))
  const validIds: string[] = []
  for (const id of selectedIds) {
    if (byId.has(id) && !validIds.includes(id)) {
      validIds.push(id)
      if (validIds.length === 2) break
    }
  }

  if (validIds.length === 0) {
    return { selectedIds: [], baseVersion: null, targetVersion: null }
  }

  if (validIds.length === 1) {
    const selected = byId.get(validIds[0]!)!
    const current = resolveCurrentVersion(versions) ?? selected
    return {
      selectedIds: validIds,
      baseVersion: selected,
      targetVersion: current,
    }
  }

  const first = byId.get(validIds[0]!)!
  const second = byId.get(validIds[1]!)!
  const sorted = sortVersionsNewestFirst([first, second])
  // Oldest is base (oldValue), newest is target (newValue).
  return {
    selectedIds: validIds,
    baseVersion: sorted[1]!,
    targetVersion: sorted[0]!,
  }
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return "?"
  const letters =
    words.length === 1
      ? [...words[0]!].slice(0, 2)
      : [[...words[0]!][0], [...words[words.length - 1]!][0]]
  return letters.join("").toUpperCase()
}

function normalizeIntlSpaces(value: string): string {
  return value.replace(/[\u00a0\u2009\u202f]/g, " ")
}

export function formatVersionTimestamp(
  timestamp: Date | string | number,
  locale = "en-US",
  timeZone?: string
): string {
  const date = toVersionDate(timestamp)
  if (!date) return ""

  try {
    const formatted = new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone,
    }).format(date)
    return normalizeIntlSpaces(formatted)
  } catch {
    const formatted = new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZone: "UTC",
    }).format(date)
    return normalizeIntlSpaces(formatted)
  }
}

export function summarizeVersionDiff(
  oldText: string,
  newText: string
): VersionDiffSummary {
  const lines = diffLines(oldText, newText)
  let added = 0
  let removed = 0
  let unchanged = 0

  for (const line of lines) {
    if (line.type === "add") added++
    else if (line.type === "remove") removed++
    else unchanged++
  }

  return { added, removed, unchanged }
}
