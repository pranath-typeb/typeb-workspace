import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type FormCategory = 'Onboarding' | 'Offboarding' | 'Leave' | 'Performance' | 'General'
export type FormStatus = 'Active' | 'Draft' | 'Archived'

export interface HrForm {
  id: string
  name: string
  category: FormCategory
  status: FormStatus
  responses: number
  lastUpdated: string
  ownerId: string
  description?: string
}

const STORAGE_KEY = 'typeb-hr.forms.v1'

const seedForms: HrForm[] = [
  { id: 'fm1', name: 'New Hire Welcome Survey', category: 'Onboarding', status: 'Active', responses: 24, lastUpdated: '2026-09-10', ownerId: 'fatima-al-sayed', description: 'Collects feedback on the first-week onboarding experience.' },
  { id: 'fm2', name: 'Exit Interview', category: 'Offboarding', status: 'Active', responses: 6, lastUpdated: '2026-08-22', ownerId: 'fatima-al-sayed', description: 'Standard exit interview questionnaire for departing employees.' },
  { id: 'fm3', name: 'Leave Extension Request', category: 'Leave', status: 'Active', responses: 3, lastUpdated: '2026-09-18', ownerId: 'amina-diallo', description: 'For employees requesting to extend an already-approved leave.' },
  { id: 'fm4', name: 'Quarterly Self-Review', category: 'Performance', status: 'Draft', responses: 0, lastUpdated: '2026-09-25', ownerId: 'rohan-kapoor', description: 'Self-assessment form for the Q4 performance review cycle.' },
  { id: 'fm5', name: 'Equipment Request Form', category: 'General', status: 'Active', responses: 41, lastUpdated: '2026-07-14', ownerId: 'fatima-al-sayed', description: 'Request a new laptop, monitor, or other equipment.' },
  { id: 'fm6', name: '90-Day Check-in', category: 'Onboarding', status: 'Archived', responses: 18, lastUpdated: '2026-04-02', ownerId: 'amina-diallo', description: 'Retired in favor of the new onboarding check-in flow.' },
]

function load(): HrForm[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as HrForm[]
  } catch {
    // ignore
  }
  return seedForms
}

function save(items: HrForm[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: HrForm[] = load()
let listeners: Array<(f: HrForm[]) => void> = []

function setState(next: HrForm[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface HrFormRow {
  id: string
  name: string
  category: FormCategory
  status: FormStatus
  responses: number
  last_updated: string
  owner_id: string
  description: string | null
}

function fromRow(row: HrFormRow): HrForm {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    status: row.status,
    responses: row.responses,
    lastUpdated: row.last_updated,
    ownerId: row.owner_id,
    description: row.description ?? undefined,
  }
}

function toRow(f: HrForm): HrFormRow {
  return {
    id: f.id,
    name: f.name,
    category: f.category,
    status: f.status,
    responses: f.responses,
    last_updated: f.lastUpdated,
    owner_id: f.ownerId,
    description: f.description ?? null,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('hr_forms').select('*').order('last_updated', { ascending: false })
  if (error || !data) return
  setState(data.map((row) => fromRow(row as HrFormRow)))
}

hydrateFromSupabase()

function syncUpsert(form: HrForm) {
  supabase
    .from('hr_forms')
    .upsert(toRow(form))
    .then(({ error }) => {
      if (error) showToast('Could not sync form to the server', 'danger')
    })
}

export function useHrForms(): HrForm[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function addHrForm(input: { name: string; category: FormCategory; ownerId: string; description?: string }) {
  const form: HrForm = {
    id: `fm${Date.now()}`,
    name: input.name,
    category: input.category,
    status: 'Draft',
    responses: 0,
    lastUpdated: new Date().toISOString().slice(0, 10),
    ownerId: input.ownerId,
    description: input.description,
  }
  setState([form, ...state])
  syncUpsert(form)
  return form
}

export function updateHrFormStatus(id: string, status: FormStatus) {
  setState(state.map((f) => (f.id === id ? { ...f, status } : f)))
  const updated = state.find((f) => f.id === id)
  if (updated) syncUpsert(updated)
}
