import { useEffect, useState } from 'react'
import { CURRENT_USER_ID } from './people'
import { createStore, loadDoc, saveDoc as saveRecord } from './jsonStore'

// Hub: the company's written-down knowledge. Three shelves —
//   Library        documents (SOPs, guides, policies) filed by the team that owns them
//   Knowledge      courses, playlists and write-ups, organised into folders
//   Shared access  the team seats the company pays for, and how to request one (never the credential)
// Saved in the database (see jsonStore.ts).

export const HUB_DEPARTMENTS = ['Common', 'Design', 'AI', 'Growth', 'IT', 'Leadership', 'Marketing', 'Operations', 'QA', 'Strategy', 'Technology'] as const
export type HubDepartment = (typeof HUB_DEPARTMENTS)[number]

export type DocType = 'SOP' | 'Guide' | 'Policy' | 'Handbook' | 'Template'
export const DOC_TYPES: DocType[] = ['SOP', 'Guide', 'Policy', 'Handbook', 'Template']
export type DocStatus = 'Published' | 'Draft' | 'Archived'

export interface HubDoc {
  id: string
  title: string
  summary: string
  department: HubDepartment
  tags: string[]
  type: DocType
  status: DocStatus
  ownerId: string
  version: number
  updated: string // YYYY-MM-DD
  sections: Array<{ heading: string; body?: string; bullets?: string[] }>
}

export type KnowledgeType = 'Course' | 'Playlist' | 'Write-up' | 'Video'
export const KNOWLEDGE_TYPES: KnowledgeType[] = ['Course', 'Playlist', 'Write-up', 'Video']
export interface KnowledgeItem {
  id: string
  title: string
  type: KnowledgeType
  folder: HubDepartment
  url: string
  provider: string
  minutes?: number
  addedBy: string
  added: string
}
export type Progress = 'Started' | 'Done'

export interface SharedTool {
  id: string
  name: string
  department: HubDepartment
  summary: string
  seats: number
  seatsUsed: number
  ownerId: string
  howToGetIn: string // where the real credential lives
  approvers: string[]
  status: 'Published' | 'Draft' | 'Archived'
}
export type AccessStatus = 'Pending' | 'Approved' | 'Rejected'
export interface AccessRequest {
  id: string
  toolId: string
  personId: string
  reason: string
  status: AccessStatus
  raised: string
  decidedBy?: string
  note?: string
}

interface HubState {
  docs: HubDoc[]
  items: KnowledgeItem[]
  tools: SharedTool[]
  requests: AccessRequest[]
  favourites: string[] // doc ids for the signed-in person
  progress: Record<string, Progress> // knowledge item id → progress, for the signed-in person
}

