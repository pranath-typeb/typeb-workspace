import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

// Letter-writing building blocks: saved signatures, header/footer blocks, per-template body
// content, and co-signing requests. Each collection is a small store (localStorage first,
// hydrated from / synced to a Supabase table holding the record as jsonb).

interface Store<T extends { id: string }> {
  all: () => T[]
  get: (id: string) => T | undefined
  upsert: (item: T) => void
  remove: (id: string) => void
  use: () => T[]
}

function createStore<T extends { id: string }>(storageKey: string, table: string, seed: T[] = []): Store<T> {
  function load(): T[] {
    try {
      const raw = localStorage.getItem(storageKey)
      if (raw) return JSON.parse(raw) as T[]
    } catch {
      // ignore
    }
    return seed
  }
  let state = load()
  let listeners: Array<(v: T[]) => void> = []
  function set(next: T[]) {
    state = next
    try {
      localStorage.setItem(storageKey, JSON.stringify(state))
    } catch {
      // storage unavailable — in-memory only
    }
    listeners.forEach((l) => l(state))
  }
  // Table may not exist yet (migration pending) — stay on local data in that case.
  supabase
    .from(table)
    .select('id, data')
    .then(({ data, error }) => {
      if (error || !data || data.length === 0) return
      set(data.map((r: { id: string; data: T }) => ({ ...r.data, id: r.id })))
    })
  return {
    all: () => state,
    get: (id) => state.find((x) => x.id === id),
    upsert: (item) => {
      set(state.some((x) => x.id === item.id) ? state.map((x) => (x.id === item.id ? item : x)) : [item, ...state])
      supabase.from(table).upsert({ id: item.id, data: item }).then(() => undefined)
    },
    remove: (id) => {
      set(state.filter((x) => x.id !== id))
      supabase.from(table).delete().eq('id', id).then(() => undefined)
    },
    use: () => {
      const [value, setValue] = useState(state)
      useEffect(() => {
        listeners.push(setValue)
        return () => {
          listeners = listeners.filter((l) => l !== setValue)
        }
      }, [])
      return value
    },
  }
}

export const newId = (prefix: string) => `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`

// ── Signatures ──────────────────────────────────────────────
export type SignatureKind = 'draw' | 'type' | 'upload'
export const SIGNATURE_FONTS = ['Caveat', 'Dancing Script', 'Homemade Apple', 'Cursive']

export interface Signature {
  id: string
  ownerId: string
  name: string
  kind: SignatureKind
  value: string // data URL for draw/upload, the typed text for type
  font?: string
  createdAt: string
}
const signatures = createStore<Signature>('typeb-hr.letter-signatures.v1', 'letter_signatures')
export const useSignatures = signatures.use
export const signatureById = signatures.get
export const saveSignature = signatures.upsert
export const deleteSignature = signatures.remove

// ── Header / footer blocks ──────────────────────────────────
export type BlockKind = 'header' | 'footer'
export interface LetterBlock {
  id: string
  kind: BlockKind
  name: string
  html: string
  align: 'left' | 'center' | 'right'
  fontSize: number
  dividerStyle: 'none' | 'solid' | 'dashed'
  dividerColor: string
  createdAt: string
}
const seedBlocks: LetterBlock[] = [
  {
    id: 'hdr-default', kind: 'header', name: 'Type B – Standard header', align: 'left', fontSize: 12, dividerStyle: 'solid', dividerColor: '#3aa8a0', createdAt: '2026-06-01',
    html: '<b style="font-size:18px">TYPE B DIGITAL</b><br>Type B Digital (Pvt) Ltd<br>14 Level Road, Colombo 03, Sri Lanka',
  },
  {
    id: 'ftr-default', kind: 'footer', name: 'Type B – Standard footer', align: 'center', fontSize: 10, dividerStyle: 'solid', dividerColor: '#d8d8dc', createdAt: '2026-06-01',
    html: 'This is a system-generated letter and does not require a physical signature.',
  },
]
const blocks = createStore<LetterBlock>('typeb-hr.letter-blocks.v1', 'letter_blocks', seedBlocks)
export const useLetterBlocks = blocks.use
export const letterBlockById = blocks.get
export const saveLetterBlock = blocks.upsert
export const deleteLetterBlock = blocks.remove

