import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import DatePicker from '../../components/DatePicker'
import { Select } from '../../components/SearchableSelect'
import { IdBadgeIcon, SearchIcon, PlusIcon, CloseIcon, TrashIcon } from '../../components/icons'
import { useCalendarEvents, addCalendarEvent, deleteCalendarEvent } from '../../data/calendarEvents'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

// Holidays seeded with the product are "NUCLEUS" (the calendar feed the live app uses);
// anything added here is a manual override.
const isOverride = (id: string) => /^ce\d{12,}$/.test(id)

const COUNTED_KEY = 'typeb-hr.holiday-counted.v1'
function loadCounted(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(COUNTED_KEY) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

export default function Holidays() {
  const allEvents = useCalendarEvents()
  const [search, setSearch] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [jurisdiction, setJurisdiction] = useState('All')
  const [source, setSource] = useState<'All' | 'NUCLEUS' | 'Override'>('All')
  const [counted, setCounted] = useState<Record<string, boolean>>(loadCounted)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDate, setNewDate] = useState('')
  const [newRegion, setNewRegion] = useState('')

  const holidays = useMemo(() => allEvents.filter((e) => e.category === 'Public Holiday').sort((a, b) => a.date.localeCompare(b.date)), [allEvents])
  const jurisdictions = useMemo(() => [...new Set(holidays.map((h) => h.detail).filter((d): d is string => !!d))].sort(), [holidays])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return holidays.filter((h) => {
      if (from && h.date < from) return false
      if (to && h.date > to) return false
      if (jurisdiction !== 'All' && h.detail !== jurisdiction) return false
      if (source !== 'All' && (source === 'Override') !== isOverride(h.id)) return false
      if (q && !h.title.toLowerCase().includes(q) && !h.detail?.toLowerCase().includes(q)) return false
      return true
    })
  }, [holidays, search, from, to, jurisdiction, source])

  const now = new Date()
  const thisYear = holidays.filter((h) => new Date(h.date + 'T00:00:00').getFullYear() === now.getFullYear()).length
  const upcoming = holidays.filter((h) => {
    const diffDays = (new Date(h.date + 'T00:00:00').getTime() - now.getTime()) / 86400000
    return diffDays >= 0 && diffDays <= 30
  }).length

  function toggleCounted(id: string) {
    const next = { ...counted, [id]: !(counted[id] ?? true) }
    setCounted(next)
    try {
      localStorage.setItem(COUNTED_KEY, JSON.stringify(next))
    } catch {
      // storage unavailable — in-memory only
    }
  }

  function addOverride() {
    if (!newTitle.trim() || !newDate || !newRegion.trim()) return
    addCalendarEvent({ title: newTitle.trim(), date: newDate, category: 'Public Holiday', detail: newRegion.trim() })
    setCreating(false)
    setNewTitle('')
    setNewDate('')
    setNewRegion('')
  }

  const reset = from || to || jurisdiction !== 'All' || source !== 'All' || search

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="holidays" />}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Holidays</span>
        <button className="btn-dark" onClick={() => setCreating(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> Add override
        </button>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="This Year" value={String(thisYear)} hint="Total holidays on file" />
        <Stat label="Upcoming" value={String(upcoming)} hint="Within the next 30 days" />
        <Stat label="Jurisdictions" value={String(jurisdictions.length)} hint="Countries covered" />
        <Stat label="Overrides" value={String(holidays.filter((h) => isOverride(h.id)).length)} hint="Added manually" />
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 150px' }}>
          <div className="field-label">From</div>
          <DatePicker value={from} onChange={setFrom} />
        </div>
        <div style={{ flex: '1 1 150px' }}>
          <div className="field-label">To</div>
          <DatePicker value={to} onChange={setTo} />
        </div>
        <div style={{ flex: '1 1 170px' }}>
          <div className="field-label">Jurisdiction</div>
          <Select className="input" value={jurisdiction} onChange={(e) => setJurisdiction(e.target.value)}>
            <option value="All">All Jurisdictions</option>
            {jurisdictions.map((j) => <option key={j} value={j}>{j}</option>)}
          </Select>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Source</div>
          <Select className="input" value={source} onChange={(e) => setSource(e.target.value as typeof source)}>
            <option value="All">All Sources</option>
            <option value="NUCLEUS">NUCLEUS</option>
            <option value="Override">Override</option>
          </Select>
        </div>
        <div style={{ flex: '2 1 200px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Holiday name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10, display: 'flex', gap: 10, alignItems: 'center' }}>
          {filtered.length} of {holidays.length} holidays
          {reset && <button className="btn-outline" onClick={() => { setFrom(''); setTo(''); setJurisdiction('All'); setSource('All'); setSearch('') }}>Clear</button>}
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Date</th>
              <th className="th2">Name</th>
              <th className="th2">Jurisdiction</th>
              <th className="th2">Source</th>
              <th className="th2">Counted</th>
              <th className="th2"></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No holidays match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((h) => {
                const on = counted[h.id] ?? true
                return (
                  <tr key={h.id}>
                    <td className="td2 mono" data-meta data-label="Date">{fmtDate(h.date)}</td>
                    <td className="td2" data-primary>{h.title}</td>
                    <td className="td2" data-meta data-label="Jurisdiction">{h.detail ?? '—'}</td>
                    <td className="td2" data-meta data-label="Source"><span className={`badge ${isOverride(h.id) ? 'b-ember' : 'b-neutral'}`}>{isOverride(h.id) ? 'OVERRIDE' : 'NUCLEUS'}</span></td>
                    <td className="td2" data-meta data-label="Counted">
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12 }} title="Counts as a non-working day in leave calculations">
                        <input type="checkbox" role="switch" checked={on} onChange={() => toggleCounted(h.id)} />
                        {on ? 'Counted' : 'Not counted'}
                      </label>
                    </td>
                    <td className="td2" data-actions>
                      {isOverride(h.id) && (
                        <button className="row-action-btn" onClick={() => deleteCalendarEvent(h.id)} aria-label="Remove override" title="Remove override">
                          <TrashIcon size={14} color="var(--danger-fg)" />
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {creating && (
        <div className="modal-backdrop" onClick={() => setCreating(false)}>
          <div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>Add override</div>
              <button onClick={() => setCreating(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Add a company-specific holiday on top of the calendar feed.</div>
            <div>
              <div className="field-label">Name</div>
              <input className="input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Company Day" />
            </div>
            <div>
              <div className="field-label">Date</div>
              <DatePicker value={newDate} onChange={setNewDate} />
            </div>
            <div>
              <div className="field-label">Jurisdiction</div>
              <input className="input" list="jurisdiction-list" value={newRegion} onChange={(e) => setNewRegion(e.target.value)} placeholder="e.g. 🇱🇰 Sri Lanka" />
              <datalist id="jurisdiction-list">{jurisdictions.map((j) => <option key={j} value={j} />)}</datalist>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newTitle.trim() || !newDate || !newRegion.trim()} onClick={addOverride}>Add override</button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="stat" style={{ flex: '1 1 160px' }}>
      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.6px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-1px', marginTop: 6 }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{hint}</div>
    </div>
  )
}
