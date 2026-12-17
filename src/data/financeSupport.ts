import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type SupportType = 'Salary Advance' | 'Emergency Loan' | 'Medical Assistance' | 'Education Support'
export type SupportStatus = 'Pending' | 'Approved' | 'Rejected' | 'Disbursed'

export interface SupportRequest {
  id: string
  personId: string
  type: SupportType
  amount: number
  reason: string
  requestedDate: string
  status: SupportStatus
  repaymentMonths?: number
}

const STORAGE_KEY = 'typeb-hr.finance-support.v1'

const seedRequests: SupportRequest[] = [
  { id: 'fs1', personId: 'priya-nair', type: 'Salary Advance', amount: 800, reason: 'Relocation costs for new apartment', requestedDate: '2026-09-20', status: 'Pending', repaymentMonths: 2 },
  { id: 'fs2', personId: 'charinda-dissanayake', type: 'Medical Assistance', amount: 1200, reason: 'Family medical emergency', requestedDate: '2026-09-15', status: 'Approved', repaymentMonths: 4 },
  { id: 'fs3', personId: 'isabela-costa', type: 'Education Support', amount: 600, reason: 'Professional certification course', requestedDate: '2026-08-22', status: 'Disbursed', repaymentMonths: 3 },
  { id: 'fs4', personId: 'felix-huber', type: 'Emergency Loan', amount: 1500, reason: 'Urgent home repair', requestedDate: '2026-09-28', status: 'Pending', repaymentMonths: 6 },
  { id: 'fs5', personId: 'nadia-rahman', type: 'Salary Advance', amount: 500, reason: 'Travel costs for family event', requestedDate: '2026-09-05', status: 'Rejected' },
  { id: 'fs6', personId: 'devon-marsh', type: 'Medical Assistance', amount: 900, reason: 'Dental procedure', requestedDate: '2026-07-30', status: 'Disbursed', repaymentMonths: 3 },
]

function load(): SupportRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as SupportRequest[]
  } catch {
    // ignore
  }
  return seedRequests
}

function save(items: SupportRequest[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: SupportRequest[] = load()
let listeners: Array<(r: SupportRequest[]) => void> = []

function setState(next: SupportRequest[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface SupportRequestRow {
  id: string
  person_id: string
  type: SupportType
  amount: number
  reason: string
  requested_date: string
  status: SupportStatus
  repayment_months: number | null
}

function fromRow(row: SupportRequestRow): SupportRequest {
  return {
    id: row.id,
    personId: row.person_id,
    type: row.type,
    amount: row.amount,
    reason: row.reason,
    requestedDate: row.requested_date,
    status: row.status,
    repaymentMonths: row.repayment_months ?? undefined,
  }
}

function toRow(r: SupportRequest): SupportRequestRow {
  return {
    id: r.id,
    person_id: r.personId,
    type: r.type,
    amount: r.amount,
    reason: r.reason,
    requested_date: r.requestedDate,
    status: r.status,
    repayment_months: r.repaymentMonths ?? null,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('finance_support_requests').select('*').order('requested_date', { ascending: false })
  if (error || !data) return
  setState(data.map((row) => fromRow(row as SupportRequestRow)))
}

hydrateFromSupabase()

function syncUpsert(request: SupportRequest) {
  supabase
    .from('finance_support_requests')
    .upsert(toRow(request))
    .then(({ error }) => {
      if (error) showToast('Could not sync finance request to the server', 'danger')
    })
}

export function useFinanceSupportRequests(): SupportRequest[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function updateFinanceSupportStatus(id: string, status: SupportStatus) {
  setState(state.map((r) => (r.id === id ? { ...r, status } : r)))
  const updated = state.find((r) => r.id === id)
  if (updated) syncUpsert(updated)
}

export function addFinanceSupportRequest(input: { personId: string; type: SupportType; amount: number; reason: string; repaymentMonths?: number }): SupportRequest {
  const request: SupportRequest = {
    id: `fs${Date.now()}`,
    status: 'Pending',
    requestedDate: new Date().toISOString().slice(0, 10),
    ...input,
  }
  setState([request, ...state])
  syncUpsert(request)
  return request
}
