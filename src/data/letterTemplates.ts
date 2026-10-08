import { useEffect, useState } from 'react'
import { showToast } from './toast'
import { supabase } from '../lib/supabaseClient'
import type { LetterType } from './letters'

export type TemplateStatus = 'Active' | 'Draft'

export interface LetterTemplate {
  id: string
  name: string
  letterType: LetterType
  appliesTo: string
  status: TemplateStatus
  usageCount: number
  lastUpdated: string
}

const STORAGE_KEY = 'typeb-hr.letter-templates.v1'

const seedTemplates: LetterTemplate[] = [
  { id: 'tp1', name: 'Service Letter – Standard', letterType: 'Service Letter', appliesTo: 'All Roles', status: 'Active', usageCount: 18, lastUpdated: '2026-08-10' },
  { id: 'tp2', name: 'Service Letter – Associate Software Engineer', letterType: 'Service Letter', appliesTo: 'Associate Software Engineer', status: 'Active', usageCount: 6, lastUpdated: '2026-09-02' },
  { id: 'tp3', name: 'Visa Officer Letter – Standard', letterType: 'Visa Officer Letter', appliesTo: 'All Roles', status: 'Active', usageCount: 9, lastUpdated: '2026-07-22' },
  { id: 'tp4', name: 'Salary Confirmation – Standard', letterType: 'Salary Confirmation Letter', appliesTo: 'All Roles', status: 'Active', usageCount: 14, lastUpdated: '2026-08-28' },
  { id: 'tp5', name: 'Pay-slip Letter – Standard', letterType: 'Pay-slip Letter', appliesTo: 'All Roles', status: 'Active', usageCount: 22, lastUpdated: '2026-06-15' },
  { id: 'tp6', name: 'Visa Officer Letter – Dependent Sponsorship', letterType: 'Visa Officer Letter', appliesTo: 'All Roles', status: 'Draft', usageCount: 0, lastUpdated: '2026-09-20' },
]

function load(): LetterTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) return JSON.parse(raw) as LetterTemplate[]
  } catch {
    // ignore
  }
  return seedTemplates
}

function save(items: LetterTemplate[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  } catch {
    // storage unavailable — in-memory only for this session
  }
}

let state: LetterTemplate[] = load()
let listeners: Array<(t: LetterTemplate[]) => void> = []

function setState(next: LetterTemplate[]) {
  state = next
  save(state)
  listeners.forEach((l) => l(state))
}

interface LetterTemplateRow {
  id: string
  name: string
  letter_type: LetterType
  applies_to: string
  status: TemplateStatus
  usage_count: number
  last_updated: string
}

function fromRow(row: LetterTemplateRow): LetterTemplate {
  return {
    id: row.id,
    name: row.name,
    letterType: row.letter_type,
    appliesTo: row.applies_to,
    status: row.status,
    usageCount: row.usage_count,
    lastUpdated: row.last_updated,
  }
}

function toRow(t: LetterTemplate): LetterTemplateRow {
  return {
    id: t.id,
    name: t.name,
    letter_type: t.letterType,
    applies_to: t.appliesTo,
    status: t.status,
    usage_count: t.usageCount,
    last_updated: t.lastUpdated,
  }
}

async function hydrateFromSupabase() {
  const { data, error } = await supabase.from('letter_templates').select('*')
  if (error || !data) return
  setState(data.map((row) => fromRow(row as LetterTemplateRow)))
}

hydrateFromSupabase()

function syncUpsert(template: LetterTemplate) {
  supabase
    .from('letter_templates')
    .upsert(toRow(template))
    .then(({ error }) => {
      if (error) showToast('Could not sync template to the server', 'danger')
    })
}

export function useLetterTemplates(): LetterTemplate[] {
  const [value, setValue] = useState(state)
  useEffect(() => {
    listeners.push(setValue)
    return () => {
      listeners = listeners.filter((l) => l !== setValue)
    }
  }, [])
  return value
}

export function addLetterTemplate(input: { name: string; letterType: LetterType; appliesTo: string }) {
  const template: LetterTemplate = {
    id: `tp${Date.now()}`,
    name: input.name,
    letterType: input.letterType,
    appliesTo: input.appliesTo || 'All Roles',
    status: 'Draft',
    usageCount: 0,
    lastUpdated: new Date().toISOString().slice(0, 10),
  }
  setState([template, ...state])
  syncUpsert(template)
  return template
}

export function updateTemplateStatus(id: string, status: TemplateStatus) {
  setState(state.map((t) => (t.id === id ? { ...t, status } : t)))
  const updated = state.find((t) => t.id === id)
  if (updated) syncUpsert(updated)
}
