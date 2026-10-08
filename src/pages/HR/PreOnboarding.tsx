import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon, PlusIcon } from '../../components/icons'
import { type Department } from '../../data/people'
import { usePreOnboardingCandidates, addJoiner, updateDocumentsStatus, type PreOnboardingCandidate, type DocStatus } from '../../data/preOnboarding'

const docBadge: Record<DocStatus, string> = {
  Pending: 'b-danger',
  Submitted: 'b-ember',
  Verified: 'b-pine',
}

const departmentOptions: Array<Department | 'All'> = ['All', 'Technology', 'Growth', 'Strategy', 'Operations', 'People']
const docOptions: Array<DocStatus | 'All'> = ['All', 'Pending', 'Submitted', 'Verified']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function PreOnboarding() {
  const candidates = usePreOnboardingCandidates()
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const [docStatus, setDocStatus] = useState<DocStatus | 'All'>('All')
  const [viewing, setViewing] = useState<PreOnboardingCandidate | null>(null)
  const [adding, setAdding] = useState(false)
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [mobile, setMobile] = useState('')
  const [email, setEmail] = useState('')
  const [city, setCity] = useState('')
  const [role, setRole] = useState('')
  const [newDepartment, setNewDepartment] = useState<Department>('Technology')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return candidates.filter((c) => {
      if (department !== 'All' && c.department !== department) return false
      if (docStatus !== 'All' && c.documentsStatus !== docStatus) return false
      if (q && !c.candidateName.toLowerCase().includes(q)) return false
      return true
    })
  }, [candidates, search, department, docStatus])

  const now = new Date()
  const startingThisMonth = candidates.filter((c) => {
    const d = new Date(c.startDate + 'T00:00:00')
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
  const docsPending = candidates.filter((c) => c.documentsStatus !== 'Verified').length
  const readyToStart = candidates.filter((c) => c.documentsStatus === 'Verified').length

  function updateDocStatus(id: string, next: DocStatus) {
    updateDocumentsStatus(id, next)
    setViewing((v) => (v && v.id === id ? { ...v, documentsStatus: next } : v))
  }

  function handleAddJoiner() {
    if (!firstName.trim() || !lastName.trim() || !role.trim()) return
    addJoiner({ candidateName: `${firstName.trim()} ${lastName.trim()}`, role: role.trim(), department: newDepartment })
    setAdding(false)
    setFirstName('')
    setLastName('')
    setMobile('')
    setEmail('')
    setCity('')
    setRole('')
    setNewDepartment('Technology')
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="pre-onboarding" badges={{ 'pre-onboarding': docsPending }} />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Pre-Onboarding</span>
        <button className="btn-dark" onClick={() => setAdding(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> Add new joiner
        </button>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Pending Starts" value={String(candidates.length)} hint="Accepted, not yet started" />
        <Stat label="Starting This Month" value={String(startingThisMonth)} hint="Start date falls now" />
        <Stat label="Documents Pending" value={String(docsPending)} hint="Not yet verified" />
        <Stat label="Ready to Start" value={String(readyToStart)} hint="Documents verified" />
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Candidate name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Department</div>
          <Select className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department | 'All')}>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Documents</div>
          <Select className="input" value={docStatus} onChange={(e) => setDocStatus(e.target.value as DocStatus | 'All')}>
            {docOptions.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All Statuses' : d}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {candidates.length} candidates
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Candidate</th>
              <th className="th2">Role</th>
              <th className="th2">Department</th>
              <th className="th2">Start Date</th>
              <th className="th2">Documents</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No candidates match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((c) => (
                <tr key={c.id}>
                  <td className="td2" data-actions>
                    <button className="row-action-btn" onClick={() => setViewing(c)} aria-label="View" title="View">
                      <EyeIcon size={14} color="var(--color-text-secondary)" />
                    </button>
                  </td>
                  <td className="td2" data-primary>{c.candidateName}</td>
                  <td className="td2" data-meta data-label="Role">{c.role}</td>
                  <td className="td2" data-meta data-label="Department">{c.department}</td>
                  <td className="td2" data-meta data-label="Start Date">{fmtDate(c.startDate)}</td>
                  <td className="td2" data-status><span className={`badge ${docBadge[c.documentsStatus]}`}>{c.documentsStatus}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{viewing.candidateName}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Role" value={viewing.role} />
              <ViewField label="Department" value={viewing.department} />
              <ViewField label="Offer Accepted" value={fmtDate(viewing.offerAcceptedDate)} />
              <ViewField label="Start Date" value={fmtDate(viewing.startDate)} />
              <div>
                <div className="field-label">Documents</div>
                <Select className="input" value={viewing.documentsStatus} onChange={(e) => updateDocStatus(viewing.id, e.target.value as DocStatus)}>
                  {(['Pending', 'Submitted', 'Verified'] as DocStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </div>
      )}

      {adding && (
        <div className="modal-backdrop" onClick={() => setAdding(false)}>
          <div className="modal" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>Add new joiner</div>
              <button onClick={() => setAdding(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div className="field-label">First Name</div>
                <input className="input" value={firstName} onChange={(e) => setFirstName(e.target.value)} placeholder="Peter" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="field-label">Last Name</div>
                <input className="input" value={lastName} onChange={(e) => setLastName(e.target.value)} placeholder="Parker" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div className="field-label">Mobile Number</div>
                <input className="input" value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+94 777 123456" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="field-label">Personal Email</div>
                <input className="input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="peterp@gmail.com" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div className="field-label">City</div>
                <input className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City or Town" />
              </div>
              <div style={{ flex: 1 }}>
                <div className="field-label">Department</div>
                <Select className="input" value={newDepartment} onChange={(e) => setNewDepartment(e.target.value as Department)}>
                  {(['Technology', 'Growth', 'Strategy', 'Operations', 'People'] as Department[]).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div>
              <div className="field-label">Role</div>
              <input className="input" value={role} onChange={(e) => setRole(e.target.value)} placeholder="Select or search job role…" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setAdding(false)}>Cancel</button>
              <button className="btn-dark" disabled={!firstName.trim() || !lastName.trim() || !role.trim()} onClick={handleAddJoiner}>Add Joiner</button>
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
