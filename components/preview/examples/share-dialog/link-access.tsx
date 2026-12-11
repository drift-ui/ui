"use client"

import * as React from "react"
import { GlobeIcon } from "lucide-react"

import { Button } from "@/registry/default/ui/button"
import {
  ShareDialog,
  type ShareLinkAccess,
  type ShareMember,
} from "@/registry/default/ui/share-dialog"

const MEMBERS: ShareMember[] = [
  {
    id: "m1",
    name: "Noor Haddad",
    email: "noor@acme.dev",
    role: "owner",
    disabled: true,
  },
]

export function ShareDialogLinkAccessPreview() {
  const [linkAccess, setLinkAccess] = React.useState<ShareLinkAccess>({
    visibility: "anyone",
    role: "viewer",
    url: "https://drift-ui.dev/share/public-board",
  })

  return (
    <ShareDialog
      title="Share public board"
      description="Anyone with the link can access this board."
      members={MEMBERS}
      roles={["viewer", "editor", "owner"]}
      linkRoles={["viewer", "editor"]}
      linkAccess={linkAccess}
      onLinkAccessChange={setLinkAccess}
    >
      <Button variant="outline">
        <GlobeIcon aria-hidden />
        Anyone with link
      </Button>
    </ShareDialog>
  )
}
