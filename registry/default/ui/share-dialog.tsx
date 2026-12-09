"use client"

import * as React from "react"
import {
  CheckIcon,
  GlobeIcon,
  Link2Icon,
  Loader2Icon,
  LockIcon,
  Trash2Icon,
  UserPlusIcon,
} from "lucide-react"

import { useControllableState } from "@/registry/default/hooks/use-controllable-state"
import { useCopyToClipboard } from "@/registry/default/hooks/use-copy-to-clipboard"
import {
  filterShareSuggestions,
  formatRoleLabel,
  initialsOf,
  isValidEmail,
  type ShareLinkAccess,
  type ShareLinkVisibility,
  type ShareMember,
  type SharePerson,
} from "@/registry/default/lib/share-dialog-utils"
import { cn } from "@/registry/default/lib/utils"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/registry/default/ui/avatar"
import { Button } from "@/registry/default/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/registry/default/ui/dialog"
import { Label } from "@/registry/default/ui/label"
import { TagsInput } from "@/registry/default/ui/tags-input"

export type { ShareLinkAccess, ShareLinkVisibility, ShareMember, SharePerson }

export interface ShareDialogProps {
  title?: string
  description?: string
  members: ShareMember[]
  roles: string[]
  linkAccess?: ShareLinkAccess
  defaultLinkAccess?: ShareLinkAccess
  onLinkAccessChange?: (linkAccess: ShareLinkAccess) => void
  searchPeople?: (query: string) => SharePerson[] | Promise<SharePerson[]>
  onInvite?: (emails: string[], role: string) => void | Promise<void>
  onRoleChange?: (memberId: string, role: string) => void | Promise<void>
  onRemove?: (memberId: string) => void | Promise<void>
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  linkUrl?: string
  className?: string
  children?: React.ReactNode
}

const SELECT_CLASS =
  "h-control-sm rounded-control border border-input bg-background px-2 text-xs text-foreground shadow-control outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-input/30"

