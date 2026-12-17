import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon, PlusIcon } from '../../components/icons'
import { usePeople, personById, type Department } from '../../data/people'
import { useReferrals, addReferral, updateReferralStatus, markReferralRewardPaid, type Referral, type ReferralStatus } from '../../data/referrals'

const statusBadge: Record<ReferralStatus, string> = {
  Submitted: 'b-neutral',
  Interviewing: 'b-ember',
  Hired: 'b-pine',
  Rejected: 'b-danger',
}

const statusOptions: Array<ReferralStatus | 'All'> = ['All', 'Submitted', 'Interviewing', 'Hired', 'Rejected']
const departmentOptions: Array<Department | 'All'> = ['All', 'Technology', 'Growth', 'Strategy', 'Operations', 'People']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Referrals() {
  const people = usePeople()
  const referrals = useReferrals()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<ReferralStatus | 'All'>('All')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const [viewing, setViewing] = useState<Referral | null>(null)
  const [recording, setRecording] = useState(false)
  const [newCandidate, setNewCandidate] = useState('')
  const [newRole, setNewRole] = useState('')
  const [newDepartment, setNewDepartment] = useState<Department>('Technology')
  const [newReferrerId, setNewReferrerId] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return referrals.filter((r) => {
      const referrer = personById(r.referredBy)
      if (status !== 'All' && r.status !== status) return false
      if (department !== 'All' && r.department !== department) return false
      if (q && !r.candidateName.toLowerCase().includes(q) && !(referrer?.name.toLowerCase().includes(q))) return false
      return true
    })
  }, [referrals, search, status, department])

  const totalReferrals = referrals.length
  const pendingReview = referrals.filter((r) => r.status === 'Submitted' || r.status === 'Interviewing').length
  const hired = referrals.filter((r) => r.status === 'Hired').length
  const rewardsPaid = referrals.filter((r) => r.rewardPaid).reduce((sum, r) => sum + r.rewardAmount, 0)

  function updateStatus(id: string, next: ReferralStatus) {
    updateReferralStatus(id, next)
    setViewing((v) => (v && v.id === id ? { ...v, status: next, rewardPaid: next === 'Hired' ? v.rewardPaid : false } : v))
  }

  function markRewardPaid(id: string) {
    markReferralRewardPaid(id)
    setViewing((v) => (v && v.id === id ? { ...v, rewardPaid: true } : v))
  }

  function recordReferral() {
    if (!newCandidate.trim() || !newRole.trim() || !newReferrerId) return
    addReferral({ candidateName: newCandidate.trim(), role: newRole.trim(), department: newDepartment, referredBy: newReferrerId })
    setRecording(false)
    setNewCandidate('')
    setNewRole('')
    setNewDepartment('Technology')
    setNewReferrerId('')
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="referrals" badges={{ referrals: pendingReview }} />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Referrals</span>
        <button className="btn-dark" onClick={() => setRecording(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> Record a referral
        </button>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Referrals" value={String(totalReferrals)} hint="All time" />
        <Stat label="Pending Review" value={String(pendingReview)} hint="Submitted or interviewing" />
        <Stat label="Hired" value={String(hired)} hint="Became employees" />
        <Stat label="Rewards Paid" value={`$${rewardsPaid.toLocaleString()}`} hint="Across all hires" />
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input
              className="input"
              style={{ paddingLeft: 30 }}
              placeholder="Candidate or referrer name"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Status</div>
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as ReferralStatus | 'All')}>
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
          {filtered.length} of {referrals.length} referrals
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
              <th className="th2">Referred By</th>
              <th className="th2">Status</th>
              <th className="th2">Submitted</th>
              <th className="th2">Reward</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No referrals match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const referrer = personById(r.referredBy)
                return (
                  <tr key={r.id}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => setViewing(r)} aria-label="View" title="View">
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                    </td>
                    <td className="td2" data-primary>{r.candidateName}</td>
                    <td className="td2" data-meta data-label="Role">{r.role}</td>
                    <td className="td2" data-meta data-label="Department">{r.department}</td>
                    <td className="td2" data-meta data-label="Referred by">
                      {referrer && (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <div className="avatar" style={{ width: 22, height: 22, fontSize: 10 }}>{avatarContent(referrer)}</div>
                          {referrer.name}
                        </span>
                      )}
                    </td>
                    <td className="td2" data-status><span className={`badge ${statusBadge[r.status]}`}>{r.status}</span></td>
                    <td className="td2" data-meta data-label="Submitted">{fmtDate(r.submittedDate)}</td>
                    <td className="td2" data-meta data-label="Reward">
                      {r.status === 'Hired' ? (
                        <span className={`badge ${r.rewardPaid ? 'b-pine' : 'b-ember'}`}>
                          ${r.rewardAmount} {r.rewardPaid ? 'Paid' : 'Pending'}
                        </span>
                      ) : (
                        <span style={{ color: 'var(--color-text-tertiary)' }}>—</span>
                      )}
                    </td>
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
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>Referral</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Candidate" value={viewing.candidateName} />
              <ViewField label="Role" value={viewing.role} />
              <ViewField label="Department" value={viewing.department} />
              <ViewField label="Referred By" value={personById(viewing.referredBy)?.name ?? '—'} />
              <ViewField label="Submitted" value={fmtDate(viewing.submittedDate)} />
              <div>
                <div className="field-label">Status</div>
                <Select className="input" value={viewing.status} onChange={(e) => updateStatus(viewing.id, e.target.value as ReferralStatus)}>
                  {(['Submitted', 'Interviewing', 'Hired', 'Rejected'] as ReferralStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
              {viewing.status === 'Hired' && (
                <div>
                  <div className="field-label">Reward</div>
                  {viewing.rewardPaid ? (
                    <span className="badge b-pine">${viewing.rewardAmount} paid</span>
                  ) : (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span className="badge b-ember">${viewing.rewardAmount} pending</span>
                      <button className="btn-outline" onClick={() => markRewardPaid(viewing.id)}>Mark as paid</button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {recording && (
        <div className="modal-backdrop" onClick={() => setRecording(false)}>
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>Record a referral</div>
              <button onClick={() => setRecording(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div>
              <div className="field-label">Candidate Name</div>
              <input className="input" value={newCandidate} onChange={(e) => setNewCandidate(e.target.value)} placeholder="e.g. Jordan Blake" />
            </div>
            <div>
              <div className="field-label">Role</div>
              <input className="input" value={newRole} onChange={(e) => setNewRole(e.target.value)} placeholder="e.g. Backend Engineer" />
            </div>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <div className="field-label">Department</div>
                <Select className="input" value={newDepartment} onChange={(e) => setNewDepartment(e.target.value as Department)}>
                  {(['Technology', 'Growth', 'Strategy', 'Operations', 'People'] as Department[]).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </Select>
              </div>
              <div style={{ flex: 1 }}>
                <div className="field-label">Referred By</div>
                <Select className="input" value={newReferrerId} onChange={(e) => setNewReferrerId(e.target.value)}>
                  <option value="">Search for an employee…</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>{p.name}</option>
                  ))}
                </Select>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setRecording(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newCandidate.trim() || !newRole.trim() || !newReferrerId} onClick={recordReferral}>Record referral</button>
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
