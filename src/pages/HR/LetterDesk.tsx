import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, DownloadIcon } from '../../components/icons'
import { useLetterRequests, requestNumber, isDraftLetter, letterPriority, useLetterTypes, type LetterStatus, type LetterType } from '../../data/letters'
import { useSignatureRequests } from '../../data/letterAssets'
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
  const letterTypes = useLetterTypes()
  const requests = useLetterRequests()
  const [tab, setTab] = useState<'Overview' | 'History' | 'Signature Requests'>('Overview')
  const [typeFilter, setTypeFilter] = useState<LetterType | 'All'>('All')
  const [priority, setPriority] = useState<'All' | 'High' | 'Medium' | 'Low'>('All')
  const signatureRequests = useSignatureRequests()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<LetterStatus | 'All'>('All')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const navigate = useNavigate()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return requests.filter((r) => {
      const person = personById(r.requestedBy)
      if (status !== 'All' && r.status !== status) return false
      if (typeFilter !== 'All' && r.type !== typeFilter) return false
      if (priority !== 'All' && letterPriority(r) !== priority) return false
      if (department !== 'All' && person?.department !== department) return false
      if (q && !person?.name.toLowerCase().includes(q)) return false
      if (tab === 'History' && r.status === 'Pending') return false
      return true
    })
  }, [requests, search, status, department, tab, typeFilter, priority])

  const drafts = requests.filter(isDraftLetter).length
  const pendingReview = requests.filter((r) => r.status === 'Pending').length - drafts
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
        {(['Overview', 'History', 'Signature Requests'] as const).map((t) => (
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
            {t}{t === 'Signature Requests' && signatureRequests.filter((x) => x.status === 'Pending').length > 0 && <span className="badge b-neutral" style={{ marginLeft: 6 }}>{signatureRequests.filter((x) => x.status === 'Pending').length}</span>}
          </button>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Pending Review" value={String(pendingReview)} hint="Requests waiting for approval" />
        <Stat label="In Draft" value={String(drafts)} hint="Requests still being prepared" />
        <Stat label="Issued" value={String(issued)} hint="Requests already delivered" />
        <Stat label="Rejected" value={String(rejected)} hint="Requests that were declined" />
              </div>

      {tab === 'Signature Requests' ? (
        <div className="card" style={{ padding: 0, overflow: 'auto' }}>
          <table className="rt">
            <thead>
              <tr>
                <th className="th2">Request ID</th>
                <th className="th2">Employee</th>
                <th className="th2">Letter</th>
                <th className="th2">Signer</th>
                <th className="th2">Requested</th>
                <th className="th2">Status</th>
              </tr>
            </thead>
            <tbody>
              {signatureRequests.length === 0 ? (
                <tr><td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>No signature requests.</td></tr>
              ) : (
                signatureRequests.map((sr) => {
                  const letter = requests.find((l) => l.id === sr.letterId)
                  return (
                    <tr key={sr.id}>
                      <td className="td2 mono" data-meta data-label="Request ID">{letter ? requestNumber(letter.id) : '—'}</td>
                      <td className="td2" data-primary>{letter ? personById(letter.requestedBy)?.name : '—'}</td>
                      <td className="td2" data-meta data-label="Letter">{letter?.type ?? '—'}</td>
                      <td className="td2" data-meta data-label="Signer">{personById(sr.signerId)?.name ?? sr.signerId}</td>
                      <td className="td2" data-meta data-label="Requested">{fmtDate(sr.requestedAt)}</td>
                      <td className="td2" data-status><span className={`badge ${sr.status === 'Signed' ? 'b-pine' : 'b-ember'}`}>{sr.status === 'Pending' ? 'Waiting for signature' : 'Signed'}</span></td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <>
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
          <div className="field-label">Type</div>
          <Select className="input" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as LetterType | 'All')}>
            <option value="All">All Types</option>
            {letterTypes.map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Priority</div>
          <Select className="input" value={priority} onChange={(e) => setPriority(e.target.value as typeof priority)}>
            <option value="All">All Priorities</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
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
              <th className="th2">Actions</th>
              <th className="th2">Request ID</th>
              <th className="th2">Employee</th>
              <th className="th2">Type</th>
              <th className="th2">Required by</th>
              <th className="th2">Priority</th>
              <th className="th2">Status</th>
              <th className="th2">Note</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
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
                        <button className="row-action-btn" onClick={() => navigate(`/hr/letter-desk/${r.id}`)} aria-label={s === 'Pending' ? 'Review' : 'View'} title={s === 'Pending' ? 'Review' : 'View'}>
                          <EyeIcon size={14} color="var(--color-text-secondary)" />
                        </button>
                        {s === 'Issued' && (
                          <button className="row-action-btn" onClick={() => navigate(`/hr/letters/${r.id}?download=1`)} aria-label="Download" title="Download">
                            <DownloadIcon size={14} color="var(--color-text-secondary)" />
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="td2 mono" data-meta data-label="Request ID">{requestNumber(r.id)}</td>
                    <td className="td2" data-primary>
                      {person && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>
                          {person.name}
                        </span>
                      )}
                    </td>
                    <td className="td2" data-meta data-label="Type">{r.type}</td>
                    <td className="td2" data-meta data-label="Required by">{r.requiredBy ? fmtDate(r.requiredBy) : '—'}</td>
                    <td className="td2" data-meta data-label="Priority">
                      {s === 'Pending' ? <span style={{ fontSize: 12, fontWeight: 600, color: letterPriority(r) === 'High' ? 'var(--danger-fg)' : letterPriority(r) === 'Medium' ? 'var(--warning-fg, #d98a00)' : 'var(--brand-mid)' }}>• {letterPriority(r)}</span> : '—'}
                    </td>
                    <td className="td2" data-status><span className={`badge ${isDraftLetter(r) ? 'b-neutral' : statusBadge[s]}`}>{isDraftLetter(r) ? 'Saved as draft' : s}</span></td>
                    <td className="td2 wrap" data-meta data-label="Note">{r.rejectReason ?? '—'}</td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

        </>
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
