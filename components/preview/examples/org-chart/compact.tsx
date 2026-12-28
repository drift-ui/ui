"use client"

import * as React from "react"

import { Label } from "@/registry/default/ui/label"
import { OrgChart } from "@/registry/default/ui/org-chart"

type Member = { id: string; name: string; role: string; leadId: string | null }

const TEAMS = [
  {
    lead: "Priya Raman",
    role: "Support, Americas",
    members: ["Caleb Ortiz", "June Park", "Mateo Silva", "Ruth Adler"],
  },
  {
    lead: "Henrik Dahl",
    role: "Support, Europe",
    members: ["Anouk Visser", "Piotr Nowak", "Giulia Conti"],
  },
  {
    lead: "Mei Tanaka",
    role: "Support, Asia Pacific",
    members: ["Arjun Nair", "Linh Tran", "Zoe Mitchell", "Farid Rahman"],
  },
]

const MEMBERS: Member[] = [
  { id: "head", name: "Grace Achieng", role: "Head of Support", leadId: null },
  ...TEAMS.flatMap(({ lead, role, members }) => [
    { id: lead, name: lead, role, leadId: "head" },
    ...members.map((name) => ({
      id: name,
      name,
      role: "Support Specialist",
      leadId: lead,
    })),
  ]),
]

const NODE_SIZE = { width: 184, height: 56 }
const getId = (member: Member) => member.id
const getLeadId = (member: Member) => member.leadId
const getName = (member: Member) => member.name

function renderMember({ name, role }: Member) {
  return (
    <div className="flex h-full flex-col justify-center rounded-box border bg-card px-3 text-card-foreground">
      <p className="truncate text-sm font-medium">{name}</p>
      <p className="truncate text-xs text-muted-foreground">{role}</p>
    </div>
  )
}

export function OrgChartCompactPreview() {
  const [isCompact, setIsCompact] = React.useState(true)
  const checkboxId = React.useId()

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="flex items-center gap-2">
        <input
          id={checkboxId}
          type="checkbox"
          checked={isCompact}
          onChange={(event) => setIsCompact(event.target.checked)}
          className="size-4 accent-primary"
        />
        <Label htmlFor={checkboxId}>Stack team members</Label>
      </div>
      <OrgChart
        aria-label="Support team"
        nodes={MEMBERS}
        getId={getId}
        getParentId={getLeadId}
        getLabel={getName}
        nodeSize={NODE_SIZE}
        compact={isCompact}
        renderNode={renderMember}
      />
    </div>
  )
}
