"use client"

import * as React from "react"
import {
  GitCompareArrowsIcon,
  HistoryIcon,
  Loader2Icon,
  RotateCcwIcon,
} from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { cn } from "@/registry/default/lib/utils"
import {
  formatVersionTimestamp,
  getDefaultSelectedIds,
  initialsOf,
  resolveComparisonPair,
  resolveCurrentVersion,
  sortVersionsNewestFirst,
  summarizeVersionDiff,
  toggleVersionSelection,
  toVersionDate,
  type VersionAuthor,
  type VersionDiffSummary,
  type VersionEntry,
  type VersionSelection,
} from "@/registry/default/lib/version-history-utils"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/default/ui/avatar"
import { Badge } from "@/registry/default/ui/badge"
import { Button } from "@/registry/default/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/default/ui/dialog"
import { DiffViewer, type DiffMode } from "@/registry/default/ui/diff-viewer"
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

export type {
  VersionAuthor,
  VersionDiffSummary,
  VersionEntry,
  VersionSelection,
}

function subscribeToNothing() {
  return () => {}
}

function formatVersionLabel(
  version: VersionEntry,
  locale: string,
  timeZone?: string
): string {
  if (version.name) return version.name
  const formatted = formatVersionTimestamp(version.timestamp, locale, timeZone)
  return formatted || version.id
}

export interface VersionHistoryProps extends Omit<
  React.ComponentProps<"div">,
  "children"
> {
  versions: VersionEntry[]
  getContent?: (version: VersionEntry) => string | Promise<string>
  onRestore?: (version: VersionEntry) => void | Promise<void>
  selectedIds?: string[]
  defaultSelectedIds?: string[]
  onSelectedIdsChange?: (selectedIds: string[]) => void
  diffMode?: DiffMode
  defaultDiffMode?: DiffMode
  onDiffModeChange?: (mode: DiffMode) => void
  locale?: string
  timeZone?: string
  emptyTitle?: string
  emptyDescription?: string
}

