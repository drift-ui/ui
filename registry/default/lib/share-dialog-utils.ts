export interface ShareMember {
  id: string
  name: string
  email: string
  avatarUrl?: string
  role: string
  disabled?: boolean
}

export interface SharePerson {
  id: string
  name: string
  email: string
  avatarUrl?: string
}

export type ShareLinkVisibility = "restricted" | "anyone"

export interface ShareLinkAccess {
  visibility: ShareLinkVisibility
  role: string
  url?: string
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim())
}

export function normalizeEmailList(emails: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of emails) {
    const email = raw.trim()
    const key = email.toLowerCase()
    if (!email || !isValidEmail(email) || seen.has(key)) continue
    seen.add(key)
    result.push(email)
  }
  return result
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

export function formatRoleLabel(role: string): string {
  if (!role) return ""
  return role.charAt(0).toUpperCase() + role.slice(1)
}

export function filterShareSuggestions(
  people: readonly SharePerson[],
  selectedEmails: readonly string[]
): SharePerson[] {
  const selectedSet = new Set(
    selectedEmails.map((email) => email.trim().toLowerCase())
  )
  return people.filter(
    (person) => !selectedSet.has(person.email.trim().toLowerCase())
  )
}
