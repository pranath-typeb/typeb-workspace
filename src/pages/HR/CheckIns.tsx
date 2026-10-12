import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { usePeople, personById } from '../../data/people'
import { showToast } from '../../data/toast'
import DatePicker from '../../components/DatePicker'
import { useCheckIns, completeCheckIn, addCheckIn, type CheckIn, type CheckInStatus } from '../../data/checkIns'

const statusBadge: Record<CheckInStatus, string> = {
  Scheduled: 'b-neutral',
  Completed: 'b-pine',
  Overdue: 'b-danger',
}

const statusOptions: Array<CheckInStatus | 'All'> = ['All', 'Scheduled', 'Completed', 'Overdue']

// Standard review points after joining, in months.
const MILESTONES: Array<{ months: number; label: string }> = [
  { months: 1, label: '1 month' },
  { months: 3, label: '3 months' },
  { months: 6, label: '6 months' },
  { months: 12, label: '1 year' },
  { months: 24, label: '2 years' },
]
function addMonths(iso: string, months: number): string {
  const d = new Date(iso + 'T00:00:00')
  d.setMonth(d.getMonth() + months)
  return d.toISOString().slice(0, 10)
}
// Which review a check-in is: the closest milestone at or before its date.
function phaseFor(startDate: string, scheduled: string): string {
  const months = (new Date(scheduled + 'T00:00:00').getTime() - new Date(startDate + 'T00:00:00').getTime()) / (86400000 * 30.44)
  const hit = [...MILESTONES].reverse().find((m) => months >= m.months - 0.6)
  return hit ? `${hit.label} check-in` : 'Early check-in'
}

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function CheckIns() {
  const people = usePeople()
  const checkIns = useCheckIns()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<CheckInStatus | 'All'>('All')
  const [viewing, setViewing] = useState<CheckIn | null>(null)
  const [notesDraft, setNotesDraft] = useState('')
  const [creating, setCreating] = useState(false)
  const [newPerson, setNewPerson] = useState('')
  const [newDate, setNewDate] = useState('')
  const [timelineId, setTimelineId] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return checkIns.filter((c) => {
      if (status !== 'All' && c.status !== status) return false
      if (q && !personById(c.personId)?.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [checkIns, search, status])

  const completed = checkIns.filter((c) => c.status === 'Completed').length
  const overdue = checkIns.filter((c) => c.status === 'Overdue').length
  const completionRate = checkIns.length ? Math.round((completed / checkIns.length) * 100) : 0

  function createCheckIn() {
    const person = personById(newPerson)
    if (!person || !newDate) return
    addCheckIn({ personId: person.id, managerId: person.managerId ?? person.id, scheduledDate: newDate })
    showToast(`Check-in scheduled for ${person.name}`, 'success')
    setCreating(false)
    setNewPerson('')
    setNewDate('')
  }

  function openView(c: CheckIn) {
    setViewing(c)
    setNotesDraft(c.notes ?? '')
  }

  function markCompleted() {
    if (!viewing) return
    completeCheckIn(viewing.id, notesDraft)
    setViewing((v) => (v ? { ...v, status: 'Completed', notes: notesDraft.trim() || undefined } : v))
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="check-ins" badges={{ 'check-ins': overdue }} />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Check-ins</span>
        <button className="btn-dark" onClick={() => setCreating(true)}>New check-in</button>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Check-ins" value={String(checkIns.length)} hint="All time" />
        <Stat label="Completed" value={String(completed)} hint="This cycle" />
        <Stat label="Overdue" value={String(overdue)} hint="Past their scheduled date" />
        <Stat label="Completion Rate" value={`${completionRate}%`} hint="Of all check-ins" />
      </div>

      {(() => {
        const person = personById(timelineId || checkIns[0]?.personId || '')
        if (!person) return null
        const todayIso = new Date().toISOString().slice(0, 10)
        const points = [{ label: 'Joined', date: person.startDate }, ...MILESTONES.map((m) => ({ label: m.label, date: addMonths(person.startDate, m.months) }))]
        return (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Milestone timeline</div>
              <div style={{ width: 240 }}>
                <Select className="input" value={person.id} onChange={(e) => setTimelineId(e.target.value)}>
                  {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Select>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 0, overflowX: 'auto' }}>
              {points.map((pt, i) => {
                const past = pt.date <= todayIso
                return (
                  <div key={pt.label} style={{ flex: '1 0 110px', position: 'relative', paddingTop: 18 }}>
                    <div style={{ position: 'absolute', top: 6, left: 0, right: 0, height: 2, background: i === 0 ? 'transparent' : past ? 'var(--brand-mid)' : 'var(--color-border-default)' }} />
                    <div style={{ position: 'absolute', top: 0, left: 0, width: 14, height: 14, borderRadius: '50%', background: past ? 'var(--brand-mid)' : 'var(--color-background-page)', border: '2px solid var(--brand-mid)' }} />
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{pt.label}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{fmtDate(pt.date)}</div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Employee name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Status</div>
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as CheckInStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {checkIns.length} check-ins
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Employee</th>
              <th className="th2">Manager</th>
              <th className="th2">Phase</th>
              <th className="th2">Scheduled Date</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No check-ins match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const person = personById(c.personId)
                const manager = personById(c.managerId)
                return (
                  <tr key={c.id}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => openView(c)} aria-label="View" title="View">
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                    </td>
                    <td className="td2" data-primary>
                      {person && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>
                          {person.name}
                        </span>
                      )}
                    </td>
                    <td className="td2" data-meta data-label="Manager">{manager?.name ?? '—'}</td>
                    <td className="td2" data-meta data-label="Phase">{person ? phaseFor(person.startDate, c.scheduledDate) : '—'}</td>
                    <td className="td2" data-meta data-label="Scheduled Date">{fmtDate(c.scheduledDate)}</td>
                    <td className="td2" data-status><span className={`badge ${statusBadge[c.status]}`}>{c.status}</span></td>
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
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New check-in</div>
            <div>
              <div className="field-label">Employee</div>
              <Select className="input" value={newPerson} onChange={(e) => setNewPerson(e.target.value)}>
                <option value="">Select employee</option>
                {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </div>
            <div>
              <div className="field-label">Date</div>
              <DatePicker value={newDate} onChange={setNewDate} />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button className="btn-outline" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newPerson || !newDate} onClick={createCheckIn}>Schedule</button>
            </div>
          </div>
        </div>
      )}

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>Check-in</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Employee" value={personById(viewing.personId)?.name ?? '—'} />
              <ViewField label="Manager" value={personById(viewing.managerId)?.name ?? '—'} />
              <ViewField label="Scheduled Date" value={fmtDate(viewing.scheduledDate)} />
              <div>
                <div className="field-label">Status</div>
                <span className={`badge ${statusBadge[viewing.status]}`}>{viewing.status}</span>
              </div>
              <div>
                <div className="field-label">Notes</div>
                <textarea
                  className="input"
                  rows={3}
                  style={{ resize: 'vertical' }}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="What was discussed?"
                />
              </div>
              {viewing.status !== 'Completed' && (
                <button className="btn-dark" onClick={markCompleted}>Mark as completed</button>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function ViewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="field-label">{label}</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>{value}</div>
    </div>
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