// ── Template body content ───────────────────────────────────
export interface TemplateContent {
  id: string // the letter template's id
  html: string
  headerId?: string
  footerId?: string
  marginPx: number
}
const contents = createStore<TemplateContent>('typeb-hr.letter-template-content.v1', 'letter_template_content')
export const useTemplateContents = contents.use
export const templateContentById = contents.get
export const saveTemplateContent = contents.upsert

export const PLACEHOLDERS = ['[Today\'s Date]', '[To]', '[Name]', '[ID No]', '[Mr/Mrs]', '[his/her]', '[Title/Position]', '[Department]', '[Start Date]', '[NIC/Passport]', '[Purpose]', '[Salary]', '[Destination]', '[Visa Type]', '[Appointment Date]', '[Period]']

export const DEFAULT_TEMPLATE_HTML: Record<string, string> = {
  Generic: `<p>[Today's Date]</p><p>Dear Sir/Madam [To],</p><p><b><u>[Name] – Employee ID: [ID No]</u></b></p><p>This letter is issued upon the request of [Mr/Mrs]. [Name], [Title/Position] in the [Department] department, who has been with Type B Digital since [Start Date], for the purpose of [Purpose].</p><p>Sincerely,</p>`,
  'Service Letter': `<p>[Today's Date]</p><p>Dear Sir/Madam [To],</p><p><b><u>Letter of Service – [Name] – Employee ID: [ID No]</u></b></p><p>This is to certify that [Mr/Mrs]. [Name], holder of NIC/Passport No. [NIC/Passport], is employed full-time at Type B Digital from [Start Date] to [Today's Date].</p><p>During [his/her] tenure, [Name] has served as [Title/Position] in the [Department] department.</p><p>We issue this letter upon [his/her] request for the purpose of [Purpose]. Should you require any further information, please do not hesitate to reach out to me.</p><p>Sincerely,</p>`,
  'Visa Officer Letter': `<p>[Today's Date]</p><p>The Visa Officer, [To]</p><p><b><u>Employment Verification – [Name]</u></b></p><p>This is to confirm that [Mr/Mrs]. [Name] (Employee ID: [ID No], NIC/Passport No. [NIC/Passport]) has been a full-time employee of Type B Digital since [Start Date], holding the position of [Title/Position]. This letter is issued in support of a [Visa Type] application to [Destination] (appointment on [Appointment Date]), and [he/she] is expected to return to [his/her] role at the end of travel.</p><p>Sincerely,</p>`,
  'Salary Confirmation Letter': `<p>[Today's Date]</p><p>Dear Sir/Madam [To],</p><p><b><u>Salary Confirmation – [Name] – Employee ID: [ID No]</u></b></p><p>This is to confirm that [Mr/Mrs]. [Name] is employed at Type B Digital as [Title/Position] since [Start Date], with a gross monthly salary of [Salary].</p><p>This letter is issued upon [his/her] request for the purpose of [Purpose].</p><p>Sincerely,</p>`,
  'Pay-slip Letter': `<p>[Today's Date]</p><p>Dear Sir/Madam [To],</p><p>This letter accompanies the pay-slips of [Name] (Employee ID: [ID No]) for the period [Period].</p><p>Sincerely,</p>`,
}

// ── Co-signing requests ─────────────────────────────────────
export interface SignatureRequest {
  id: string
  letterId: string
  signerId: string
  status: 'Pending' | 'Signed'
  signatureId?: string
  signature?: Signature // snapshot taken when signed, so deleting the saved one doesn't unsign the letter
  requestedAt: string
  signedAt?: string
}
const requests = createStore<SignatureRequest>('typeb-hr.signature-requests.v1', 'signature_requests')
export const useSignatureRequests = requests.use
export const signatureRequestsAll = requests.all
export const saveSignatureRequest = requests.upsert
export const deleteSignatureRequest = requests.remove

export function requestSignatures(letterId: string, signerIds: string[]) {
  const existing = requests.all().filter((r) => r.letterId === letterId)
  for (const signerId of signerIds) {
    if (existing.some((r) => r.signerId === signerId)) continue
    requests.upsert({ id: newId('sr'), letterId, signerId, status: 'Pending', requestedAt: new Date().toISOString().slice(0, 10) })
  }
  for (const r of existing) if (r.status === 'Pending' && !signerIds.includes(r.signerId)) requests.remove(r.id)
}

export function signRequest(id: string, signature: Signature) {
  const r = requests.get(id)
  if (r) requests.upsert({ ...r, status: 'Signed', signatureId: signature.id, signature, signedAt: new Date().toISOString().slice(0, 10) })
}
