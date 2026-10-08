import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'
import type { Department } from './people'

export type DocStatus = 'Pending' | 'Submitted' | 'Verified'

export interface PreOnboardingCandidate {
  id: string
  candidateName: string
  role: string
  department: Department
  offerAcceptedDate: string
  startDate: string
  documentsStatus: DocStatus
}

const STORAGE_KEY = 'typeb-hr.pre-onboarding.v1'

const seedCandidates: PreOnboardingCandidate[] = [
  { id: 'pb1', candidateName: 'Owen Whitfield', role: 'Senior Backend Engineer', department: 'Technology', offerAcceptedDate: '2026-09-18', startDate: '2026-11-02', documentsStatus: 'Submitted' },
  { id: 'pb2', candidateName: 'Marcus Delgado', role: 'DevOps Engineer', department: 'Technology', offerAcceptedDate: '2026-09-05', startDate: '2026-10-12', documentsStatus: 'Verified' },
  { id: 'pb3', candidateName: 'Lena Markovic', role: 'Account Manager', department: 'Growth', offerAcceptedDate: '2026-08-20', startDate: '2026-10-05', documentsStatus: 'Verified' },
  { id: 'pb4', candidateName: 'Hana Suzuki', role: 'People Ops Associate', department: 'People', offerAcceptedDate: '2026-09-25', startDate: '2026-11-16', documentsStatus: 'Pending' },
]

function load(): PreOnboardingCandidate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as PreOnboardingCandidate[]
  } catch {
    // ignore
  }
  return seedCandidates
}

function save(items: PreOnboardingCandidate[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: PreOnboardingCandidate[] = load()
let listeners: Array<(c: PreOnboardingCandidate[]) => void> = []

function setState(next: PreOnboardingCandidate[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface CandidateRow {
  id: string
  candidate_name: string
  role: string
  department: Department
  offer_accepted_date: string
  start_date: string
  documents_status: DocStatus
}

function fromRow(row: CandidateRow): PreOnboardingCandidate {
  return {
    id: row.id,
    candidateName: row.candidate_name,
    role: row.role,
    department: row.department,
    offerAcceptedDate: row.offer_accepted_date,
    startDate: row.start_date,
    documentsStatus: row.documents_status,
  }
}

function toRow(c: PreOnboardingCandidate): CandidateRow {
  return {
    id: c.id,
    candidate_name: c.candidateName,
    role: c.role,
    department: c.department,
    offer_accepted_date: c.offerAcceptedDate,
    start_date: c.startDate,
    documents_status: c.documentsStatus,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('pre_onboarding_candidates').select('*')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as CandidateRow)))
}

hydrateFromSupabase()

function syncUpsert(c: PreOnboardingCandidate) {
  supabase
    .from('pre_onboarding_candidates')
    .upsert(toRow(c))
    .then(({ error }) => {
      if (error) showToast('Could not sync candidate to the server', 'danger')
    })
}

export function usePreOnboardingCandidates(): PreOnboardingCandidate[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function addJoiner(input: { candidateName: string; role: string; department: Department }) {
  const start = new Date()
  start.setDate(start.getDate() + 30)
  const candidate: PreOnboardingCandidate = {
    id: `pb${Date.now()}`,
    candidateName: input.candidateName,
    role: input.role,
    department: input.department,
    offerAcceptedDate: new Date().toISOString().slice(0, 10),
    startDate: start.toISOString().slice(0, 10),
    documentsStatus: 'Pending',
  }
  setState([candidate, ...state])
  syncUpsert(candidate)
  return candidate
}

export function updateDocumentsStatus(id: string, status: DocStatus) {
  setState(state.map((c) => (c.id === id ? { ...c, documentsStatus: status } : c)))
  const updated = state.find((c) => c.id === id)
  if (updated) syncUpsert(updated)
}
