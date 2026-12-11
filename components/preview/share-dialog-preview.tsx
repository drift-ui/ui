"use client"

import * as React from "react"
import { Share2Icon } from "lucide-react"

import { Button } from "@/registry/default/ui/button"
import {
  ShareDialog,
  type ShareLinkAccess,
  type ShareMember,
  type SharePerson,
} from "@/registry/default/ui/share-dialog"

const INITIAL_MEMBERS: ShareMember[] = [
  {
    id: "m1",
    name: "Noor Haddad",
    email: "noor@acme.dev",
    role: "owner",
    disabled: true,
  },
  {
    id: "m2",
    name: "Tomasz Wierzba",
    email: "tomasz@acme.dev",
    role: "editor",
  },
  {
    id: "m3",
    name: "Maya Patel",
    email: "maya@acme.dev",
    role: "viewer",
  },
]

const DIRECTORY: SharePerson[] = [
  { id: "p1", name: "Elena Rostova", email: "elena@acme.dev" },
  { id: "p2", name: "Marcus Chen", email: "marcus@acme.dev" },
  { id: "p3", name: "Sofia Lindqvist", email: "sofia@acme.dev" },
]

export function ShareDialogPreview() {
  const [members, setMembers] = React.useState<ShareMember[]>(INITIAL_MEMBERS)
  const [linkAccess, setLinkAccess] = React.useState<ShareLinkAccess>({
    visibility: "restricted",
    role: "viewer",
    url: "https://drift-ui.dev/docs/q4-roadmap",
  })

  async function searchPeople(query: string) {
    const q = query.toLowerCase()
    return DIRECTORY.filter(
      (person) =>
        person.name.toLowerCase().includes(q) ||
        person.email.toLowerCase().includes(q)
    )
  }

  function handleInvite(emails: string[], role: string) {
    setMembers((prev) => {
      const existing = new Set(prev.map((member) => member.email.toLowerCase()))
      const fresh = emails.filter((email) => !existing.has(email.toLowerCase()))
      return [
        ...prev,
        ...fresh.map((email) => ({
          id: email,
          name: email.split("@")[0],
          email,
          role,
        })),
      ]
    })
  }

  function handleRoleChange(memberId: string, role: string) {
    setMembers((prev) =>
      prev.map((member) =>
        member.id === memberId ? { ...member, role } : member
      )
    )
  }

  function handleRemove(memberId: string) {
    setMembers((prev) => prev.filter((member) => member.id !== memberId))
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <ShareDialog
        title="Share Q4 Roadmap"
        members={members}
        roles={["viewer", "editor", "owner"]}
        linkAccess={linkAccess}
        searchPeople={searchPeople}
        onInvite={handleInvite}
        onRoleChange={handleRoleChange}
        onRemove={handleRemove}
        onLinkAccessChange={setLinkAccess}
      >
        <Button variant="outline">
          <Share2Icon aria-hidden />
          Share
        </Button>
      </ShareDialog>
      <p className="text-xs text-muted-foreground">
        {members.length} {members.length === 1 ? "member" : "members"} ·{" "}
        {linkAccess.visibility === "anyone"
          ? `Anyone (${linkAccess.role})`
          : "Restricted"}
      </p>
    </div>
  )
}
