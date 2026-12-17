import { useEffect, useState } from 'react'
import { CURRENT_USER_ID } from './people'
import { loadDoc, saveDoc } from './jsonStore'

// Dashboard "Quick links": the pages and sites a person wants one tap away. Per person, saved to the database.
export interface QuickLink {
  id: string
  label: string
  to: string // app path ("/time") or full URL ("https://…")
}

// Everything that can be pinned from "View all".
export const LINK_CATALOG: QuickLink[] = [
  { id: 'c-time', label: 'My time', to: '/time' },
  { id: 'c-timesheets', label: 'Timesheets', to: '/time/timesheets' },
  { id: 'c-leave', label: 'Request leave', to: '/hr/leave' },
  { id: 'c-letters', label: 'My letters', to: '/hr/letters' },
  { id: 'c-policies', label: 'Policies', to: '/hr/policies' },
  { id: 'c-benefits', label: 'Benefits', to: '/hr/benefits' },
  { id: 'c-expenses', label: 'Log an expense', to: '/hr/expenses' },
  { id: 'c-payslips', label: 'My payroll', to: '/payroll/my' },
  { id: 'c-projects', label: 'Projects', to: '/projects' },
  { id: 'c-directory', label: 'People directory', to: '/people' },
  { id: 'c-calendar', label: 'Company calendar', to: '/calendar' },
  { id: 'c-hub', label: 'Hub library', to: '/hub' },
  { id: 'c-access', label: 'Request tool access', to: '/hub/access' },
  { id: 'c-focus', label: 'Focus timer', to: '/focus' },
]

const key = () => `typeb-hr.quick-links.v1.${CURRENT_USER_ID}`
let state: QuickLink[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(key()) || '[]')
  } catch {
    return []
  }
})()
let listeners: Array<(l: QuickLink[]) => void> = []

function cache() {
  try {
    localStorage.setItem(key(), JSON.stringify(state))
  } catch {
    // in-memory only
  }
  listeners.forEach((l) => l(state))
}

function commit(next: QuickLink[]) {
  state = next
  cache()
  saveDoc('quick_links', CURRENT_USER_ID, state)
}

loadDoc<QuickLink[]>(
  'quick_links',
  CURRENT_USER_ID,
  (remote) => {
    state = remote
    cache()
  },
  () => (state.length ? state : null),
)

export function useQuickLinks(): QuickLink[] {
  const [v, setV] = useState(state)
  useEffect(() => {
    listeners.push(setV)
    return () => {
      listeners = listeners.filter((l) => l !== setV)
    }
  }, [])
  return v
}

export function addQuickLink(link: Omit<QuickLink, 'id'>) {
  if (state.some((l) => l.to === link.to)) return
  commit([...state, { ...link, id: `ql${Date.now().toString(36)}` }])
}
export function removeQuickLink(to: string) {
  commit(state.filter((l) => l.to !== to))
}
