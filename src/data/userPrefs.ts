import { useEffect, useState } from 'react'
import { CURRENT_USER_ID } from './people'
import { loadDoc, saveDoc } from './jsonStore'

// Per-person preferences that should follow someone across devices: stored in the `user_preferences`
// table as one document per person per topic (id = "<personId>:<topic>"). localStorage stays as
// the instant cache.
const TABLE = 'user_preferences'
export const prefId = (topic: string) => `${CURRENT_USER_ID}:${topic}`
export const loadPref = <T,>(topic: string, onRemote: (v: T) => void, local?: () => T | null) => loadDoc<T>(TABLE, prefId(topic), onRemote, local)
export const savePref = <T,>(topic: string, value: T) => saveDoc<T>(TABLE, prefId(topic), value)

// ---- notification preferences (Settings → Notifications) ----
export interface NotificationPrefs {
  emailDigest: boolean
  timesheetReminders: boolean
  mentions: boolean
  productUpdates: boolean
}
const NOTIF_DEFAULTS: NotificationPrefs = { emailDigest: true, timesheetReminders: true, mentions: true, productUpdates: false }
const NOTIF_KEY = `typeb-hr.notification-prefs.v1.${CURRENT_USER_ID}`

let notif: NotificationPrefs = (() => {
  try {
    const raw = localStorage.getItem(NOTIF_KEY)
    if (raw) return { ...NOTIF_DEFAULTS, ...JSON.parse(raw) }
  } catch {
    // ignore
  }
  return NOTIF_DEFAULTS
})()
let notifListeners: Array<(p: NotificationPrefs) => void> = []

function cacheNotif() {
  try {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notif))
  } catch {
    // in-memory only
  }
  notifListeners.forEach((l) => l(notif))
}

loadPref<NotificationPrefs>(
  'notifications',
  (remote) => {
    notif = { ...NOTIF_DEFAULTS, ...remote }
    cacheNotif()
  },
  () => (localStorage.getItem(NOTIF_KEY) ? notif : null),
)

export function useNotificationPrefs(): NotificationPrefs {
  const [v, setV] = useState(notif)
  useEffect(() => {
    notifListeners.push(setV)
    return () => {
      notifListeners = notifListeners.filter((l) => l !== setV)
    }
  }, [])
  return v
}

export function setNotificationPref(key: keyof NotificationPrefs, value: boolean) {
  notif = { ...notif, [key]: value }
  cacheNotif()
  savePref('notifications', notif)
}
