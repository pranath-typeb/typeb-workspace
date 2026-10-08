import { useEffect, useState } from 'react'
import { CURRENT_USER_ID } from './people'
import { showToast } from './toast'

// Benefit claims (allowance-based perks) and expense claims (out-of-pocket costs) share one pipeline:
//   Awaiting decision → Awaiting receipt (approved, no receipt yet) → Queued for payroll → Reimbursed
//   (or Rejected at the first step). Reimbursements ride the next payroll run.

export type ClaimKind = 'benefit' | 'expense'
export type ClaimStatus = 'Awaiting decision' | 'Awaiting receipt' | 'Queued for payroll' | 'Reimbursed' | 'Rejected'

export interface Claim {
  id: string
  kind: ClaimKind
  personId: string
  category: string
  description: string
  amount: number
  raised: string // YYYY-MM-DD
  status: ClaimStatus
  attachments: string[] // file names
  decisionNote?: string
}

export interface BenefitDef {
  key: string
  label: string
  desc: string
  annual: number
}

export const BENEFITS: BenefitDef[] = [
  { key: 'Health & Wellness', label: 'Health & Wellness', desc: 'Therapy, check-ups, glasses, vitamins', annual: 600 },
  { key: 'Learning & Development', label: 'Learning & Development', desc: 'Courses, books, conferences, certifications', annual: 1200 },
  { key: 'Home Office', label: 'Home Office', desc: 'Desk, chair, monitor, lighting', annual: 400 },
  { key: 'Fitness', label: 'Fitness', desc: 'Gym, classes, sports memberships', annual: 300 },
  { key: 'Commute', label: 'Commute', desc: 'Transit pass, parking, bike', annual: 240 },
]

export const EXPENSE_CATEGORIES = ['Travel', 'Meals', 'Software', 'Equipment', 'Client entertainment', 'Training', 'Other']

export const CLAIM_STEPS: ClaimStatus[] = ['Awaiting decision', 'Awaiting receipt', 'Queued for payroll', 'Reimbursed']

const STORAGE_KEY = 'typeb-hr.claims.v1'

