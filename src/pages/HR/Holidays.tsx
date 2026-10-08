import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { IdBadgeIcon, SearchIcon, PlusIcon, CloseIcon, TrashIcon } from '../../components/icons'
import { useCalendarEvents, addCalendarEvent, deleteCalendarEvent } from '../../data/calendarEvents'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Holidays() {
  const allEvents = useCalendarEvents()
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newDate, setNewDate] = useState('')
  const [newRegion, setNewRegion] = useState('')

  const holidays = useMemo(() => {
    return allEvents.filter((e) => e.category === 'Public Holiday').sort((a, b) => a.date.localeCompare(b.date))
  }, [allEvents])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return holidays
    return holidays.filter((h) => h.title.toLowerCase().includes(q) || h.detail?.toLowerCase().includes(q))
  }, [holidays, search])

  const now = new Date()
  const thisYear = holidays.filter((h) => new Date(h.date + 'T00:00:00').getFullYear() === now.getFullYear()).length
  const upcoming = holidays.filter((h) => {
    const d = new Date(h.date + 'T00:00:00')
    const diffDays = (d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
    return diffDays >= 0 && diffDays <= 30
  }).length
  const regions = new Set(holidays.map((h) => h.detail).filter(Boolean)).size

  function addHoliday() {
    if (!newTitle.trim() || !newDate) return
    addCalendarEvent({ title: newTitle.trim(), date: newDate, category: 'Public Holiday', detail: newRegion.trim() || undefined })
    setCreating(false)
    setNewTitle('')
    setNewDate('')
    setNewRegion('')
  }

  function removeHoliday(id: string) {
    deleteCalendarEvent(id)
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="holidays" />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Holidays</span>
        <button className="btn-dark" onClick={() => setCreating(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> Add Holiday
        </button>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="This Year" value={String(thisYear)} hint="Total holidays on file" />
        <Stat label="Upcoming" value={String(upcoming)} hint="Within the next 30 days" />
        <Stat label="Regions" value={String(regions)} hint="Distinct countries covered" />
        <Stat label="All Time" value={String(holidays.length)} hint="Across every year on file" />
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Holiday name or region" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {holidays.length} holidays
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Holiday</th>
              <th className="th2">Date</th>
              <th className="th2">Region</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No holidays match this search.
                </td>
              </tr>
            ) : (
              filtered.map((h) => (
                <tr key={h.id}>
                  <td className="td2" data-actions>
                    <button className="row-action-btn" onClick={() => removeHoliday(h.id)} aria-label="Remove" title="Remove">
                      <TrashIcon size={14} color="var(--color-status-danger)" />
                    </button>
                  </td>
                  <td className="td2" data-primary>{h.title}</td>
                  <td className="td2" data-meta data-label="Date">{fmtDate(h.date)}</td>
                  <td className="td2" data-meta data-label="Region">{h.detail ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {creating && (
        <div className="modal-backdrop" onClick={() => setCreating(false)}>
          <div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>Add holiday</div>
              <button onClick={() => setCreating(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div>
              <div className="field-label">Name</div>
              <input className="input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Independence Day" />
            </div>
            <div>
              <div className="field-label">Date</div>
              <input className="input" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} />
            </div>
            <div>
              <div className="field-label">Region (optional)</div>
              <input className="input" value={newRegion} onChange={(e) => setNewRegion(e.target.value)} placeholder="e.g. 🇱🇰 Sri Lanka" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newTitle.trim() || !newDate} onClick={addHoliday}>Add holiday</button>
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
