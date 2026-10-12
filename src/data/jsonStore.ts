import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

// Small record store: localStorage first, hydrated from / synced to a Supabase table that holds
// each record as jsonb ({ id text primary key, data jsonb }). Used for settings-style data that
// doesn't need its own typed columns.

export interface Store<T extends { id: string }> {
  all: () => T[]
  get: (id: string) => T | undefined
  upsert: (item: T) => void
  remove: (id: string) => void
  use: () => T[]
}

export function createStore<T extends { id: string }>(storageKey: string, table: string, seed: T[] = []): Store<T> {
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
  // Table may not exist yet (migration pending) — stay on local data in that case. An empty table
  // gets the local starting records, so seed data ends up shared instead of per browser.
  supabase
    .from(table)
    .select('id, data')
    .then(({ data, error }) => {
      if (error || !data) return
      if (data.length === 0) {
        if (state.length > 0) supabase.from(table).upsert(state.map((x) => ({ id: x.id, data: x }))).then(() => undefined)
        return
      }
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

// One-document-per-key helpers for settings that are a single object (a person's quick links, the
// access overrides…). `onRemote` is called with the saved document once it loads; when nothing is
// saved yet, `localValue()` (if it returns something) is pushed up so local state becomes shared.
export function loadDoc<T>(table: string, id: string, onRemote: (value: T) => void, localValue?: () => T | null) {
  supabase
    .from(table)
    .select('data')
    .eq('id', id)
    .maybeSingle()
    .then(({ data, error }) => {
      if (error) return // table missing (migration pending) — keep working locally
      if (data) onRemote(data.data as T)
      else {
        const local = localValue?.()
        if (local) saveDoc(table, id, local)
      }
    })
}

export function saveDoc<T>(table: string, id: string, value: T) {
  supabase.from(table).upsert({ id, data: value }).then(() => undefined)
}