const today = new Date()
const ago = (d: number) => {
  const x = new Date(today)
  x.setDate(x.getDate() - d)
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`
}

const ME = CURRENT_USER_ID
const seed: Claim[] = [
  { id: 'cl1', kind: 'benefit', personId: ME, category: 'Learning & Development', description: 'React Advanced Patterns course', amount: 189, raised: ago(34), status: 'Reimbursed', attachments: ['invoice-react-course.pdf'] },
  { id: 'cl2', kind: 'benefit', personId: ME, category: 'Fitness', description: 'Gym membership — October', amount: 45, raised: ago(9), status: 'Queued for payroll', attachments: ['gym-receipt-oct.jpg'] },
  { id: 'cl3', kind: 'benefit', personId: ME, category: 'Home Office', description: 'Standing desk converter', amount: 140, raised: ago(3), status: 'Awaiting decision', attachments: [] },
  { id: 'cl4', kind: 'expense', personId: ME, category: 'Travel', description: 'Client visit — train tickets', amount: 62.4, raised: ago(14), status: 'Reimbursed', attachments: ['train-tickets.pdf'] },
  { id: 'cl5', kind: 'expense', personId: ME, category: 'Meals', description: 'Team lunch with Falcon stakeholders', amount: 118.5, raised: ago(6), status: 'Awaiting receipt', attachments: [] },
  { id: 'cl6', kind: 'expense', personId: ME, category: 'Software', description: 'Figma seat — monthly', amount: 15, raised: ago(2), status: 'Awaiting decision', attachments: ['figma-invoice.pdf'] },
  { id: 'cl7', kind: 'benefit', personId: 'priya-nair', category: 'Health & Wellness', description: 'Eye test and new lenses', amount: 210, raised: ago(5), status: 'Awaiting decision', attachments: ['optician.pdf'] },
  { id: 'cl8', kind: 'benefit', personId: 'yuki-tanaka', category: 'Learning & Development', description: 'AWS exam fee', amount: 300, raised: ago(12), status: 'Queued for payroll', attachments: ['aws-exam.pdf'] },
  { id: 'cl9', kind: 'benefit', personId: 'felix-huber', category: 'Commute', description: 'Monthly transit pass', amount: 80, raised: ago(20), status: 'Reimbursed', attachments: ['pass.jpg'] },
  { id: 'cl10', kind: 'expense', personId: 'hashan-wijesinghe', category: 'Travel', description: 'Flight to Colombo offsite', amount: 486, raised: ago(8), status: 'Awaiting decision', attachments: ['flight.pdf'] },
  { id: 'cl11', kind: 'expense', personId: 'devon-marsh', category: 'Equipment', description: 'USB-C dock for the team room', amount: 129, raised: ago(11), status: 'Awaiting receipt', attachments: [] },
  { id: 'cl12', kind: 'expense', personId: 'nadia-rahman', category: 'Training', description: 'ISTQB foundation material', amount: 95, raised: ago(18), status: 'Rejected', attachments: ['istqb.pdf'], decisionNote: 'Covered by the Learning & Development benefit — please claim it there.' },
  { id: 'cl13', kind: 'benefit', personId: 'ajith-pathmanathan', category: 'Fitness', description: 'Badminton club — quarter', amount: 90, raised: ago(7), status: 'Awaiting decision', attachments: ['club.pdf'] },
  { id: 'cl14', kind: 'expense', personId: 'ajith-pathmanathan', category: 'Software', description: 'JetBrains licence', amount: 69, raised: ago(16), status: 'Reimbursed', attachments: ['jetbrains.pdf'] },
  { id: 'cl15', kind: 'benefit', personId: 'amina-diallo', category: 'Health & Wellness', description: 'Therapy session', amount: 70, raised: ago(10), status: 'Reimbursed', attachments: ['therapy.pdf'] },
]

function load(): Claim[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as Claim[]
  } catch {
    // ignore
  }
  return seed
}

let state: Claim[] = load()
let listeners: Array<(c: Claim[]) => void> = []

function setState(next: Claim[]) {
  state = next
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // in-memory only
  }
  listeners.forEach((l) => l(state))
}

export function useClaims(): Claim[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function addClaim(input: { kind: ClaimKind; category: string; description: string; amount: number; attachments: string[]; raised?: string }): Claim {
  const claim: Claim = {
    id: `cl${Date.now()}`,
    personId: CURRENT_USER_ID,
    status: 'Awaiting decision',
    raised: input.raised ?? ago(0),
    kind: input.kind,
    category: input.category,
    description: input.description,
    amount: input.amount,
    attachments: input.attachments,
  }
  setState([claim, ...state])
  return claim
}

export function decideClaim(id: string, approve: boolean, note?: string) {
  setState(
    state.map((c) => {
      if (c.id !== id) return c
      if (!approve) return { ...c, status: 'Rejected', decisionNote: note || 'Not eligible under the current policy.' }
      return { ...c, status: c.attachments.length ? 'Queued for payroll' : 'Awaiting receipt', decisionNote: undefined }
    }),
  )
}

export function attachReceipt(id: string, fileName: string) {
  setState(state.map((c) => (c.id === id ? { ...c, attachments: [...c.attachments, fileName], status: c.status === 'Awaiting receipt' ? 'Queued for payroll' : c.status } : c)))
  showToast('Receipt attached', 'success')
}

export function markReimbursed(id: string) {
  setState(state.map((c) => (c.id === id ? { ...c, status: 'Reimbursed' } : c)))
}

export function withdrawClaim(id: string) {
  setState(state.filter((c) => c.id !== id))
}

// Annual allowance used so far for one benefit by one person (rejected claims don't count).
export function benefitUsed(claims: Claim[], personId: string, category: string): number {
  const year = String(today.getFullYear())
  return claims.filter((c) => c.kind === 'benefit' && c.personId === personId && c.category === category && c.status !== 'Rejected' && c.raised.startsWith(year)).reduce((s, c) => s + c.amount, 0)
}
