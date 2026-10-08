import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type OnboardingStage = 'Day 1' | 'Week 1' | '30 Days' | '60 Days' | '90 Days' | 'Completed'

export interface OnboardingCase {
  id: string
  personId: string
  startDate: string
  buddyId?: string
  stage: OnboardingStage
  progress: number
}

const STORAGE_KEY = 'typeb-hr.onboarding.v1'

const seedCases: OnboardingCase[] = [
  { id: 'on1', personId: 'priya-nair', startDate: '2026-09-10', buddyId: 'hashan-wijesinghe', stage: '30 Days', progress: 40 },
  { id: 'on2', personId: 'nabeel-syed', startDate: '2026-09-01', buddyId: 'ashkar-haris', stage: '60 Days', progress: 65 },
  { id: 'on3', personId: 'conor-burke-gaffney', startDate: '2026-09-28', buddyId: 'kwame-mensah', stage: 'Week 1', progress: 15 },
  { id: 'on4', personId: 'samuel-osei', startDate: '2026-07-15', buddyId: 'devon-marsh', stage: '90 Days', progress: 90 },
  { id: 'on5', personId: 'lucia-fernandez', startDate: '2026-06-01', buddyId: 'yuki-tanaka', stage: 'Completed', progress: 100 },
]

function load(): OnboardingCase[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as OnboardingCase[]
  } catch {
    // ignore
  }
  return seedCases
}

function save(items: OnboardingCase[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: OnboardingCase[] = load()
let listeners: Array<(c: OnboardingCase[]) => void> = []

function setState(next: OnboardingCase[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface OnboardingCaseRow {
  id: string
  person_id: string
  start_date: string
  buddy_id: string | null
  stage: OnboardingStage
  progress: number
}

function fromRow(row: OnboardingCaseRow): OnboardingCase {
  return { id: row.id, personId: row.person_id, startDate: row.start_date, buddyId: row.buddy_id ?? undefined, stage: row.stage, progress: row.progress }
}

function toRow(c: OnboardingCase): OnboardingCaseRow {
  return { id: c.id, person_id: c.personId, start_date: c.startDate, buddy_id: c.buddyId ?? null, stage: c.stage, progress: c.progress }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('onboarding_cases').select('*')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as OnboardingCaseRow)))
}

hydrateFromSupabase()

function syncUpsert(c: OnboardingCase) {
  supabase
    .from('onboarding_cases')
    .upsert(toRow(c))
    .then(({ error }) => {
      if (error) showToast('Could not sync onboarding case to the server', 'danger')
    })
}

export function useOnboardingCases(): OnboardingCase[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function startOnboarding(personId: string) {
  const newCase: OnboardingCase = {
    id: `on${Date.now()}`,
    personId,
    startDate: new Date().toISOString().slice(0, 10),
    stage: 'Day 1',
    progress: 5,
  }
  setState([newCase, ...state])
  syncUpsert(newCase)
  return newCase
}

export function advanceOnboardingStage(id: string) {
  const order: OnboardingStage[] = ['Day 1', 'Week 1', '30 Days', '60 Days', '90 Days', 'Completed']
  const advance = (c: OnboardingCase): OnboardingCase => {
    const idx = order.indexOf(c.stage)
    const nextStage = order[Math.min(idx + 1, order.length - 1)]
    const nextProgress = nextStage === 'Completed' ? 100 : Math.min(90, c.progress + 20)
    return { ...c, stage: nextStage, progress: nextProgress }
  }
  setState(state.map((c) => (c.id === id ? advance(c) : c)))
  const updated = state.find((c) => c.id === id)
  if (updated) syncUpsert(updated)
}
