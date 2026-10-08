import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type MilestoneType = 'Work Anniversary' | 'Certification' | 'Promotion' | 'Award'
export type MilestoneStatus = 'Upcoming' | 'Celebrated'

export interface Milestone {
  id: string
  personId: string
  type: MilestoneType
  title: string
  date: string
  status: MilestoneStatus
}

const STORAGE_KEY = 'typeb-hr.team-milestones.v1'

const seedMilestones: Milestone[] = [
  { id: 'tm1', personId: 'hashan-wijesinghe', type: 'Work Anniversary', title: '3 years at Type B', date: '2026-11-01', status: 'Upcoming' },
  { id: 'tm2', personId: 'devon-marsh', type: 'Promotion', title: 'Promoted to Senior Engineer', date: '2026-09-15', status: 'Celebrated' },
  { id: 'tm3', personId: 'yuki-tanaka', type: 'Certification', title: 'AWS Solutions Architect', date: '2026-09-28', status: 'Celebrated' },
  { id: 'tm4', personId: 'kwame-mensah', type: 'Work Anniversary', title: '2 years at Type B', date: '2026-10-20', status: 'Upcoming' },
  { id: 'tm5', personId: 'grace-kim', type: 'Award', title: 'Q3 Partnership MVP', date: '2026-10-01', status: 'Celebrated' },
  { id: 'tm6', personId: 'isabela-costa', type: 'Work Anniversary', title: '1 year at Type B', date: '2026-11-18', status: 'Upcoming' },
  { id: 'tm7', personId: 'felix-huber', type: 'Certification', title: 'Certified Scrum Master', date: '2026-08-12', status: 'Celebrated' },
]

function load(): Milestone[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Milestone[]
  } catch {
    // ignore
  }
  return seedMilestones
}

function save(items: Milestone[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: Milestone[] = load()
let listeners: Array<(m: Milestone[]) => void> = []

function setState(next: Milestone[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface MilestoneRow {
  id: string
  person_id: string
  type: MilestoneType
  title: string
  date: string
  status: MilestoneStatus
}

function fromRow(row: MilestoneRow): Milestone {
  return { id: row.id, personId: row.person_id, type: row.type, title: row.title, date: row.date, status: row.status }
}

function toRow(m: Milestone): MilestoneRow {
  return { id: m.id, person_id: m.personId, type: m.type, title: m.title, date: m.date, status: m.status }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('team_milestones').select('*').order('date')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as MilestoneRow)))
}

hydrateFromSupabase()

function syncUpsert(milestone: Milestone) {
  supabase
    .from('team_milestones')
    .upsert(toRow(milestone))
    .then(({ error }) => {
      if (error) showToast('Could not sync milestone to the server', 'danger')
    })
}

export function useTeamMilestones(): Milestone[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function markMilestoneCelebrated(id: string) {
  setState(state.map((m) => (m.id === id ? { ...m, status: 'Celebrated' } : m)))
  const updated = state.find((m) => m.id === id)
  if (updated) syncUpsert(updated)
}
