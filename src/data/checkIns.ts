import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type CheckInStatus = 'Scheduled' | 'Completed' | 'Overdue'

export interface CheckIn {
  id: string
  personId: string
  managerId: string
  scheduledDate: string
  status: CheckInStatus
  notes?: string
}

const STORAGE_KEY = 'typeb-hr.check-ins.v1'

const seedCheckIns: CheckIn[] = [
  { id: 'ci1', personId: 'ajith-pathmanathan', managerId: 'hashan-wijesinghe', scheduledDate: '2026-10-10', status: 'Scheduled' },
  { id: 'ci2', personId: 'ashkar-haris', managerId: 'hashan-wijesinghe', scheduledDate: '2026-09-20', status: 'Completed', notes: 'On track, discussed Q4 goals.' },
  { id: 'ci3', personId: 'priya-nair', managerId: 'hashan-wijesinghe', scheduledDate: '2026-09-15', status: 'Overdue' },
  { id: 'ci4', personId: 'isabela-costa', managerId: 'devon-marsh', scheduledDate: '2026-10-05', status: 'Scheduled' },
  { id: 'ci5', personId: 'kwame-mensah', managerId: 'devon-marsh', scheduledDate: '2026-09-10', status: 'Completed', notes: 'Discussed promotion readiness.' },
  { id: 'ci6', personId: 'nadia-rahman', managerId: 'felix-huber', scheduledDate: '2026-09-18', status: 'Overdue' },
  { id: 'ci7', personId: 'yuki-tanaka', managerId: 'felix-huber', scheduledDate: '2026-10-12', status: 'Scheduled' },
]

function load(): CheckIn[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as CheckIn[]
  } catch {
    // ignore
  }
  return seedCheckIns
}

function save(items: CheckIn[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: CheckIn[] = load()
let listeners: Array<(c: CheckIn[]) => void> = []

function setState(next: CheckIn[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface CheckInRow {
  id: string
  person_id: string
  manager_id: string
  scheduled_date: string
  status: CheckInStatus
  notes: string | null
}

function fromRow(row: CheckInRow): CheckIn {
  return {
    id: row.id,
    personId: row.person_id,
    managerId: row.manager_id,
    scheduledDate: row.scheduled_date,
    status: row.status,
    notes: row.notes ?? undefined,
  }
}

function toRow(c: CheckIn): CheckInRow {
  return {
    id: c.id,
    person_id: c.personId,
    manager_id: c.managerId,
    scheduled_date: c.scheduledDate,
    status: c.status,
    notes: c.notes ?? null,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('check_ins').select('*').order('scheduled_date')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as CheckInRow)))
}

hydrateFromSupabase()

function syncUpsert(checkIn: CheckIn) {
  supabase
    .from('check_ins')
    .upsert(toRow(checkIn))
    .then(({ error }) => {
      if (error) showToast('Could not sync check-in to the server', 'danger')
    })
}

export function useCheckIns(): CheckIn[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function completeCheckIn(id: string, notes?: string) {
  setState(state.map((c) => (c.id === id ? { ...c, status: 'Completed', notes: notes?.trim() || undefined } : c)))
  const updated = state.find((c) => c.id === id)
  if (updated) syncUpsert(updated)
}

export function addCheckIn(input: { personId: string; managerId: string; scheduledDate: string }): CheckIn {
  const checkIn: CheckIn = { id: `ci${Date.now()}`, status: 'Scheduled', ...input }
  setState([...state, checkIn])
  syncUpsert(checkIn)
  return checkIn
}
