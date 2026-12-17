import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { usePeople, personById } from '../../data/people'
import { useFinanceSupportRequests, updateFinanceSupportStatus, type SupportRequest, type SupportType, type SupportStatus } from '../../data/financeSupport'

const statusBadge: Record<SupportStatus, string> = {
  Pending: 'b-ember',
  Approved: 'b-neutral',
  Rejected: 'b-danger',
  Disbursed: 'b-pine',
}

const statusOptions: Array<SupportStatus | 'All'> = ['All', 'Pending', 'Approved', 'Rejected', 'Disbursed']
const typeOptions: Array<SupportType | 'All'> = ['All', 'Salary Advance', 'Emergency Loan', 'Medical Assistance', 'Education Support']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function FinanceSupport() {
  usePeople()
  const requests = useFinanceSupportRequests()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<SupportStatus | 'All'>('All')
  const [type, setType] = useState<SupportType | 'All'>('All')
  const [viewing, setViewing] = useState<SupportRequest | null>(null)

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return requests.filter((r) => {
      const person = personById(r.personId)
      if (status !== 'All' && r.status !== status) return false
      if (type !== 'All' && r.type !== type) return false
      if (q && !person?.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [requests, search, status, type])

  const pending = requests.filter((r) => r.status === 'Pending').length
  const approved = requests.filter((r) => r.status === 'Approved').length
  const totalDisbursed = requests.filter((r) => r.status === 'Disbursed').reduce((sum, r) => sum + r.amount, 0)

  function updateStatus(id: string, next: SupportStatus) {
    updateFinanceSupportStatus(id, next)
    setViewing((v) => (v && v.id === id ? { ...v, status: next } : v))
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="finance-support" badges={{ 'finance-support': pending }} />}
    >
      <div className="page-title">Finance Support</div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Requests" value={String(requests.length)} hint="All time" />
        <Stat label="Pending Review" value={String(pending)} hint="Awaiting a decision" />
        <Stat label="Approved" value={String(approved)} hint="Not yet disbursed" />
        <Stat label="Total Disbursed" value={`$${totalDisbursed.toLocaleString()}`} hint="Paid out to date" />
        <Stat label="Outstanding Loans" value={`$${requests.filter((r) => r.status === 'Disbursed' && r.repaymentMonths && (r.type === 'Emergency Loan' || r.type === 'Salary Advance')).reduce((sum, r) => sum + r.amount, 0).toLocaleString()}`} hint={`${requests.filter((r) => r.status === 'Disbursed' && r.repaymentMonths && (r.type === 'Emergency Loan' || r.type === 'Salary Advance')).length} loans & advances being repaid`} />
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
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as SupportStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 180px' }}>
          <div className="field-label">Type</div>
          <Select className="input" value={type} onChange={(e) => setType(e.target.value as SupportType | 'All')}>
            {typeOptions.map((t) => (
              <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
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
              <th className="th2">Amount</th>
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
                const person = personById(r.personId)
                return (
                  <tr key={r.id}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => setViewing(r)} aria-label="View" title="View">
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
                    <td className="td2" data-meta data-label="Type">{r.type}</td>
                    <td className="td2 mono" data-meta data-label="Amount">${r.amount.toLocaleString()}</td>
                    <td className="td2" data-meta data-label="Requested">{fmtDate(r.requestedDate)}</td>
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
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>Finance support request</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Employee" value={personById(viewing.personId)?.name ?? '—'} />
              <ViewField label="Type" value={viewing.type} />
              <ViewField label="Amount" value={`$${viewing.amount.toLocaleString()}`} />
              <ViewField label="Reason" value={viewing.reason} />
              <ViewField label="Requested" value={fmtDate(viewing.requestedDate)} />
              {viewing.repaymentMonths && <ViewField label="Repayment term" value={`${viewing.repaymentMonths} months`} />}
              <div>
                <div className="field-label">Status</div>
                <Select className="input" value={viewing.status} onChange={(e) => updateStatus(viewing.id, e.target.value as SupportStatus)}>
                  {(['Pending', 'Approved', 'Rejected', 'Disbursed'] as SupportStatus[]).map((s) => (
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
