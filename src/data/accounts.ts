import { useEffect, useState } from 'react'
import { loadDoc, saveDoc } from './jsonStore'

// Per-account switches (Settings → Accounts). Every account takes part in everything by default; an admin can hold
// one out of a feature — or mark it a utility account to hold it out of all of them at once (service and automation
// accounts that are not people). "Payroll" lives on the person record itself (payrollExcluded) so Payroll settings
// and Accounts always agree; the rest are stored here.

export type AccountFeature = 'directory' | 'resources' | 'timeReports'
export interface AccountFlags {
  utility: boolean
  directory: boolean
  resources: boolean
  timeReports: boolean
  signInBlocked: boolean
}

const KEY = 'typeb-hr.accounts.v1'
const DEFAULTS: AccountFlags = { utility: false, directory: true, resources: true, timeReports: true, signInBlocked: false }

let store: Record<string, Partial<AccountFlags>> = (() => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
})()
let listeners: Array<() => void> = []

function cache() {
  try {
    localStorage.setItem(KEY, JSON.stringify(store))
  } catch {
    // in-memory only
  }
  listeners.forEach((l) => l())
}

function commit(next: typeof store) {
  store = next
  cache()
  saveDoc('account_flags', 'all', store)
}

loadDoc<typeof store>(
  'account_flags',
  'all',
  (remote) => {
    store = remote
    cache()
  },
  () => (Object.keys(store).length ? store : null),
)

export function flagsFor(personId: string): AccountFlags {
  const f = { ...DEFAULTS, ...(store[personId] ?? {}) }
  // A utility account is held out of every feature at once.
  return f.utility ? { ...f, directory: false, resources: false, timeReports: false } : f
}

export function setAccountFlag(personId: string, key: keyof AccountFlags, value: boolean) {
  commit({ ...store, [personId]: { ...(store[personId] ?? {}), [key]: value } })
}

export function inDirectory(personId: string): boolean {
  return flagsFor(personId).directory
}

export function useAccounts(): void {
  const [, tick] = useState(0)
  useEffect(() => {
    const l = () => tick((n) => n + 1)
    listeners.push(l)
    return () => {
      listeners = listeners.filter((x) => x !== l)
    }
  }, [])
}
