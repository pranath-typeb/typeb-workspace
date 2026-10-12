import { useEffect, useState } from 'react'
import { people, CURRENT_USER_ID } from './people'
import { SESSION_ROLE, type Role } from './session'
import { loadDoc, saveDoc } from './jsonStore'

// Who may do what. Four roles, one rule of scope:
//   member   → only their own records
//   manager  → themselves + their direct reports (the "line")
//   hr       → every person, every HR workflow
//   admin    → everything, plus access control
// Admins can fine-tune HR per person (some capabilities start switched off for HR and can be granted
// to a specific HR user, or taken away) — see Settings → Access.

export type Cap =
  | 'time.approve'
  | 'time.viewTeam'
  | 'leave.approve'
  | 'hr.manage' // letter desk, templates, holidays, forms, referrals, check-ins, milestones
  | 'hr.lifecycle' // pre-onboarding, onboarding, offboarding
  | 'hr.policies'
  | 'hr.compensation'
  | 'hr.finance'
  | 'payroll.manage'
  | 'people.records'
  | 'people.insights'
  | 'projects.create'
  | 'projects.staffing'
  | 'clients.manage'
  | 'analytics.view'
  | 'access.manage'
  | 'hub.manage'

export interface CapDef {
  cap: Cap
  label: string
  desc: string
  group: 'Time & leave' | 'HR' | 'People' | 'Payroll' | 'Projects' | 'Workspace'
}

export const CAPS: CapDef[] = [
  { cap: 'time.approve', label: 'Approve timesheets', desc: 'Approve or send back submitted weeks', group: 'Time & leave' },
  { cap: 'time.viewTeam', label: 'See team timesheets & reporting', desc: 'Timesheets and reports beyond your own', group: 'Time & leave' },
  { cap: 'leave.approve', label: 'Approve leave', desc: 'Line Manager track for a team, HR track for everyone', group: 'Time & leave' },
  { cap: 'hr.manage', label: 'Run HR workflows', desc: 'Letter desk, templates, holidays, forms, referrals, check-ins', group: 'HR' },
  { cap: 'hr.lifecycle', label: 'Manage joiners & leavers', desc: 'Pre-onboarding, onboarding and offboarding', group: 'HR' },
  { cap: 'hr.policies', label: 'Publish policies', desc: 'Create, publish and archive policies', group: 'HR' },
  { cap: 'hr.compensation', label: 'See compensation', desc: 'Salary bands and pay details', group: 'HR' },
  { cap: 'hr.finance', label: 'Handle finance support', desc: 'Advances and financial-support requests', group: 'HR' },
  { cap: 'payroll.manage', label: 'Run payroll', desc: 'Pay periods, reviews, edits and invoices', group: 'Payroll' },
  { cap: 'people.records', label: 'Open employee records', desc: 'Private details: bank, emergency contact, ID', group: 'People' },
  { cap: 'people.insights', label: 'See people insights', desc: 'Headcount and workforce analytics', group: 'People' },
  { cap: 'projects.create', label: 'Create projects', desc: 'Start and edit projects', group: 'Projects' },
  { cap: 'projects.staffing', label: 'Staff projects', desc: 'Assign people and commit hours', group: 'Projects' },
  { cap: 'clients.manage', label: 'Manage clients', desc: 'Add and edit client accounts', group: 'Projects' },
  { cap: 'analytics.view', label: 'See analytics', desc: 'Capacity and utilisation', group: 'Workspace' },
  { cap: 'hub.manage', label: 'Manage Hub content', desc: 'Publish documents, knowledge and shared-access tools', group: 'Workspace' },
  { cap: 'access.manage', label: 'Manage access', desc: 'Change roles and what HR can do', group: 'Workspace' },
]

const ALL: Cap[] = CAPS.map((c) => c.cap)

// What each role has before any admin fine-tuning.
export const ROLE_CAPS: Record<Role, Cap[]> = {
  member: [],
  manager: ['time.approve', 'time.viewTeam', 'leave.approve', 'projects.create', 'projects.staffing', 'analytics.view', 'people.insights'],
  hr: ALL.filter((c) => !['access.manage', 'payroll.manage', 'hr.compensation'].includes(c)),
  admin: ALL,
}

