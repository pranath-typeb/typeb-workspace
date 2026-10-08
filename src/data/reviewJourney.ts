import { useEffect, useState } from 'react'

// The review cycle every person goes through at each work anniversary. Steps alternate between the
// employee and their manager; progress is stored per person so a manager can move their reports along.

export const REVIEW_STEPS: Array<{ title: string; todo: string; desc: string; actor: 'system' | 'employee' | 'manager' }> = [
  { title: 'Self-evaluation form sent', todo: 'Self-evaluation form sent', desc: 'Your self-evaluation form has been sent to you.', actor: 'system' },
  { title: 'Self-evaluation form submitted', todo: 'Submit your self-evaluation', desc: 'Fill out and submit your self-evaluation.', actor: 'employee' },
  { title: 'Self-evaluation evaluated', todo: 'Waiting for your manager to review it', desc: 'Your manager has reviewed your self-evaluation.', actor: 'manager' },
  { title: 'Manager feedback recorded', todo: 'Waiting for your manager’s feedback', desc: 'Your manager has recorded performance feedback.', actor: 'manager' },
  { title: 'Follow-up meeting scheduled', todo: 'Waiting for a follow-up meeting', desc: 'A follow-up meeting has been scheduled.', actor: 'manager' },
  { title: 'Meeting conclusion recorded', todo: 'Waiting for the meeting conclusion', desc: 'The outcome of your follow-up meeting has been recorded.', actor: 'manager' },
  { title: 'Employee acknowledgement', todo: 'Acknowledge your milestone', desc: 'Acknowledge this milestone to complete it.', actor: 'employee' },
  { title: 'Milestone completed', todo: 'Milestone completed', desc: 'This milestone is complete.', actor: 'system' },
]

export interface Journey {
  step: number // index of the step currently waiting (0..7); 7 = complete
  selfEval?: { wins: string; growth: string; support: string }
  notes: Record<number, string>
}

const KEY = 'typeb-hr.review-journey.v1'

function load(): Record<string, Journey> {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}')
  } catch {
    return {}
  }
}

let state: Record<string, Journey> = load()
let listeners: Array<() => void> = []

function commit(next: Record<string, Journey>) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // in-memory only
  }
  listeners.forEach((l) => l())
}

export function useJourneys(): Record<string, Journey> {
  const [, tick] = useState(0)
  useEffect(() => {
    const l = () => tick((n) => n + 1)
    listeners.push(l)
    return () => {
      listeners = listeners.filter((x) => x !== l)
    }
  }, [])
  return state
}

export function journeyFor(personId: string): Journey {
  return state[personId] ?? { step: 1, notes: {} } // step 0 (form sent) is always already done
}

export function submitSelfEvaluation(personId: string, selfEval: NonNullable<Journey['selfEval']>) {
  const j = journeyFor(personId)
  if (j.step !== 1) return
  commit({ ...state, [personId]: { ...j, step: 2, selfEval } })
}

// A manager moves a report forward through the manager-owned steps (2 → 5).
export function advanceAsManager(personId: string, note?: string) {
  const j = journeyFor(personId)
  if (REVIEW_STEPS[j.step]?.actor !== 'manager') return
  commit({ ...state, [personId]: { ...j, step: j.step + 1, notes: note ? { ...j.notes, [j.step]: note } : j.notes } })
}

export function acknowledgeMilestone(personId: string) {
  const j = journeyFor(personId)
  if (j.step !== 6) return
  commit({ ...state, [personId]: { ...j, step: 7 } })
}
