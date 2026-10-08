import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon, DownloadIcon } from '../../components/icons'
import { useLetterRequests, updateLetterStatus, type LetterRequest, type LetterStatus } from '../../data/letters'
import { personById, type Department } from '../../data/people'

const statusBadge: Record<LetterStatus, string> = {
  Pending: 'b-ember',
  Issued: 'b-pine',
  Rejected: 'b-danger',
}

const statusOptions: Array<LetterStatus | 'All'> = ['All', 'Pending', 'Issued', 'Rejected']
const departmentOptions: Array<Department | 'All'> = ['All', 'Technology', 'Growth', 'Strategy', 'Operations', 'People']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function LetterDesk() {
  const requests = useLetterRequests()
  const [tab, setTab] = useState<'Overview' | 'History'>('Overview')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<LetterStatus | 'All'>('All')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const [viewing, setViewing] = useState<LetterRequest | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return requests.filter((r) => {
      const person = personById(r.requestedBy)
      if (status !== 'All' && r.status !== status) return false
      if (department !== 'All' && person?.department !== department) return false
      if (q && !person?.name.toLowerCase().includes(q)) return false
      if (tab === 'History' && r.status === 'Pending') return false
      return true
    })
  }, [requests, search, status, department, tab])

  const pendingReview = requests.filter((r) => r.status === 'Pending').length
  const issued = requests.filter((r) => r.status === 'Issued').length
  const rejected = requests.filter((r) => r.status === 'Rejected').length

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="letter-desk" badges={{ 'letter-desk': pendingReview }} />}
    >
      <div className="page-title">Letter Desk</div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
        {(['Overview', 'History'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '10px 16px',
              fontSize: 13,
              fontWeight: 600,
              borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent',
              color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
            }}
          >
            {t}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Pending Review" value={String(pendingReview)} hint="Requests waiting for approval" />
        <Stat label="Issued" value={String(issued)} hint="Requests already delivered" />
        <Stat label="Rejected" value={String(rejected)} hint="Requests that were declined" />
        <Stat label="Total Requests" value={String(requests.length)} hint="All time" />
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
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as LetterStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Department</div>
          <Select className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department | 'All')}>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {requests.length} requests
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Employee</th>
              <th className="th2">Type</th>
              <th className="th2">Requested</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No requests match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const person = personById(r.requestedBy)
                const s = r.status
                return (
                  <tr key={r.id}>
                    <td className="td2" data-actions>
                      <div className="row-actions">
                        <button className="row-action-btn" onClick={() => setViewing(r)} aria-label="View" title="View">
                          <EyeIcon size={14} color="var(--color-text-secondary)" />
                        </button>
                        {s === 'Issued' && (
                          <button className="row-action-btn" aria-label="Download" title="Download">
                            <DownloadIcon size={14} color="var(--color-text-secondary)" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="td2" data-primary>
                      {person && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>
                          {person.name}
                        </span>
                      )}
                    </td>
                    <td className="td2" data-meta data-label="Type">{r.type}</td>
                    <td className="td2" data-meta data-label="Requested">{fmtDate(r.requestedAt)}</td>
                    <td className="td2" data-status><span className={`badge ${statusBadge[s]}`}>{s}</span></td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{personById(viewing.requestedBy)?.name}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Letter Type" value={viewing.type} />
              {viewing.purpose && <ViewField label="Purpose" value={viewing.purpose} />}
              {viewing.addressedTo && <ViewField label="Addressed To" value={viewing.addressedTo} />}
              <ViewField label="Requested" value={fmtDate(viewing.requestedAt)} />
              <div>
                <div className="field-label">Status</div>
                <Select
                  className="input"
                  value={viewing.status}
                  onChange={(e) => {
                    const next = e.target.value as LetterStatus
                    updateLetterStatus(viewing.id, next)
                    setViewing((v) => (v ? { ...v, status: next } : v))
                  }}
                >
                  {(['Pending', 'Issued', 'Rejected'] as LetterStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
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
