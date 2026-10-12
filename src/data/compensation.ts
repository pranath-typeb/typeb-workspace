import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type Band = 'L1' | 'L2' | 'L3' | 'L4' | 'L5'
export type CompStatus = 'On Track' | 'Review Due' | 'Increase Pending'

export interface CompRecord {
  personId: string
  monthlySalary: number
  band: Band
  lastReview: string
  nextReview: string
  status: CompStatus
  proposedSalary?: number
  proposedEffective?: string
}

const STORAGE_KEY = 'typeb-hr.compensation.v1'

const seedRecords: CompRecord[] = [
  { personId: 'hashan-wijesinghe', monthlySalary: 2200, band: 'L4', lastReview: '2026-01-15', nextReview: '2027-01-15', status: 'On Track' },
  { personId: 'ajith-pathmanathan', monthlySalary: 1450, band: 'L2', lastReview: '2025-10-01', nextReview: '2026-10-01', status: 'Review Due' },
  { personId: 'ashkar-haris', monthlySalary: 1600, band: 'L2', lastReview: '2026-02-01', nextReview: '2027-02-01', status: 'On Track' },
  { personId: 'devon-marsh', monthlySalary: 5200, band: 'L5', lastReview: '2025-09-15', nextReview: '2026-09-15', status: 'Increase Pending', proposedSalary: 5600, proposedEffective: '2026-11-01' },
  { personId: 'isabela-costa', monthlySalary: 3100, band: 'L3', lastReview: '2026-03-01', nextReview: '2027-03-01', status: 'On Track' },
  { personId: 'kwame-mensah', monthlySalary: 2900, band: 'L3', lastReview: '2025-08-01', nextReview: '2026-08-01', status: 'Review Due' },
  { personId: 'nadia-rahman', monthlySalary: 2600, band: 'L3', lastReview: '2026-04-10', nextReview: '2027-04-10', status: 'On Track' },
  { personId: 'felix-huber', monthlySalary: 3400, band: 'L4', lastReview: '2025-11-01', nextReview: '2026-11-01', status: 'Review Due' },
  { personId: 'yuki-tanaka', monthlySalary: 3000, band: 'L3', lastReview: '2026-01-20', nextReview: '2027-01-20', status: 'On Track' },
]

function load(): CompRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as CompRecord[]
  } catch {
    // ignore
  }
  return seedRecords
}

function save(items: CompRecord[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: CompRecord[] = load()
let listeners: Array<(r: CompRecord[]) => void> = []

function setState(next: CompRecord[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface CompRecordRow {
  person_id: string
  monthly_salary: number
  band: Band
  last_review: string
  next_review: string
  status: CompStatus
  proposed_salary: number | null
  proposed_effective: string | null
}

function fromRow(row: CompRecordRow): CompRecord {
  return {
    personId: row.person_id,
    monthlySalary: row.monthly_salary,
    band: row.band,
    lastReview: row.last_review,
    nextReview: row.next_review,
    status: row.status,
    proposedSalary: row.proposed_salary ?? undefined,
    proposedEffective: row.proposed_effective ?? undefined,
  }
}

function toRow(r: CompRecord): CompRecordRow {
  return {
    person_id: r.personId,
    monthly_salary: r.monthlySalary,
    band: r.band,
    last_review: r.lastReview,
    next_review: r.nextReview,
    status: r.status,
    proposed_salary: r.proposedSalary ?? null,
    proposed_effective: r.proposedEffective ?? null,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('compensation_records').select('*')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as CompRecordRow)))
}

hydrateFromSupabase()

function syncUpsert(record: CompRecord) {
  supabase
    .from('compensation_records')
    .upsert(toRow(record))
    .then(({ error }) => {
      if (error) showToast('Could not sync compensation record to the server', 'danger')
    })
}

export function useCompensationRecords(): CompRecord[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function proposeIncrease(personId: string, proposedSalary: number, proposedEffective: string) {
  setState(state.map((r) => (r.personId === personId ? { ...r, status: 'Increase Pending', proposedSalary, proposedEffective } : r)))
  const updated = state.find((r) => r.personId === personId)
  if (updated) syncUpsert(updated)
}


// A running log of salary changes, kept in this browser (there is no history table yet).
export interface CompChange {
  personId: string
  date: string
  from: number
  to: number
  action: 'Approved' | 'Rejected'
}
const HISTORY_KEY = 'typeb-hr.comp-history.v1'
let history: CompChange[] = (() => {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') as CompChange[]
  } catch {
    return []
  }
})()
let historyListeners: Array<(h: CompChange[]) => void> = []

function logChange(change: CompChange) {
  history = [change, ...history]
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
  } catch {
    // storage unavailable — in-memory only
  }
  historyListeners.forEach((l) => l(history))
}

export function useCompensationHistory(): CompChange[] {
  const [value, setValue] = useState(history)
  useEffect(() => {
    historyListeners.push(setValue)
    return () => {
      historyListeners = historyListeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function decideIncrease(personId: string, decision: 'Approved' | 'Rejected') {
  const record = state.find((r) => r.personId === personId)
  if (!record || record.proposedSalary === undefined) return
  const today = new Date().toISOString().slice(0, 10)
  logChange({ personId, date: today, from: record.monthlySalary, to: record.proposedSalary, action: decision })
  const next: CompRecord = decision === 'Approved'
    ? { ...record, monthlySalary: record.proposedSalary, lastReview: today, status: 'On Track', proposedSalary: undefined, proposedEffective: undefined }
    : { ...record, status: 'On Track', proposedSalary: undefined, proposedEffective: undefined }
  setState(state.map((r) => (r.personId === personId ? next : r)))
  syncUpsert(next)
}
