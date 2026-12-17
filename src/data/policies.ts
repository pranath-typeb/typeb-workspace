import { useEffect, useState } from 'react'
import { CURRENT_USER_ID } from './people'
import { supabase } from '../lib/supabaseClient'
import { showToast } from './toast'

// Shared by PoliciesAdmin.tsx (Manage) and Policies.tsx (My HR) so publishing/archiving a
// policy or acknowledging it is visible from both sides.

export type PolicyCategory = 'Code of Conduct' | 'Leave' | 'IT & Security' | 'Benefits' | 'General'
export type PolicyStatus = 'Published' | 'Draft' | 'Archived'

export interface Policy {
  id: string
  title: string
  category: PolicyCategory
  version: string
  status: PolicyStatus
  lastUpdated: string
  ownerId: string
  body: string
  acknowledgedBy: string[] // personIds
}

export const POLICY_CATEGORIES: PolicyCategory[] = ['Code of Conduct', 'Leave', 'IT & Security', 'Benefits', 'General']

const seedPolicies: Policy[] = [
  {
    id: 'pl1',
    title: 'Code of Conduct',
    category: 'Code of Conduct',
    version: 'v3.1',
    status: 'Published',
    lastUpdated: '2026-06-01',
    ownerId: 'fatima-al-sayed',
    body: 'Sets the standard of professional behavior expected of everyone at Type B — respect, honesty, and accountability in every interaction with colleagues, clients, and partners.',
    acknowledgedBy: ['pranath-b', 'hashan-wijesinghe', 'ajith-pathmanathan', 'ashkar-haris', 'devon-marsh'],
  },
  {
    id: 'pl2',
    title: 'Leave & Time Off Policy',
    category: 'Leave',
    version: 'v2.0',
    status: 'Published',
    lastUpdated: '2026-08-15',
    ownerId: 'amina-diallo',
    body: 'Covers PTO accrual, carry-over limits, LIEU days, sick leave, and the dual Line Manager + HR/Admin approval process for every request.',
    acknowledgedBy: ['pranath-b', 'hashan-wijesinghe'],
  },
  {
    id: 'pl3',
    title: 'Acceptable Use & Security Policy',
    category: 'IT & Security',
    version: 'v1.4',
    status: 'Published',
    lastUpdated: '2026-05-20',
    ownerId: 'fatima-al-sayed',
    body: 'Rules for company devices, password management, data handling, and reporting a suspected security incident.',
    acknowledgedBy: [],
  },
  {
    id: 'pl4',
    title: 'Health Benefits Guide',
    category: 'Benefits',
    version: 'v1.0',
    status: 'Draft',
    lastUpdated: '2026-09-22',
    ownerId: 'rohan-kapoor',
    body: 'An overview of the health insurance plan, enrollment windows, and how to file a claim.',
    acknowledgedBy: [],
  },
  {
    id: 'pl5',
    title: 'Remote Work Policy',
    category: 'General',
    version: 'v2.2',
    status: 'Published',
    lastUpdated: '2026-07-10',
    ownerId: 'amina-diallo',
    body: 'Expectations for working remotely — core hours, equipment stipends, and security requirements for home setups.',
    acknowledgedBy: ['hashan-wijesinghe'],
  },
  {
    id: 'pl6',
    title: 'Legacy Travel Policy',
    category: 'General',
    version: 'v1.0',
    status: 'Archived',
    lastUpdated: '2025-01-15',
    ownerId: 'fatima-al-sayed',
    body: 'Superseded — kept for reference only.',
    acknowledgedBy: [],
  },
]

let state: Policy[] = seedPolicies
let listeners: Array<(p: Policy[]) => void> = []

function setState(next: Policy[]) {
  state = next
  listeners.forEach((l) => l(state))
}

interface PolicyRow {
  id: string
  title: string
  category: PolicyCategory
  version: string
  status: PolicyStatus
  last_updated: string
  owner_id: string
  body: string
  acknowledged_by: string[]
}

function fromRow(row: PolicyRow): Policy {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    version: row.version,
    status: row.status,
    lastUpdated: row.last_updated,
    ownerId: row.owner_id,
    body: row.body,
    acknowledgedBy: row.acknowledged_by ?? [],
  }
}

function toRow(p: Policy): PolicyRow {
  return {
    id: p.id,
    title: p.title,
    category: p.category,
    version: p.version,
    status: p.status,
    last_updated: p.lastUpdated,
    owner_id: p.ownerId,
    body: p.body,
    acknowledged_by: p.acknowledgedBy,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('policies').select('*')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as PolicyRow)))
}

hydrateFromSupabase()

function syncUpsert(policy: Policy) {
  supabase
    .from('policies')
    .upsert(toRow(policy))
    .then(({ error }) => {
      if (error) showToast('Could not sync policy to the server', 'danger')
    })
}

export function usePolicies(): Policy[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function addPolicy(input: Omit<Policy, 'id' | 'acknowledgedBy'>) {
  const policy: Policy = { ...input, id: `pl${Date.now()}`, acknowledgedBy: [] }
  setState([policy, ...state])
  syncUpsert(policy)
  return policy
}

export function updatePolicyStatus(id: string, status: PolicyStatus) {
  setState(state.map((p) => (p.id === id ? { ...p, status } : p)))
  const updated = state.find((p) => p.id === id)
  if (updated) syncUpsert(updated)
}

export function acknowledgePolicy(id: string, personId: string = CURRENT_USER_ID) {
  setState(state.map((p) => (p.id === id && !p.acknowledgedBy.includes(personId) ? { ...p, acknowledgedBy: [...p.acknowledgedBy, personId] } : p)))
  const updated = state.find((p) => p.id === id)
  if (updated) syncUpsert(updated)
}
