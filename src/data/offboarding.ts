import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type OffboardingStage = 'Notice Period' | 'Exit Interview' | 'Asset Return' | 'Final Settlement' | 'Completed'
export type OffboardingReason = 'Resignation' | 'Termination' | 'Retirement' | 'End of Contract'

export interface OffboardingCase {
  id: string
  personId: string
  lastWorkingDay: string
  reason: OffboardingReason
  stage: OffboardingStage
  progress: number
}

const STORAGE_KEY = 'typeb-hr.offboarding.v1'

const seedCases: OffboardingCase[] = [
  { id: 'ob1', personId: 'marcus-chen', lastWorkingDay: '2026-10-31', reason: 'Resignation', stage: 'Notice Period', progress: 20 },
  { id: 'ob2', personId: 'layla-haddad', lastWorkingDay: '2026-10-15', reason: 'Resignation', stage: 'Exit Interview', progress: 45 },
  { id: 'ob3', personId: 'viktor-petrov', lastWorkingDay: '2026-09-30', reason: 'End of Contract', stage: 'Asset Return', progress: 70 },
  { id: 'ob4', personId: 'samuel-osei', lastWorkingDay: '2026-09-20', reason: 'Resignation', stage: 'Final Settlement', progress: 90 },
  { id: 'ob5', personId: 'aaliyah-johnson', lastWorkingDay: '2026-08-31', reason: 'Resignation', stage: 'Completed', progress: 100 },
]

function load(): OffboardingCase[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as OffboardingCase[]
  } catch {
    // ignore
  }
  return seedCases
}

function save(items: OffboardingCase[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: OffboardingCase[] = load()
let listeners: Array<(c: OffboardingCase[]) => void> = []

function setState(next: OffboardingCase[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface OffboardingCaseRow {
  id: string
  person_id: string
  last_working_day: string
  reason: OffboardingReason
  stage: OffboardingStage
  progress: number
}

function fromRow(row: OffboardingCaseRow): OffboardingCase {
  return { id: row.id, personId: row.person_id, lastWorkingDay: row.last_working_day, reason: row.reason, stage: row.stage, progress: row.progress }
}

function toRow(c: OffboardingCase): OffboardingCaseRow {
  return { id: c.id, person_id: c.personId, last_working_day: c.lastWorkingDay, reason: c.reason, stage: c.stage, progress: c.progress }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('offboarding_cases').select('*')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as OffboardingCaseRow)))
}

hydrateFromSupabase()

function syncUpsert(c: OffboardingCase) {
  supabase
    .from('offboarding_cases')
    .upsert(toRow(c))
    .then(({ error }) => {
      if (error) showToast('Could not sync offboarding case to the server', 'danger')
    })
}

export function useOffboardingCases(): OffboardingCase[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function startOffboarding(personId: string) {
  const lastWorkingDay = new Date()
  lastWorkingDay.setDate(lastWorkingDay.getDate() + 30)
  const newCase: OffboardingCase = {
    id: `ob${Date.now()}`,
    personId,
    lastWorkingDay: lastWorkingDay.toISOString().slice(0, 10),
    reason: 'Resignation',
    stage: 'Notice Period',
    progress: 10,
  }
  setState([newCase, ...state])
  syncUpsert(newCase)
  return newCase
}

export function advanceOffboardingStage(id: string) {
  const order: OffboardingStage[] = ['Notice Period', 'Exit Interview', 'Asset Return', 'Final Settlement', 'Completed']
  const advance = (c: OffboardingCase): OffboardingCase => {
    const idx = order.indexOf(c.stage)
    const nextStage = order[Math.min(idx + 1, order.length - 1)]
    const nextProgress = nextStage === 'Completed' ? 100 : Math.min(90, c.progress + 20)
    return { ...c, stage: nextStage, progress: nextProgress }
  }
  setState(state.map((c) => (c.id === id ? advance(c) : c)))
  const updated = state.find((c) => c.id === id)
  if (updated) syncUpsert(updated)
}