const KEY = `typeb-hr.hub.v1`
const day = (offset: number) => {
  const d = new Date()
  d.setDate(d.getDate() - offset)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const seed: HubState = {
  docs: [
    {
      id: 'd1', title: 'How we run a client kickoff', summary: 'The agenda, owners and artefacts for the first week of any new client engagement.',
      department: 'Common', tags: ['Delivery', 'Clients'], type: 'SOP', status: 'Published', ownerId: 'chamika-wijeratne', version: 3, updated: day(12),
      sections: [
        { heading: 'Before the call', bullets: ['Confirm the client sponsor and day-to-day contact.', 'Create the project in Projects and staff the team.', 'Share the agenda 24 hours ahead.'] },
        { heading: 'On the call', body: 'Walk through goals, success measures, timeline and how we will communicate. Capture decisions live in the shared notes.' },
        { heading: 'After the call', bullets: ['Send notes and next steps within a day.', 'Book the weekly check-in.', 'Log risks in the project notes.'] },
      ],
    },
    {
      id: 'd2', title: 'Design review checklist', summary: 'What every design must have answered before it goes to build.',
      department: 'Design', tags: ['UX', 'Review'], type: 'Guide', status: 'Published', ownerId: 'aaliyah-johnson', version: 2, updated: day(30),
      sections: [
        { heading: 'Clarity', bullets: ['Is the primary action obvious in three seconds?', 'Are empty, loading and error states designed?'] },
        { heading: 'Consistency', bullets: ['Uses the design system components and tokens.', 'Works on phone, tablet and desktop, light and dark.'] },
        { heading: 'Accessibility', bullets: ['Text meets 4.5:1 contrast.', 'Every control is reachable and labelled for keyboard and screen reader.'] },
      ],
    },
    {
      id: 'd3', title: 'Code review standards', summary: 'How we write, review and merge changes across engineering.',
      department: 'Technology', tags: ['Engineering'], type: 'Handbook', status: 'Published', ownerId: 'hashan-wijesinghe', version: 4, updated: day(6),
      sections: [
        { heading: 'Small, focused changes', body: 'Keep pull requests under roughly 400 lines and one concern each. Large work is split and merged behind flags.' },
        { heading: 'Reviewing', bullets: ['First response within one working day.', 'Comment on behaviour and risk, not style the linter already covers.', 'Approve when it is safe to ship, not when it is perfect.'] },
        { heading: 'Merging', body: 'Squash-merge with a message that explains why. Never merge with failing checks.' },
      ],
    },
    {
      id: 'd4', title: 'Incident response runbook', summary: 'Who does what in the first hour of a production incident.',
      department: 'IT', tags: ['Security', 'On-call'], type: 'SOP', status: 'Published', ownerId: 'devon-marsh', version: 5, updated: day(3),
      sections: [
        { heading: 'First 10 minutes', bullets: ['Acknowledge the alert and name an incident lead.', 'Open the incident channel and post what is known.', 'Decide: mitigate now or investigate first.'] },
        { heading: 'Communicate', body: 'Post a customer-safe status every 30 minutes until resolved, even if the update is "no change".' },
        { heading: 'Afterwards', body: 'Write a blameless review within three working days: timeline, causes, and the changes that stop a repeat.' },
      ],
    },
    {
      id: 'd5', title: 'Brand voice guide', summary: 'How Type B sounds in product, marketing and support.',
      department: 'Marketing', tags: ['Brand', 'Writing'], type: 'Guide', status: 'Published', ownerId: 'marcus-chen', version: 1, updated: day(45),
      sections: [
        { heading: 'Principles', bullets: ['Plain over clever.', 'Specific over vague.', 'Warm, never casual about mistakes.'] },
        { heading: 'Examples', body: 'Say "Your timesheet is submitted" rather than "Operation successful". Say what happens next.' },
      ],
    },
    {
      id: 'd6', title: 'Expense & travel quick guide', summary: 'What you can claim, how to log it and how fast it is paid.',
      department: 'Operations', tags: ['Finance'], type: 'Guide', status: 'Published', ownerId: 'dinusha-randika', version: 2, updated: day(20),
      sections: [
        { heading: 'What you can claim', bullets: ['Travel for client work, booked in advance where possible.', 'Meals while travelling, within the daily limit.', 'Software approved by your manager.'] },
        { heading: 'How to claim', body: 'Log it in HR → Expenses with the receipt attached. Approved claims are paid with your next payslip.' },
      ],
    },
    {
      id: 'd7', title: 'Test plan template', summary: 'A reusable structure for planning QA on a feature.',
      department: 'QA', tags: ['Testing'], type: 'Template', status: 'Published', ownerId: 'nadia-rahman', version: 2, updated: day(18),
      sections: [
        { heading: 'Scope', body: 'What is in, what is out, and which environments and devices are covered.' },
        { heading: 'Scenarios', bullets: ['Happy path.', 'Edge cases and error handling.', 'Permissions and roles.', 'Regression areas.'] },
        { heading: 'Exit criteria', body: 'No open critical bugs, all scenarios run, and sign-off from the product owner.' },
      ],
    },
    {
      id: 'd8', title: 'Quarterly planning guide', summary: 'How leadership sets, shares and reviews quarterly goals.',
      department: 'Leadership', tags: ['Planning'], type: 'Handbook', status: 'Draft', ownerId: 'nabeel-syed', version: 1, updated: day(2),
      sections: [{ heading: 'Draft', body: 'In progress — goals template and review cadence to follow.' }],
    },
  ],
  items: [
    { id: 'k1', title: 'Design Systems with Figma', type: 'Course', folder: 'Design', url: 'https://www.coursera.org/', provider: 'Coursera', minutes: 360, addedBy: 'aaliyah-johnson', added: day(25) },
    { id: 'k2', title: 'Refactoring UI — key ideas', type: 'Write-up', folder: 'Design', url: 'https://refactoringui.com/', provider: 'Refactoring UI', minutes: 20, addedBy: 'aaliyah-johnson', added: day(40) },
    { id: 'k3', title: 'Designing Data-Intensive Applications', type: 'Playlist', folder: 'Technology', url: 'https://www.youtube.com/', provider: 'YouTube', minutes: 480, addedBy: 'hashan-wijesinghe', added: day(31) },
    { id: 'k4', title: 'TypeScript Deep Dive', type: 'Course', folder: 'Technology', url: 'https://www.udemy.com/', provider: 'Udemy', minutes: 420, addedBy: 'hashan-wijesinghe', added: day(15) },
    { id: 'k5', title: 'Playwright testing basics', type: 'Video', folder: 'QA', url: 'https://www.youtube.com/', provider: 'YouTube', minutes: 55, addedBy: 'nadia-rahman', added: day(9) },
    { id: 'k6', title: 'Positioning for B2B services', type: 'Write-up', folder: 'Strategy', url: 'https://example.com/positioning', provider: 'Internal', minutes: 12, addedBy: 'nabeel-syed', added: day(22) },
    { id: 'k7', title: 'Running great one-to-ones', type: 'Playlist', folder: 'Strategy', url: 'https://www.youtube.com/', provider: 'YouTube', minutes: 90, addedBy: 'nabeel-syed', added: day(13) },
    { id: 'k8', title: 'Security awareness essentials', type: 'Course', folder: 'IT', url: 'https://example.com/security', provider: 'Internal', minutes: 45, addedBy: 'devon-marsh', added: day(5) },
    { id: 'k9', title: 'Copywriting for product', type: 'Course', folder: 'Marketing', url: 'https://www.coursera.org/', provider: 'Coursera', minutes: 240, addedBy: 'marcus-chen', added: day(28) },
  ],
  tools: [
    { id: 't1', name: 'Coursera for Teams', department: 'Common', summary: 'Team plan for courses and professional certificates.', seats: 25, seatsUsed: 14, ownerId: 'amina-diallo', howToGetIn: 'Invite sent to your work email once approved', approvers: ['amina-diallo'], status: 'Published' },
    { id: 't2', name: 'Udemy Business', department: 'Common', summary: 'On-demand library of practical engineering and design courses.', seats: 30, seatsUsed: 22, ownerId: 'amina-diallo', howToGetIn: 'Invite sent to your work email once approved', approvers: ['amina-diallo'], status: 'Published' },
    { id: 't3', name: 'Figma (Full seat)', department: 'Design', summary: 'Editing seat for design files and the design system.', seats: 10, seatsUsed: 8, ownerId: 'aaliyah-johnson', howToGetIn: 'Added to the Figma org by IT within a day', approvers: ['aaliyah-johnson'], status: 'Published' },
    { id: 't4', name: 'GitHub (Team)', department: 'Technology', summary: 'Source repositories, pull requests and Actions.', seats: 40, seatsUsed: 33, ownerId: 'faran-siddiqui', howToGetIn: 'IT adds you to the GitHub org and the right team', approvers: ['faran-siddiqui'], status: 'Published' },
    { id: 't5', name: 'Shared design assets vault', department: 'Marketing', summary: 'Stock and font licences used across campaigns.', seats: 8, seatsUsed: 3, ownerId: 'marcus-chen', howToGetIn: 'Vault entry “Marketing / Assets” — access granted by the owner', approvers: ['marcus-chen'], status: 'Published' },
  ],
  requests: [
    { id: 'r1', toolId: 't3', personId: 'priya-nair', reason: 'Joining the dashboard redesign and need edit access to the Figma file.', status: 'Pending', raised: day(1) },
    { id: 'r2', toolId: 't4', personId: 'isabela-costa', reason: 'Starting on the mobile app repo this sprint.', status: 'Approved', raised: day(9), decidedBy: 'faran-siddiqui' },
    { id: 'r3', toolId: 't2', personId: 'tomas-rivera', reason: 'Wants a data-storytelling course for the strategy deck work.', status: 'Rejected', raised: day(14), decidedBy: 'amina-diallo', note: 'Seats are full this quarter — please use Coursera for now.' },
  ],
  favourites: ['d3'],
  progress: { k4: 'Started', k8: 'Done' },
}

// Shared shelves are record stores (so two people editing at once don't overwrite each other);
// each person's favourites and progress is one document keyed by their id.
const docsStore = createStore<HubDoc>(`${KEY}.docs.v2`, 'hub_docs', seed.docs)
const itemsStore = createStore<KnowledgeItem>(`${KEY}.items.v2`, 'hub_items', seed.items)
const toolsStore = createStore<SharedTool>(`${KEY}.tools.v2`, 'hub_tools', seed.tools)
const requestsStore = createStore<AccessRequest>(`${KEY}.requests.v2`, 'hub_requests', seed.requests)

interface UserState {
  favourites: string[]
  progress: Record<string, Progress>
}
const USER_KEY = `${KEY}.${CURRENT_USER_ID}`
let mineState: UserState = (() => {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (raw) return JSON.parse(raw) as UserState
  } catch {
    // ignore
  }
  return { favourites: seed.favourites, progress: seed.progress }
})()
let listeners: Array<() => void> = []

