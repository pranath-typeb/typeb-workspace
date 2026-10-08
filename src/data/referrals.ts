import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'
import type { Department } from './people'

export type ReferralStatus = 'Submitted' | 'Interviewing' | 'Hired' | 'Rejected'

export interface Referral {
  id: string
  candidateName: string
  role: string
  department: Department
  referredBy: string // personId
  submittedDate: string // YYYY-MM-DD
  status: ReferralStatus
  rewardAmount: number
  rewardPaid: boolean
}

const STORAGE_KEY = 'typeb-hr.referrals.v1'

const seedReferrals: Referral[] = [
  { id: 'rf1', candidateName: 'Owen Whitfield', role: 'Senior Backend Engineer', department: 'Technology', referredBy: 'ashkar-haris', submittedDate: '2026-09-02', status: 'Interviewing', rewardAmount: 500, rewardPaid: false },
  { id: 'rf2', candidateName: 'Priya Chandran', role: 'Product Designer', department: 'Growth', referredBy: 'grace-kim', submittedDate: '2026-09-10', status: 'Submitted', rewardAmount: 500, rewardPaid: false },
  { id: 'rf3', candidateName: 'Marcus Delgado', role: 'DevOps Engineer', department: 'Technology', referredBy: 'kwame-mensah', submittedDate: '2026-08-14', status: 'Hired', rewardAmount: 750, rewardPaid: true },
  { id: 'rf4', candidateName: 'Hana Suzuki', role: 'People Ops Associate', department: 'People', referredBy: 'fatima-al-sayed', submittedDate: '2026-08-28', status: 'Rejected', rewardAmount: 500, rewardPaid: false },
  { id: 'rf5', candidateName: 'Daniel Okoro', role: 'QA Engineer', department: 'Technology', referredBy: 'nadia-rahman', submittedDate: '2026-09-18', status: 'Submitted', rewardAmount: 500, rewardPaid: false },
  { id: 'rf6', candidateName: 'Lena Markovic', role: 'Account Manager', department: 'Growth', referredBy: 'devon-marsh', submittedDate: '2026-07-30', status: 'Hired', rewardAmount: 750, rewardPaid: true },
  { id: 'rf7', candidateName: 'Farouk Idris', role: 'Frontend Engineer', department: 'Technology', referredBy: 'yuki-tanaka', submittedDate: '2026-09-22', status: 'Interviewing', rewardAmount: 500, rewardPaid: false },
  { id: 'rf8', candidateName: 'Carla Jensen', role: 'Finance Analyst', department: 'Operations', referredBy: 'rohan-kapoor', submittedDate: '2026-09-05', status: 'Rejected', rewardAmount: 500, rewardPaid: false },
]

function load(): Referral[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Referral[]
  } catch {
    // ignore
  }
  return seedReferrals
}

function save(items: Referral[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: Referral[] = load()
let listeners: Array<(r: Referral[]) => void> = []

function setState(next: Referral[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface ReferralRow {
  id: string
  candidate_name: string
  role: string
  department: Department
  referred_by: string
  submitted_date: string
  status: ReferralStatus
  reward_amount: number
  reward_paid: boolean
}

function fromRow(row: ReferralRow): Referral {
  return {
    id: row.id,
    candidateName: row.candidate_name,
    role: row.role,
    department: row.department,
    referredBy: row.referred_by,
    submittedDate: row.submitted_date,
    status: row.status,
    rewardAmount: row.reward_amount,
    rewardPaid: row.reward_paid,
  }
}

function toRow(r: Referral): ReferralRow {
  return {
    id: r.id,
    candidate_name: r.candidateName,
    role: r.role,
    department: r.department,
    referred_by: r.referredBy,
    submitted_date: r.submittedDate,
    status: r.status,
    reward_amount: r.rewardAmount,
    reward_paid: r.rewardPaid,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('referrals').select('*').order('submitted_date', { ascending: false })
  if (error || !data) return
  setState(data.map((row) => fromRow(row as ReferralRow)))
}

hydrateFromSupabase()

function syncUpsert(referral: Referral) {
  supabase
    .from('referrals')
    .upsert(toRow(referral))
    .then(({ error }) => {
      if (error) showToast('Could not sync referral to the server', 'danger')
    })
}

export function useReferrals(): Referral[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function addReferral(input: { candidateName: string; role: string; department: Department; referredBy: string }) {
  const referral: Referral = {
    id: `rf${Date.now()}`,
    ...input,
    submittedDate: new Date().toISOString().slice(0, 10),
    status: 'Submitted',
    rewardAmount: 500,
    rewardPaid: false,
  }
  setState([referral, ...state])
  syncUpsert(referral)
  return referral
}

export function updateReferralStatus(id: string, status: ReferralStatus) {
  setState(state.map((r) => (r.id === id ? { ...r, status, rewardPaid: status === 'Hired' ? r.rewardPaid : false } : r)))
  const updated = state.find((r) => r.id === id)
  if (updated) syncUpsert(updated)
}

export function markReferralRewardPaid(id: string) {
  setState(state.map((r) => (r.id === id ? { ...r, rewardPaid: true } : r)))
  const updated = state.find((r) => r.id === id)
  if (updated) syncUpsert(updated)
}
