import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { usePeople, personById } from '../../data/people'
import { useCheckIns, completeCheckIn, type CheckIn, type CheckInStatus } from '../../data/checkIns'

const statusBadge: Record<CheckInStatus, string> = {
  Scheduled: 'b-neutral',
  Completed: 'b-pine',
  Overdue: 'b-danger',
}

const statusOptions: Array<CheckInStatus | 'All'> = ['All', 'Scheduled', 'Completed', 'Overdue']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function CheckIns() {
  usePeople()
  const checkIns = useCheckIns()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<CheckInStatus | 'All'>('All')
  const [viewing, setViewing] = useState<CheckIn | null>(null)
  const [notesDraft, setNotesDraft] = useState('')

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
      <div className="page-title">Check-ins</div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Check-ins" value={String(checkIns.length)} hint="All time" />
        <Stat label="Completed" value={String(completed)} hint="This cycle" />
        <Stat label="Overdue" value={String(overdue)} hint="Past their scheduled date" />
        <Stat label="Completion Rate" value={`${completionRate}%`} hint="Of all check-ins" />
      </div>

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
              <th className="th2">Scheduled Date</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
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
                    <td className="td2" data-meta data-label="Scheduled Date">{fmtDate(c.scheduledDate)}</td>
                    <td className="td2" data-status><span className={`badge ${statusBadge[c.status]}`}>{c.status}</span></td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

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
