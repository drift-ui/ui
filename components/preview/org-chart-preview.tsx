"use client"

import * as React from "react"

import { Avatar, AvatarFallback } from "@/registry/default/ui/avatar"
import { OrgChart } from "@/registry/default/ui/org-chart"

type Employee = {
  id: string
  name: string
  title: string
  managerId: string | null
  dottedManagerId?: string
}

const EMPLOYEES: Employee[] = [
  {
    id: "ines",
    name: "Inés Duarte",
    title: "Chief Executive",
    managerId: null,
  },
  {
    id: "tomas",
    name: "Tomas Lindqvist",
    title: "VP Engineering",
    managerId: "ines",
  },
  { id: "amara", name: "Amara Osei", title: "VP Design", managerId: "ines" },
  {
    id: "rafael",
    name: "Rafael Moretti",
    title: "VP Sales",
    managerId: "ines",
  },
  { id: "wei", name: "Wei Zhang", title: "Platform Lead", managerId: "tomas" },
  {
    id: "noor",
    name: "Noor Haddad",
    title: "Product Eng Lead",
    managerId: "tomas",
  },
  {
    id: "jonas",
    name: "Jonas Weber",
    title: "Site Reliability",
    managerId: "wei",
  },
  {
    id: "lucia",
    name: "Lucía Ferrer",
    title: "Infrastructure",
    managerId: "wei",
  },
  {
    id: "kofi",
    name: "Kofi Mensah",
    title: "Frontend Engineer",
    managerId: "noor",
  },
  {
    id: "hana",
    name: "Hana Sato",
    title: "Backend Engineer",
    managerId: "noor",
  },
  {
    id: "elif",
    name: "Elif Kaya",
    title: "Design Systems",
    managerId: "amara",
    dottedManagerId: "noor",
  },
  {
    id: "owen",
    name: "Owen Gallagher",
    title: "Brand Designer",
    managerId: "amara",
  },
  {
    id: "sofia",
    name: "Sofia Petrova",
    title: "Account Executive",
    managerId: "rafael",
  },
  {
    id: "diego",
    name: "Diego Ramos",
    title: "Sales Engineer",
    managerId: "rafael",
  },
]

const getId = (employee: Employee) => employee.id
const getManagerId = (employee: Employee) => employee.managerId
const getDottedManagerId = (employee: Employee) => employee.dottedManagerId
const getName = (employee: Employee) => employee.name

function initialsOf(name: string) {
  return name
    .split(" ")
    .map((word) => word[0])
    .join("")
}

function EmployeeCard({ name, title }: Employee) {
  return (
    <div className="flex h-full items-center gap-3 rounded-box border bg-card px-3 text-card-foreground shadow-card">
      <Avatar aria-hidden className="size-9">
        <AvatarFallback className="text-xs font-medium">
          {initialsOf(name)}
        </AvatarFallback>
      </Avatar>
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{name}</p>
        <p className="truncate text-xs text-muted-foreground">{title}</p>
      </div>
    </div>
  )
}

const renderEmployee = (employee: Employee) => <EmployeeCard {...employee} />

export function OrgChartPreview() {
  const [employees, setEmployees] = React.useState(EMPLOYEES)

  return (
    <OrgChart
      aria-label="Company"
      nodes={employees}
      getId={getId}
      getParentId={getManagerId}
      getDottedParentId={getDottedManagerId}
      getLabel={getName}
      compact
      renderNode={renderEmployee}
      onReparent={(id, managerId) =>
        setEmployees((current) =>
          current.map((employee) =>
            employee.id === id ? { ...employee, managerId } : employee
          )
        )
      }
    />
  )
}
