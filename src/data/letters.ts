import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'

export type LetterType = 'Service Letter' | 'Visa Officer Letter' | 'Salary Confirmation Letter' | 'Pay-slip Letter'
export type LetterStatus = 'Pending' | 'Issued' | 'Rejected'

export const LETTER_TYPES: LetterType[] = ['Service Letter', 'Visa Officer Letter', 'Salary Confirmation Letter', 'Pay-slip Letter']

export interface LetterRequest {
  id: string
  type: LetterType
  requestedBy: string // personId
  requestedAt: string // YYYY-MM-DD
  addressedTo?: string // e.g. embassy/consulate name, for Visa Officer Letter
  purpose?: string
  status: LetterStatus
}

const STORAGE_KEY = 'typeb-hr.letter-requests.v1'

const seedRequests: LetterRequest[] = [
  { id: 'lr1', type: 'Service Letter', requestedBy: 'pranath-b', requestedAt: '2026-08-14', purpose: 'Bank loan application', status: 'Pending' },
  { id: 'lr2', type: 'Visa Officer Letter', requestedBy: 'hashan-wijesinghe', requestedAt: '2026-08-20', addressedTo: 'Consulate General of Japan', purpose: 'Travel visa application', status: 'Pending' },
  { id: 'lr3', type: 'Salary Confirmation Letter', requestedBy: 'ajith-pathmanathan', requestedAt: '2026-09-02', purpose: 'Apartment lease application', status: 'Pending' },
  { id: 'lr4', type: 'Pay-slip Letter', requestedBy: 'batool-abdullah', requestedAt: '2026-09-10', status: 'Pending' },
  { id: 'lr5', type: 'Service Letter', requestedBy: 'devon-marsh', requestedAt: '2026-09-18', purpose: 'Mortgage refinancing', status: 'Pending' },
  { id: 'lr6', type: 'Salary Confirmation Letter', requestedBy: 'yuki-tanaka', requestedAt: '2026-09-22', purpose: 'Car loan application', status: 'Pending' },
  { id: 'lr7', type: 'Visa Officer Letter', requestedBy: 'kwame-mensah', requestedAt: '2026-09-25', addressedTo: 'Embassy of Germany', purpose: 'Conference travel visa', status: 'Pending' },
  { id: 'lr8', type: 'Service Letter', requestedBy: 'isabela-costa', requestedAt: '2026-09-29', purpose: 'Visa sponsorship for spouse', status: 'Pending' },
  { id: 'lr9', type: 'Pay-slip Letter', requestedBy: 'nadia-rahman', requestedAt: '2026-10-01', status: 'Pending' },
  { id: 'lr10', type: 'Salary Confirmation Letter', requestedBy: 'felix-huber', requestedAt: '2026-10-03', purpose: 'Apartment lease application', status: 'Pending' },
]

function load(): LetterRequest[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return seedRequests
    return JSON.parse(raw) as LetterRequest[]
  } catch {
    return seedRequests
  }
}

function save(requests: LetterRequest[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(requests))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let listeners: Array<(r: LetterRequest[]) => void> = []
let state: LetterRequest[] = load()

function setState(next: LetterRequest[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface LetterRequestRow {
  id: string
  type: LetterType
  requested_by: string
  requested_at: string
  addressed_to: string | null
  purpose: string | null
  status: LetterStatus
}

function letterRequestFromRow(row: LetterRequestRow): LetterRequest {
  return {
    id: row.id,
    type: row.type,
    requestedBy: row.requested_by,
    requestedAt: row.requested_at,
    addressedTo: row.addressed_to ?? undefined,
    purpose: row.purpose ?? undefined,
    status: row.status,
  }
}

function letterRequestToRow(r: LetterRequest): LetterRequestRow {
  return {
    id: r.id,
    type: r.type,
    requested_by: r.requestedBy,
    requested_at: r.requestedAt,
    addressed_to: r.addressedTo ?? null,
    purpose: r.purpose ?? null,
    status: r.status,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('letter_requests').select('*').order('requested_at', { ascending: false })
  if (error || !data) return
  setState(data.map((row) => letterRequestFromRow(row as LetterRequestRow)))
}

hydrateFromSupabase()

function syncUpsert(request: LetterRequest) {
  supabase
    .from('letter_requests')
    .upsert(letterRequestToRow(request))
    .then(({ error }) => {
      if (error) showToast('Could not sync letter request to the server', 'danger')
    })
}

function syncDelete(id: string) {
  supabase
    .from('letter_requests')
    .delete()
    .eq('id', id)
    .then(({ error }) => {
      if (error) showToast('Could not sync deletion to the server', 'danger')
    })
}

export function addLetterRequest(input: Omit<LetterRequest, 'id' | 'requestedAt' | 'status'>) {
  const request: LetterRequest = {
    ...input,
    id: `lr${Date.now()}`,
    requestedAt: new Date().toISOString().slice(0, 10),
    status: 'Pending',
  }
  setState([request, ...state])
  syncUpsert(request)
  showToast(`${request.type} ready to download`, 'success')
  return request
}

export function deleteLetterRequest(id: string) {
  setState(state.filter((r) => r.id !== id))
  syncDelete(id)
}

export function updateLetterStatus(id: string, status: LetterStatus) {
  setState(state.map((r) => (r.id === id ? { ...r, status } : r)))
  const updated = state.find((r) => r.id === id)
  if (updated) syncUpsert(updated)
}

export function useLetterRequests(): LetterRequest[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function letterRequestById(id: string): LetterRequest | undefined {
  return state.find((r) => r.id === id)
}
