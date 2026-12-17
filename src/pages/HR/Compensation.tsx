import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import DatePicker from '../../components/DatePicker'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { usePeople, personById, type Department } from '../../data/people'
import { useCompensationRecords, useCompensationHistory, decideIncrease, proposeIncrease, type CompRecord, type Band, type CompStatus } from '../../data/compensation'

const statusBadge: Record<CompStatus, string> = {
  'On Track': 'b-pine',
  'Review Due': 'b-ember',
  'Increase Pending': 'b-neutral',
}

const bandOptions: Array<Band | 'All'> = ['All', 'L1', 'L2', 'L3', 'L4', 'L5']
const departmentOptions: Array<Department | 'All'> = ['All', 'Technology', 'Growth', 'Strategy', 'Operations', 'People']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Compensation() {
  usePeople()
  const records = useCompensationRecords()
  const [search, setSearch] = useState('')
  const [band, setBand] = useState<Band | 'All'>('All')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const [viewing, setViewing] = useState<CompRecord | null>(null)
  const changeLog = useCompensationHistory()
  const [proposedAmount, setProposedAmount] = useState('')
  const [proposedEffective, setProposedEffective] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return records.filter((r) => {
      const person = personById(r.personId)
      if (band !== 'All' && r.band !== band) return false
      if (department !== 'All' && person?.department !== department) return false
      if (q && !person?.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [records, search, band, department])

  const totalMonthlyPayroll = records.reduce((sum, r) => sum + r.monthlySalary, 0)
  const avgSalary = records.length ? Math.round(totalMonthlyPayroll / records.length) : 0
  const reviewsDue = records.filter((r) => r.status === 'Review Due').length
  const increasesPending = records.filter((r) => r.status === 'Increase Pending').length

  function openView(r: CompRecord) {
    setViewing(r)
    setProposedAmount(r.proposedSalary ? String(r.proposedSalary) : '')
    setProposedEffective(r.proposedEffective ?? '')
  }

  function submitProposal() {
    if (!viewing || !proposedAmount || !proposedEffective) return
    const amount = Number(proposedAmount)
    proposeIncrease(viewing.personId, amount, proposedEffective)
    setViewing((v) => (v ? { ...v, status: 'Increase Pending', proposedSalary: amount, proposedEffective } : v))
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="compensation" badges={{ compensation: reviewsDue + increasesPending }} />}
    >
      <div className="page-title">Compensation</div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ fontWeight: 700, fontSize: 15 }}>Pending change requests</div>
        {records.filter((r) => r.proposedSalary !== undefined).length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No pending compensation change requests.</div>
        ) : (
          records.filter((r) => r.proposedSalary !== undefined).map((r) => (
            <div key={r.personId} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', padding: '8px 0', borderTop: '1px solid var(--table-row-border)' }}>
              <div style={{ flex: '1 1 220px', minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{personById(r.personId)?.name}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                  ${r.monthlySalary.toLocaleString()} → ${r.proposedSalary!.toLocaleString()} / month{r.proposedEffective ? ` · effective ${fmtDate(r.proposedEffective)}` : ''}
                </div>
              </div>
              <button className="btn-outline" onClick={() => decideIncrease(r.personId, 'Rejected')}>Reject</button>
              <button className="btn-dark" onClick={() => decideIncrease(r.personId, 'Approved')}>Approve</button>
            </div>
          ))
        )}
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Monthly Payroll" value={`$${totalMonthlyPayroll.toLocaleString()}`} hint="Across these employees" />
        <Stat label="Average Salary" value={`$${avgSalary.toLocaleString()}`} hint="Per month" />
        <Stat label="Reviews Due" value={String(reviewsDue)} hint="Overdue for a review" />
        <Stat label="Increases Pending" value={String(increasesPending)} hint="Awaiting sign-off" />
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
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Band</div>
          <Select className="input" value={band} onChange={(e) => setBand(e.target.value as Band | 'All')}>
            {bandOptions.map((b) => (
              <option key={b} value={b}>{b === 'All' ? 'All Bands' : b}</option>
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
          {filtered.length} of {records.length} employees
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Employee</th>
              <th className="th2">Department</th>
              <th className="th2">Monthly Salary</th>
              <th className="th2">Band</th>
              <th className="th2">Last Review</th>
              <th className="th2">Next Review</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={8} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No employees match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const person = personById(r.personId)
                return (
                  <tr key={r.personId}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => openView(r)} aria-label="View" title="View">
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
                    <td className="td2" data-meta data-label="Department">{person?.department ?? '—'}</td>
                    <td className="td2 mono" data-meta data-label="Monthly Salary">${r.monthlySalary.toLocaleString()}</td>
                    <td className="td2" data-meta data-label="Band">{r.band}</td>
                    <td className="td2" data-meta data-label="Last Review">{fmtDate(r.lastReview)}</td>
                    <td className="td2" data-meta data-label="Next Review">{fmtDate(r.nextReview)}</td>
                    <td className="td2" data-status><span className={`badge ${statusBadge[r.status]}`}>{r.status}</span></td>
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
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{personById(viewing.personId)?.name}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Current Monthly Salary" value={`$${viewing.monthlySalary.toLocaleString()}`} />
              <ViewField label="Band" value={viewing.band} />
              <ViewField label="Last Review" value={fmtDate(viewing.lastReview)} />
              <ViewField label="Next Review Due" value={fmtDate(viewing.nextReview)} />
              <div>
                <div className="field-label">Change history</div>
                {changeLog.filter((c) => c.personId === viewing.personId).length === 0 ? (
                  <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No changes recorded yet.</div>
                ) : (
                  changeLog.filter((c) => c.personId === viewing.personId).map((c, i) => (
                    <div key={i} style={{ fontSize: 13, display: 'flex', justifyContent: 'space-between', gap: 8, padding: '3px 0' }}>
                      <span>{fmtDate(c.date)} · {c.action}</span>
                      <span className="mono">${c.from.toLocaleString()} → ${c.to.toLocaleString()}</span>
                    </div>
                  ))
                )}
              </div>
              <div>
                <div className="field-label">Status</div>
                <span className={`badge ${statusBadge[viewing.status]}`}>{viewing.status}</span>
              </div>

              {viewing.status === 'Increase Pending' && viewing.proposedSalary && (
                <div className="card" style={{ background: 'var(--color-background-muted)' }}>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Proposed increase</div>
                  <div style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>
                    ${viewing.monthlySalary.toLocaleString()} → ${viewing.proposedSalary.toLocaleString()}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                    Effective {viewing.proposedEffective ? fmtDate(viewing.proposedEffective) : '—'}
                  </div>
                </div>
              )}

              <div style={{ borderTop: '1px solid var(--color-border-default)', paddingTop: 10 }}>
                <div className="field-label">Propose an increase</div>
                <div style={{ display: 'flex', gap: 10 }}>
                  <input
                    className="input"
                    type="number"
                    placeholder="New monthly salary"
                    value={proposedAmount}
                    onChange={(e) => setProposedAmount(e.target.value)}
                  />
                  <DatePicker value={proposedEffective} onChange={setProposedEffective} ariaLabel="Effective date" />
                </div>
                <button
                  className="btn-dark"
                  style={{ marginTop: 10 }}
                  disabled={!proposedAmount || !proposedEffective}
                  onClick={submitProposal}
                >
                  Submit proposal
                </button>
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