function ShareDialog({
  title = "Share",
  description = "Invite people by email or manage link access.",
  members,
  roles,
  linkAccess: controlledLinkAccess,
  defaultLinkAccess,
  onLinkAccessChange,
  searchPeople,
  onInvite,
  onRoleChange,
  onRemove,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  linkUrl,
  className,
  children,
}: ShareDialogProps) {
  const { value: isOpen, setValue: setIsOpen } = useControllableState({
    value: controlledOpen,
    defaultValue: defaultOpen,
    onChange: onOpenChange,
  })

  const defaultRole = roles[0] ?? "viewer"

  const { value: currentLinkAccess, setValue: setLinkAccess } =
    useControllableState<ShareLinkAccess>({
      value: controlledLinkAccess,
      defaultValue: defaultLinkAccess ?? {
        visibility: "restricted",
        role: defaultRole,
        url: linkUrl,
      },
      onChange: onLinkAccessChange,
    })

  const { copied, copy } = useCopyToClipboard()
  const [inviteEmails, setInviteEmails] = React.useState<string[]>([])
  const [inviteRole, setInviteRole] = React.useState(defaultRole)
  const [inviteInputKey, setInviteInputKey] = React.useState(0)
  const [searchQuery, setSearchQuery] = React.useState("")
  const [suggestions, setSuggestions] = React.useState<SharePerson[]>([])
  const [isSearching, setIsSearching] = React.useState(false)
  const [isInviting, setIsInviting] = React.useState(false)
  const [emailError, setEmailError] = React.useState<string | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [wasOpen, setWasOpen] = React.useState(isOpen)

  const openerRef = React.useRef<HTMLElement | null>(null)
  const wasOpenEffectRef = React.useRef(isOpen)
  const inviteContainerRef = React.useRef<HTMLDivElement>(null)
  const inviteId = React.useId()

  if (wasOpen !== isOpen) {
    setWasOpen(isOpen)
    if (!isOpen) {
      setInviteEmails([])
      setSearchQuery("")
      setSuggestions([])
      setEmailError(null)
      setActionError(null)
    }
  }

  React.useEffect(() => {
    const previouslyOpen = wasOpenEffectRef.current
    wasOpenEffectRef.current = isOpen

    if (!isOpen && previouslyOpen && openerRef.current) {
      const opener = openerRef.current
      openerRef.current = null
      const frame = requestAnimationFrame(() => {
        opener.focus()
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [isOpen])

  React.useEffect(() => {
    const trimmed = searchQuery.trim()
    if (!isOpen || !searchPeople || !trimmed) {
      return
    }

    let cancelled = false
    Promise.resolve(searchPeople(trimmed))
      .then((results) => {
        if (cancelled) return
        setSuggestions(results)
        setIsSearching(false)
      })
      .catch(() => {
        if (cancelled) return
        setSuggestions([])
        setIsSearching(false)
      })

    return () => {
      cancelled = true
    }
  }, [isOpen, searchPeople, searchQuery])

  const visibleSuggestions = React.useMemo(
    () =>
      searchQuery.trim()
        ? filterShareSuggestions(suggestions, inviteEmails)
        : [],
    [searchQuery, suggestions, inviteEmails]
  )

  function handleSearchInput(event: React.FormEvent<HTMLInputElement>) {
    const nextValue = event.currentTarget.value
    setSearchQuery(nextValue)
    setEmailError(null)
    if (searchPeople && nextValue.trim()) {
      setIsSearching(true)
    } else {
      setIsSearching(false)
      setSuggestions([])
    }
  }

  function handleInviteKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Enter" && event.key !== ",") return
    const draft = event.currentTarget.value.trim()
    if (draft && !isValidEmail(draft)) {
      setEmailError(`"${draft}" is not a valid email address.`)
    } else {
      setEmailError(null)
      setSearchQuery("")
      setSuggestions([])
    }
  }

  function pickSuggestion(person: SharePerson) {
    if (!inviteEmails.includes(person.email)) {
      setInviteEmails((prev) => [...prev, person.email])
    }
    setSearchQuery("")
    setSuggestions([])
    setIsSearching(false)
    setEmailError(null)
    setInviteInputKey((key) => key + 1)
    requestAnimationFrame(() => {
      inviteContainerRef.current
        ?.querySelector<HTMLInputElement>('[data-slot="tags-input-field"]')
        ?.focus()
    })
  }

  async function handleInviteSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (inviteEmails.length === 0 || isInviting) return

    setIsInviting(true)
    setActionError(null)
    try {
      await onInvite?.(inviteEmails, inviteRole)
      setInviteEmails([])
      setSearchQuery("")
      setSuggestions([])
      setInviteInputKey((key) => key + 1)
    } catch (error: unknown) {
      setActionError(
        error instanceof Error ? error.message : "Failed to send invitations."
      )
    } finally {
      setIsInviting(false)
    }
  }

  async function handleCopyLink() {
    const targetUrl =
      currentLinkAccess.url ??
      linkUrl ??
      (typeof window !== "undefined" ? window.location.href : "")
    if (!targetUrl) return
    try {
      await copy(targetUrl, "share-link")
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  const resolvedRole = roles.includes(inviteRole) ? inviteRole : defaultRole
  const resolvedLinkRole = roles.includes(currentLinkAccess.role)
    ? currentLinkAccess.role
    : defaultRole
  const isCopied = copied === "share-link"

  const trigger = React.isValidElement<{
    type?: React.ButtonHTMLAttributes<HTMLButtonElement>["type"]
    onClick?: React.MouseEventHandler<HTMLElement>
    "aria-haspopup"?: React.AriaAttributes["aria-haspopup"]
    "aria-expanded"?: React.AriaAttributes["aria-expanded"]
  }>(children)
    ? React.cloneElement(children, {
        type: "button",
        "aria-haspopup": "dialog",
        "aria-expanded": isOpen,
        onClick: (event: React.MouseEvent<HTMLElement>) => {
          children.props.onClick?.(event)
          if (!event.defaultPrevented) {
            openerRef.current = event.currentTarget
            setIsOpen(true)
          }
        },
      })
    : children

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      {trigger}
      <DialogContent
        data-slot="share-dialog"
        className={cn("sm:max-w-lg", className)}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleInviteSubmit} className="flex flex-col gap-2">
          <Label htmlFor={inviteId}>Invite people</Label>
          <div
            ref={inviteContainerRef}
            className="relative flex flex-col gap-2 sm:flex-row sm:items-start"
          >
            <div className="relative min-w-0 flex-1">
              <TagsInput
                key={inviteInputKey}
                id={inviteId}
                value={inviteEmails}
                onValueChange={(next) => {
                  setInviteEmails(next)
                  setEmailError(null)
                }}
                validate={isValidEmail}
                placeholder="Add emails..."
                aria-invalid={emailError ? true : undefined}
                onInput={handleSearchInput}
                onKeyDown={handleInviteKeyDown}
              />

              {(isSearching || visibleSuggestions.length > 0) && (
                <div
                  role="listbox"
                  aria-label="Suggested people"
                  className="absolute right-0 left-0 z-20 mt-1 max-h-48 overflow-y-auto rounded-control border bg-popover p-1 text-popover-foreground shadow-md"
                >
                  {isSearching && visibleSuggestions.length === 0 ? (
                    <div className="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
                      <Loader2Icon
                        aria-hidden
                        className="size-3.5 animate-spin"
                      />
                      <span>Searching...</span>
                    </div>
                  ) : (
                    visibleSuggestions.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => pickSuggestion(person)}
                        className="flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-xs transition-colors outline-none hover:bg-accent hover:text-accent-foreground focus-visible:bg-accent focus-visible:text-accent-foreground"
                      >
                        <Avatar className="size-6 shrink-0">
                          {person.avatarUrl && (
                            <AvatarImage src={person.avatarUrl} alt="" />
                          )}
                          <AvatarFallback className="text-[10px] font-medium">
                            {initialsOf(person.name)}
                          </AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium text-foreground">
                            {person.name}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {person.email}
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <select
                aria-label="Invite role"
                value={resolvedRole}
                onChange={(event) => setInviteRole(event.target.value)}
                className={SELECT_CLASS}
              >
                {roles.map((role) => (
                  <option key={role} value={role}>
                    {formatRoleLabel(role)}
                  </option>
                ))}
              </select>
              <Button
                type="submit"
                size="sm"
                disabled={inviteEmails.length === 0 || isInviting}
              >
                {isInviting ? (
                  <Loader2Icon aria-hidden className="animate-spin" />
                ) : (
                  <UserPlusIcon aria-hidden />
                )}
                Invite
              </Button>
            </div>
          </div>

          {emailError && (
            <p role="alert" className="text-xs text-destructive">
              {emailError}
            </p>
          )}
          {actionError && (
            <p role="alert" className="text-xs text-destructive">
              {actionError}
            </p>
          )}
        </form>

        <div className="flex flex-col gap-2">
          <span className="text-xs font-medium text-muted-foreground">
            People with access ({members.length})
          </span>
          <ul className="flex max-h-52 flex-col gap-2 overflow-y-auto pr-1">
            {members.map((member) => (
              <li
                key={member.id}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <Avatar className="size-8 shrink-0">
                    {member.avatarUrl && (
                      <AvatarImage src={member.avatarUrl} alt="" />
                    )}
                    <AvatarFallback className="text-xs font-medium">
                      {initialsOf(member.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {member.name}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">
                      {member.email}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  <select
                    aria-label={`Role for ${member.name}`}
                    disabled={member.disabled}
                    value={member.role}
                    onChange={(event) =>
                      onRoleChange?.(member.id, event.target.value)
                    }
                    className={SELECT_CLASS}
                  >
                    {roles.map((role) => (
                      <option key={role} value={role}>
                        {formatRoleLabel(role)}
                      </option>
                    ))}
                  </select>
                  {onRemove && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove ${member.name}`}
                      disabled={member.disabled}
                      onClick={() => onRemove(member.id)}
                      className="size-control-sm text-muted-foreground hover:text-destructive"
                    >
                      <Trash2Icon className="size-3.5" />
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-2 rounded-control border bg-muted/30 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              {currentLinkAccess.visibility === "anyone" ? (
                <GlobeIcon
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
              ) : (
                <LockIcon
                  aria-hidden
                  className="size-4 text-muted-foreground"
                />
              )}
              <span>General access</span>
            </div>
            <div className="flex items-center gap-1.5">
              <select
                aria-label="Link access"
                value={currentLinkAccess.visibility}
                onChange={(event) =>
                  setLinkAccess({
                    ...currentLinkAccess,
                    visibility: event.target.value as ShareLinkVisibility,
                  })
                }
                className={SELECT_CLASS}
              >
                <option value="restricted">Restricted</option>
                <option value="anyone">Anyone with the link</option>
              </select>
              {currentLinkAccess.visibility === "anyone" && (
                <select
                  aria-label="Link role"
                  value={resolvedLinkRole}
                  onChange={(event) =>
                    setLinkAccess({
                      ...currentLinkAccess,
                      role: event.target.value,
                    })
                  }
                  className={SELECT_CLASS}
                >
                  {roles.map((role) => (
                    <option key={role} value={role}>
                      {formatRoleLabel(role)}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            {currentLinkAccess.visibility === "anyone"
              ? `Anyone on the internet with the link has ${resolvedLinkRole} access.`
              : "Only people with access can open with the link."}
          </p>
        </div>

        <DialogFooter className="sm:justify-between">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCopyLink}
          >
            {isCopied ? <CheckIcon aria-hidden /> : <Link2Icon aria-hidden />}
            {isCopied ? "Copied" : "Copy link"}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setIsOpen(false)}
          >
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { ShareDialog }