function VersionHistory({
  versions,
  getContent,
  onRestore,
  selectedIds: controlledSelectedIds,
  defaultSelectedIds,
  onSelectedIdsChange,
  diffMode: controlledDiffMode,
  defaultDiffMode = "unified",
  onDiffModeChange,
  locale = "en-US",
  timeZone,
  emptyTitle = "No version history",
  emptyDescription = "Revisions will appear here once changes are saved.",
  className,
  "aria-label": ariaLabel = "Version history",
  ...props
}: VersionHistoryProps) {
  const effectiveTimeZone = React.useSyncExternalStore(
    subscribeToNothing,
    () => timeZone,
    () => timeZone ?? "UTC"
  )

  const sortedVersions = React.useMemo(
    () => sortVersionsNewestFirst(versions),
    [versions]
  )
  const currentVersion = React.useMemo(
    () => resolveCurrentVersion(sortedVersions),
    [sortedVersions]
  )

  const initialSelectedIds = React.useMemo(
    () => defaultSelectedIds ?? getDefaultSelectedIds(sortedVersions),
    [defaultSelectedIds, sortedVersions]
  )

  const { value: rawSelectedIds, setValue: setSelectedIds } =
    useControllableState<string[]>({
      value: controlledSelectedIds,
      defaultValue: initialSelectedIds,
      onChange: onSelectedIdsChange,
    })

  const { value: currentDiffMode, setValue: setDiffMode } =
    useControllableState<DiffMode>({
      value: controlledDiffMode,
      defaultValue: defaultDiffMode,
      onChange: onDiffModeChange,
    })

  const [compareMode, setCompareMode] = React.useState(false)
  const [activeId, setActiveId] = React.useState<string | null>(
    () => rawSelectedIds[0] ?? sortedVersions[0]?.id ?? null
  )
  const [contentCache, setContentCache] = React.useState<
    Record<string, string>
  >({})
  const [cachedGetter, setCachedGetter] = React.useState(() => getContent)
  const [loadError, setLoadError] = React.useState<{
    key: string
    message: string
  } | null>(null)
  const [retryToken, setRetryToken] = React.useState(0)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [isRestoring, setIsRestoring] = React.useState(false)
  const [restoreError, setRestoreError] = React.useState<string | null>(null)

  if (cachedGetter !== getContent) {
    setCachedGetter(getContent)
    setContentCache({})
    setLoadError(null)
  }

  const listboxRef = React.useRef<HTMLOListElement>(null)

  const effectiveSelectedIds = React.useMemo(() => {
    if (controlledSelectedIds !== undefined) return rawSelectedIds
    const validIds = new Set(sortedVersions.map((version) => version.id))
    const preserved = rawSelectedIds.filter((id) => validIds.has(id))
    if (preserved.length > 0) return preserved
    return initialSelectedIds
  }, [
    controlledSelectedIds,
    rawSelectedIds,
    sortedVersions,
    initialSelectedIds,
  ])

  const comparison = React.useMemo(
    () => resolveComparisonPair(sortedVersions, effectiveSelectedIds),
    [sortedVersions, effectiveSelectedIds]
  )

  const resolvedActiveId = React.useMemo(() => {
    if (activeId && sortedVersions.some((version) => version.id === activeId)) {
      return activeId
    }
    return comparison.selectedIds[0] ?? sortedVersions[0]?.id ?? null
  }, [activeId, sortedVersions, comparison.selectedIds])

  const missingVersions = React.useMemo(() => {
    if (!getContent) return []
    const needed = [comparison.baseVersion, comparison.targetVersion].filter(
      (version): version is VersionEntry => Boolean(version)
    )
    const uniqueNeeded = Array.from(
      new Map(needed.map((version) => [version.id, version])).values()
    )
    return uniqueNeeded.filter(
      (version) => !Object.hasOwn(contentCache, version.id)
    )
  }, [
    comparison.baseVersion,
    comparison.targetVersion,
    contentCache,
    getContent,
  ])

  const requestKey = `${missingVersions.map((v) => v.id).join("|")}:${retryToken}`
  const activeError =
    loadError && loadError.key === requestKey ? loadError.message : null
  const isLoading =
    Boolean(getContent) && missingVersions.length > 0 && !activeError

  React.useEffect(() => {
    if (!getContent || missingVersions.length === 0) return

    let cancelled = false

    Promise.all(
      missingVersions.map(async (version) => {
        const body = await getContent(version)
        return [version.id, body] as const
      })
    )
      .then((entries) => {
        if (cancelled) return
        setContentCache((prev) => {
          const next = { ...prev }
          for (const [id, body] of entries) {
            next[id] = body
          }
          return next
        })
        setLoadError(null)
      })
      .catch((error: unknown) => {
        if (cancelled) return
        setLoadError({
          key: requestKey,
          message:
            error instanceof Error
              ? error.message
              : "Failed to load version content.",
        })
      })

    return () => {
      cancelled = true
    }
  }, [getContent, missingVersions, requestKey])

  const baseContent = comparison.baseVersion
    ? (contentCache[comparison.baseVersion.id] ??
      comparison.baseVersion.content ??
      "")
    : ""
  const targetContent = comparison.targetVersion
    ? (contentCache[comparison.targetVersion.id] ??
      comparison.targetVersion.content ??
      "")
    : ""

  const diffSummary = React.useMemo(() => {
    if (isLoading || activeError || !comparison.baseVersion) return null
    return summarizeVersionDiff(baseContent, targetContent)
  }, [
    isLoading,
    activeError,
    comparison.baseVersion,
    baseContent,
    targetContent,
  ])

  const restoreTarget = React.useMemo(() => {
    if (!comparison.baseVersion) return null
    if (currentVersion && comparison.baseVersion.id === currentVersion.id) {
      return null
    }
    return comparison.baseVersion
  }, [comparison.baseVersion, currentVersion])

  function focusVersionOption(id: string) {
    setActiveId(id)
    const el = listboxRef.current?.querySelector<HTMLElement>(
      `[data-version-id="${CSS.escape(id)}"]`
    )
    el?.focus()
  }

  function handleSelectVersion(id: string, multiSelect: boolean) {
    setActiveId(id)
    setSelectedIds(
      toggleVersionSelection(comparison.selectedIds, id, multiSelect)
    )
  }

  function handleOptionKeyDown(
    event: React.KeyboardEvent<HTMLLIElement>,
    index: number
  ) {
    if (sortedVersions.length === 0) return

    let nextIndex: number | null = null
    if (event.key === "ArrowDown") {
      nextIndex = Math.min(sortedVersions.length - 1, index + 1)
    } else if (event.key === "ArrowUp") {
      nextIndex = Math.max(0, index - 1)
    } else if (event.key === "Home") {
      nextIndex = 0
    } else if (event.key === "End") {
      nextIndex = sortedVersions.length - 1
    } else if (event.key === " ") {
      event.preventDefault()
      handleSelectVersion(sortedVersions[index]!.id, true)
      return
    } else if (event.key === "Enter") {
      event.preventDefault()
      handleSelectVersion(sortedVersions[index]!.id, compareMode)
      return
    }

    if (nextIndex === null) return
    event.preventDefault()

    const nextVersion = sortedVersions[nextIndex]!
    focusVersionOption(nextVersion.id)
    if (event.shiftKey) {
      handleSelectVersion(nextVersion.id, true)
    } else {
      handleSelectVersion(nextVersion.id, false)
    }
  }

  async function handleConfirmRestore() {
    if (!onRestore || !restoreTarget) return
    setIsRestoring(true)
    setRestoreError(null)
    try {
      await onRestore(restoreTarget)
      setConfirmOpen(false)
    } catch (error: unknown) {
      setRestoreError(
        error instanceof Error ? error.message : "Failed to restore version."
      )
    } finally {
      setIsRestoring(false)
    }
  }

  if (sortedVersions.length === 0) {
    return (
      <div
        data-slot="version-history"
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-box border bg-card p-8 text-center text-card-foreground",
          className
        )}
        {...props}
      >
        <HistoryIcon aria-hidden className="size-6 text-muted-foreground" />
        <p className="text-sm font-medium text-foreground">{emptyTitle}</p>
        <p className="text-xs text-muted-foreground">{emptyDescription}</p>
      </div>
    )
  }

  const baseLabel = comparison.baseVersion
    ? formatVersionLabel(comparison.baseVersion, locale, effectiveTimeZone)
    : ""
  const targetLabel = comparison.targetVersion
    ? formatVersionLabel(comparison.targetVersion, locale, effectiveTimeZone)
    : ""
  const isComparingSelf =
    comparison.baseVersion &&
    comparison.targetVersion &&
    comparison.baseVersion.id === comparison.targetVersion.id

  return (
    <div
      data-slot="version-history"
      className={cn(
        "grid w-full overflow-hidden rounded-box border bg-card text-card-foreground lg:grid-cols-[20rem_minmax(0,1fr)]",
        className
      )}
      {...props}
    >
      <div
        data-slot="version-history-sidebar"
        className="flex flex-col border-b lg:border-r lg:border-b-0"
      >
        <div className="flex items-center justify-between gap-2 border-b bg-muted/30 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <HistoryIcon
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span className="text-sm font-semibold text-foreground">
              Versions
            </span>
            <Badge variant="secondary" className="tabular-nums">
              {sortedVersions.length}
            </Badge>
          </div>
          <Button
            type="button"
            variant={compareMode ? "secondary" : "ghost"}
            size="sm"
            aria-pressed={compareMode}
            onClick={() => setCompareMode((prev) => !prev)}
            className="h-7 gap-1.5 px-2 text-xs"
          >
            <GitCompareArrowsIcon aria-hidden className="size-3.5" />
            Compare
          </Button>
        </div>

        <Timeline
          ref={listboxRef}
          role="listbox"
          aria-label={ariaLabel}
          aria-multiselectable="true"
          className="max-h-[28rem] overflow-y-auto p-3"
        >
          {sortedVersions.map((version, index) => {
            const isSelected = comparison.selectedIds.includes(version.id)
            const isActive = version.id === resolvedActiveId
            const isCurrent = currentVersion?.id === version.id
            const isBase =
              comparison.selectedIds.length === 2 &&
              comparison.baseVersion?.id === version.id
            const isTarget =
              comparison.selectedIds.length === 2 &&
              comparison.targetVersion?.id === version.id
            const parsedDate = toVersionDate(version.timestamp)
            const formattedTime = formatVersionTimestamp(
              version.timestamp,
              locale,
              effectiveTimeZone
            )

            return (
              <TimelineItem
                key={version.id}
                role="option"
                data-version-id={version.id}
                aria-selected={isSelected}
                tabIndex={isActive ? 0 : -1}
                onClick={(event) =>
                  handleSelectVersion(
                    version.id,
                    compareMode ||
                      event.shiftKey ||
                      event.metaKey ||
                      event.ctrlKey
                  )
                }
                onKeyDown={(event) => handleOptionKeyDown(event, index)}
                className={cn(
                  "cursor-pointer rounded-control px-2 py-2 pb-4 transition-colors outline-none last:pb-2 focus-visible:ring-2 focus-visible:ring-ring",
                  isSelected
                    ? "bg-accent/70 text-accent-foreground"
                    : "hover:bg-muted/50"
                )}
              >
                <TimelineIndicator
                  variant={isCurrent ? "current" : "default"}
                />
                <TimelineContent className="gap-1">
                  <TimelineHeader>
                    <div className="flex min-w-0 items-center gap-2">
                      <Avatar className="size-5 shrink-0">
                        {version.author.avatarUrl && (
                          <AvatarImage src={version.author.avatarUrl} alt="" />
                        )}
                        <AvatarFallback className="text-[10px] font-medium">
                          {initialsOf(version.author.name)}
                        </AvatarFallback>
                      </Avatar>
                      <TimelineTitle className="truncate text-xs font-medium text-foreground">
                        {version.name ?? version.author.name}
                      </TimelineTitle>
                      {isCurrent && (
                        <Badge
                          variant="default"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          Current
                        </Badge>
                      )}
                      {isBase && (
                        <Badge
                          variant="outline"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          From
                        </Badge>
                      )}
                      {isTarget && !isCurrent && (
                        <Badge
                          variant="secondary"
                          className="h-4 px-1.5 text-[10px]"
                        >
                          To
                        </Badge>
                      )}
                    </div>
                    <TimelineTime
                      dateTime={
                        parsedDate ? parsedDate.toISOString() : undefined
                      }
                      className="text-[11px]"
                    >
                      {formattedTime}
                    </TimelineTime>
                  </TimelineHeader>
                  {version.name && (
                    <span className="text-[11px] text-muted-foreground">
                      {version.author.name}
                    </span>
                  )}
                  {version.description && (
                    <TimelineDescription className="line-clamp-2 text-xs">
                      {version.description}
                    </TimelineDescription>
                  )}
                </TimelineContent>
              </TimelineItem>
            )
          })}
        </Timeline>
      </div>

      <div data-slot="version-history-diff" className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-muted/20 px-3.5 py-2.5">
          <div className="flex min-w-0 flex-wrap items-center gap-2 text-xs">
            {isComparingSelf ? (
              <span className="font-medium text-foreground">
                {baseLabel} (current)
              </span>
            ) : (
              <span className="truncate text-muted-foreground">
                Comparing{" "}
                <span className="font-medium text-foreground">{baseLabel}</span>{" "}
                to{" "}
                <span className="font-medium text-foreground">
                  {targetLabel}
                </span>
              </span>
            )}
            {diffSummary && (
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums">
                <span className="text-chart-2">+{diffSummary.added}</span>
                <span className="text-destructive">-{diffSummary.removed}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div
              role="group"
              aria-label="Diff layout"
              className="inline-flex items-center rounded-control border bg-background p-0.5"
            >
              <Button
                type="button"
                variant={currentDiffMode === "unified" ? "secondary" : "ghost"}
                size="sm"
                aria-pressed={currentDiffMode === "unified"}
                onClick={() => setDiffMode("unified")}
                className="h-6 px-2 text-xs"
              >
                Unified
              </Button>
              <Button
                type="button"
                variant={currentDiffMode === "split" ? "secondary" : "ghost"}
                size="sm"
                aria-pressed={currentDiffMode === "split"}
                onClick={() => setDiffMode("split")}
                className="h-6 px-2 text-xs"
              >
                Split
              </Button>
            </div>

            {onRestore && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!restoreTarget || isLoading}
                onClick={() => setConfirmOpen(true)}
                className="h-7 gap-1.5 px-2.5 text-xs"
              >
                <RotateCcwIcon aria-hidden className="size-3.5" />
                Restore
              </Button>
            )}
          </div>
        </div>

        <div className="min-h-60 flex-1 overflow-auto p-3">
          {isLoading ? (
            <div
              role="status"
              aria-live="polite"
              aria-busy="true"
              className="flex h-full min-h-48 items-center justify-center gap-2 text-xs text-muted-foreground"
            >
              <Loader2Icon aria-hidden className="size-4 animate-spin" />
              <span>Loading version diff...</span>
            </div>
          ) : activeError ? (
            <div
              role="alert"
              className="flex h-full min-h-48 flex-col items-center justify-center gap-2 text-center"
            >
              <p className="text-xs text-destructive">{activeError}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRetryToken((count) => count + 1)}
              >
                Retry
              </Button>
            </div>
          ) : (
            <DiffViewer
              oldValue={baseContent}
              newValue={targetContent}
              mode={currentDiffMode}
              aria-label="Version comparison diff"
            />
          )}
        </div>
      </div>

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          setConfirmOpen(open)
          if (!open) setRestoreError(null)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Restore this version?</DialogTitle>
            <DialogDescription>
              {restoreTarget
                ? `Restore "${formatVersionLabel(
                    restoreTarget,
                    locale,
                    effectiveTimeZone
                  )}" by ${restoreTarget.author.name}? This will replace the current version.`
                : "This will replace the current version."}
            </DialogDescription>
          </DialogHeader>
          {restoreError && (
            <p role="alert" className="text-xs text-destructive">
              {restoreError}
            </p>
          )}
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isRestoring}
              onClick={() => setConfirmOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={isRestoring}
              onClick={handleConfirmRestore}
            >
              {isRestoring ? "Restoring..." : "Restore version"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export { VersionHistory }