// Capabilities an admin can switch on/off for an individual HR user. Everything else on an HR role is fixed.
export const HR_GRANTABLE: Cap[] = ['payroll.manage', 'hr.compensation', 'hr.finance', 'people.records', 'hr.lifecycle', 'hr.policies', 'projects.create', 'clients.manage']

// ---- admin overrides for HR people (persisted) ----
const KEY = 'typeb-hr.access.v1'
type Overrides = Record<string, Partial<Record<Cap, boolean>>> // personId → cap → on/off
let overrides: Overrides = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
})()
let listeners: Array<() => void> = []

function persistOverrides() {
  try {
    localStorage.setItem(KEY, JSON.stringify(overrides))
  } catch {
    // ignore
  }
  saveDoc('access_overrides', 'all', overrides)
  listeners.forEach((l) => l())
}

loadDoc<Overrides>(
  'access_overrides',
  'all',
  (remote) => {
    overrides = remote
    try {
      localStorage.setItem(KEY, JSON.stringify(overrides))
    } catch {
      // ignore
    }
    listeners.forEach((l) => l())
  },
  () => (Object.keys(overrides).length ? overrides : null),
)

export function setHrGrant(personId: string, cap: Cap, on: boolean) {
  const defaultOn = ROLE_CAPS.hr.includes(cap)
  const next = { ...overrides, [personId]: { ...(overrides[personId] ?? {}) } }
  if (on === defaultOn) delete next[personId][cap]
  else next[personId][cap] = on
  if (Object.keys(next[personId]).length === 0) delete next[personId]
  overrides = next
  persistOverrides()
}

export function resetHrGrants(personId: string) {
  const next = { ...overrides }
  delete next[personId]
  overrides = next
  persistOverrides()
}

export function hrGrantFor(personId: string, cap: Cap): boolean {
  const o = overrides[personId]?.[cap]
  return o === undefined ? ROLE_CAPS.hr.includes(cap) : o
}

export function hrOverrideCount(personId: string): number {
  return Object.keys(overrides[personId] ?? {}).length
}

function useAccessTick() {
  const [, setN] = useState(0)
  useEffect(() => {
    const l = () => setN((n) => n + 1)
    listeners.push(l)
    return () => {
      listeners = listeners.filter((x) => x !== l)
    }
  }, [])
}

// ---- the check ----
export function can(cap: Cap, role: Role = SESSION_ROLE, personId: string = CURRENT_USER_ID): boolean {
  if (role === 'hr') return hrGrantFor(personId, cap)
  return ROLE_CAPS[role].includes(cap)
}

export function useCan(cap: Cap): boolean {
  useAccessTick()
  return can(cap)
}

export function useRole(): Role {
  return SESSION_ROLE
}

// ---- scope: whose records can I see? ----
export function directReportIds(managerId: string = CURRENT_USER_ID): string[] {
  return people.filter((p) => p.managerId === managerId).map((p) => p.id)
}

// Everyone below a manager, at any depth (used for "my line").
export function lineIds(managerId: string = CURRENT_USER_ID): string[] {
  const out: string[] = []
  const walk = (id: string) => {
    for (const p of people) {
      if (p.managerId === id && !out.includes(p.id)) {
        out.push(p.id)
        walk(p.id)
      }
    }
  }
  walk(managerId)
  return out
}

// null = unrestricted. Otherwise the set of person ids this user may see for team-level views.
export function teamScope(): string[] | null {
  if (SESSION_ROLE === 'admin' || SESSION_ROLE === 'hr') return null
  if (SESSION_ROLE === 'manager') return [CURRENT_USER_ID, ...directReportIds()]
  return [CURRENT_USER_ID]
}

export function inScope(personId: string): boolean {
  const s = teamScope()
  return s === null || s.includes(personId)
}

export function scopeLabel(): string {
  if (SESSION_ROLE === 'manager') return `Your team · ${directReportIds().length} direct reports`
  if (SESSION_ROLE === 'member') return 'Only you'
  return 'Everyone'
}

// People who hold each elevated role in this workspace (what the login picker and Access page show).
export const HR_TEAM_IDS = ['amina-diallo', 'fatima-al-sayed', 'rohan-kapoor']
export const ADMIN_IDS = ['pranath-b']