function commitMine(next: UserState) {
  mineState = next
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(next))
  } catch {
    // in-memory only
  }
  saveRecord('hub_user_state', CURRENT_USER_ID, next)
  listeners.forEach((l) => l())
}

loadDoc<UserState>(
  'hub_user_state',
  CURRENT_USER_ID,
  (remote) => {
    mineState = remote
    listeners.forEach((l) => l())
  },
  () => mineState,
)

export function useHub(): HubState {
  const [, tick] = useState(0)
  const docs = docsStore.use()
  const items = itemsStore.use()
  const tools = toolsStore.use()
  const requests = requestsStore.use()
  useEffect(() => {
    const l = () => tick((n) => n + 1)
    listeners.push(l)
    return () => {
      listeners = listeners.filter((x) => x !== l)
    }
  }, [])
  return { docs, items, tools, requests, favourites: mineState.favourites, progress: mineState.progress }
}

const uid = (p: string) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`
const today = () => day(0)

// ---- documents ----
export function toggleFavourite(id: string) {
  const f = mineState.favourites
  commitMine({ ...mineState, favourites: f.includes(id) ? f.filter((x) => x !== id) : [...f, id] })
}
export function saveDoc(input: Omit<HubDoc, 'id' | 'version' | 'updated' | 'ownerId'> & { id?: string }) {
  if (input.id) {
    const d = docsStore.get(input.id)
    if (d) docsStore.upsert({ ...d, ...input, id: d.id, version: d.version + 1, updated: today() })
    return input.id
  }
  const doc: HubDoc = { ...input, id: uid('d'), version: 1, updated: today(), ownerId: CURRENT_USER_ID }
  docsStore.upsert(doc)
  return doc.id
}
export function setDocStatus(id: string, status: DocStatus) {
  const d = docsStore.get(id)
  if (d) docsStore.upsert({ ...d, status, updated: today() })
}

// ---- knowledge ----
export function addKnowledge(input: Omit<KnowledgeItem, 'id' | 'addedBy' | 'added'>) {
  itemsStore.upsert({ ...input, id: uid('k'), addedBy: CURRENT_USER_ID, added: today() })
}
export function removeKnowledge(id: string) {
  itemsStore.remove(id)
}
export function setProgress(id: string, p: Progress | null) {
  const next = { ...mineState.progress }
  if (p) next[id] = p
  else delete next[id]
  commitMine({ ...mineState, progress: next })
}

// ---- shared access ----
export function requestAccess(toolId: string, reason: string) {
  requestsStore.upsert({ id: uid('r'), toolId, personId: CURRENT_USER_ID, reason, status: 'Pending', raised: today() })
}
export function decideAccess(id: string, status: AccessStatus, note?: string) {
  const r = requestsStore.get(id)
  if (!r) return
  requestsStore.upsert({ ...r, status, note, decidedBy: CURRENT_USER_ID })
  const t = toolsStore.get(r.toolId)
  if (t && status === 'Approved' && r.status !== 'Approved') toolsStore.upsert({ ...t, seatsUsed: Math.min(t.seats, t.seatsUsed + 1) })
}
export function saveTool(input: Omit<SharedTool, 'id' | 'seatsUsed' | 'ownerId'> & { id?: string }) {
  if (input.id) {
    const t = toolsStore.get(input.id)
    if (t) toolsStore.upsert({ ...t, ...input, id: t.id })
  } else toolsStore.upsert({ ...input, id: uid('t'), seatsUsed: 0, ownerId: CURRENT_USER_ID })
}
export function setToolStatus(id: string, status: SharedTool['status']) {
  const t = toolsStore.get(id)
  if (t) toolsStore.upsert({ ...t, status })
}
