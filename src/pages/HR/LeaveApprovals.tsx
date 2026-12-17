import Segmented from '../../components/Segmented'
import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import DatePicker from '../../components/DatePicker'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { SESSION_ROLE } from '../../data/session'
import { Can } from '../../components/Guard'
import { useCan, teamScope } from '../../data/access'
import { CURRENT_USER_ID, usePeople, personByName, type Department, type Person } from '../../data/people'
import { useCalendarEvents } from '../../data/calendarEvents'
import {
  useLeaveRequests,
  addLeaveRequest,
  updateLeaveRequest,
  overallLeaveStatus,
  leaveEndDate,
  leaveCoversDate,
  leaveWorkingDays,
  parseLeaveDate,
  formatLeaveDate,
  PTO_TOTAL_ACCRUED,
  countWorkingDays,
  type LeaveRequest,
  type LeaveType,
  type LeaveUnit,
  type LeaveStatus,
  type TrackStatus,
} from '../../data/leave'

type Tab = 'Approvals' | 'Coverage' | 'Balances' | 'Payroll' | 'History'
type RequestTab = 'Leave Requests' | 'LIEU Requests'

const trackBadge: Record<TrackStatus, string> = {
  Approved: 'b-pine',
  Pending: 'b-ember',
  Rejected: 'b-danger',
  'N/A': 'b-neutral',
}

const leaveTypeOptions: Array<LeaveType | 'All'> = ['All', 'PTO', 'Sick Leave', 'Unpaid Time Off', 'Maternity Leave', 'Paternity Leave', 'Accrued Public Holiday', 'LIEU']
const statusOptions: Array<LeaveStatus | 'All'> = ['All', 'Pending', 'Approved', 'Rejected']
const departmentOptions: Array<Department | 'All'> = ['All', 'Technology', 'Growth', 'Strategy', 'Operations', 'People']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

function todayYmd(): string {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function LeaveApprovals() {
  const people = usePeople()
  const everyRequest = useLeaveRequests()
  // Line Managers only see their own team's requests (and never their own); HR and Admin see everyone's.
  const scope = teamScope()
  const allRequests = scope ? everyRequest.filter((r) => { const p = personByName(r.requestedBy); return p && p.id !== CURRENT_USER_ID && scope.includes(p.id) }) : everyRequest
  const calendarEvents = useCalendarEvents()
  const canPayrollTab = useCan('hr.compensation') || SESSION_ROLE === 'admin'
  const tabs = (['Approvals', 'Coverage', 'Balances', 'Payroll', 'History'] as Tab[]).filter((t) => t !== 'Payroll' || canPayrollTab)
  const [tab, setTab] = useState<Tab>('Approvals')
  const [adding, setAdding] = useState<'Leave' | 'LIEU' | null>(null)

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="manage-leave" badges={{ 'manage-leave': allRequests.filter((r) => r.status === 'Pending').length }} />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }} className="page-title">
        <span>Leave</span>
        <Can cap="hr.manage">
          <div style={{ display: 'flex', gap: 10 }}>
            <button className="btn-outline" onClick={() => setAdding('LIEU')}>Add LIEU manually</button>
            <button className="btn-dark" onClick={() => setAdding('Leave')}>Add leave manually</button>
          </div>
        </Can>
      </div>

      {adding && <AddLeaveModal people={people} defaultLieu={adding === 'LIEU'} onClose={() => setAdding(null)} />}

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)', flexWrap: 'wrap' }}>
        {tabs.map((t) => (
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

      {tab === 'Approvals' && <ApprovalsTab requests={allRequests} />}
      {tab === 'Coverage' && <CoverageTab requests={allRequests} people={people} calendarEvents={calendarEvents} />}
      {tab === 'Balances' && <BalancesTab requests={allRequests} people={people} />}
      {tab === 'Payroll' && <PayrollTab requests={allRequests} people={people} />}
      {tab === 'History' && <HistoryTab requests={allRequests} />}
    </AppShell>
  )
}

// ---------------------------------------------------------------------------------------
// Approvals
// ---------------------------------------------------------------------------------------

function ApprovalsTab({ requests }: { requests: LeaveRequest[] }) {
  const [requestTab, setRequestTab] = useState<RequestTab>('Leave Requests')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<LeaveStatus | 'All'>('All')
  const [leaveType, setLeaveType] = useState<LeaveType | 'All'>('All')
  const [employee, setEmployee] = useState('All')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const [reviewing, setReviewing] = useState<LeaveRequest | null>(null)

  const scoped = requestTab === 'Leave Requests' ? requests.filter((r) => r.type !== 'LIEU') : requests.filter((r) => r.type === 'LIEU')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return scoped.filter((r) => {
      const person = personByName(r.requestedBy)
      if (status !== 'All' && r.status !== status) return false
      if (leaveType !== 'All' && r.type !== leaveType) return false
      if (department !== 'All' && person?.department !== department) return false
      if (employee !== 'All' && r.requestedBy !== employee) return false
      if (q && !r.requestedBy.toLowerCase().includes(q)) return false
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, search, status, leaveType, department, employee])
  const employeeNames = useMemo(() => [...new Set(scoped.map((r) => r.requestedBy))].sort(), [scoped])

  const total = requests.length
  const pending = requests.filter((r) => r.status === 'Pending').length
  const approved = requests.filter((r) => r.status === 'Approved').length
  const rejected = requests.filter((r) => r.status === 'Rejected').length

  function save(patch: { lineManagerStatus: TrackStatus; hrStatus: TrackStatus; rejectReason?: string }) {
    if (!reviewing) return
    const nextStatus = overallLeaveStatus(patch.lineManagerStatus, patch.hrStatus)
    updateLeaveRequest(reviewing.id, { ...patch, status: nextStatus })
    setReviewing(null)
  }

  return (
    <>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Requests" value={String(total)} hint="All time" />
        <Stat label="Pending" value={String(pending)} hint="Awaiting a decision" />
        <Stat label="Approved" value={String(approved)} hint="Both tracks cleared" />
        <Stat label="Rejected" value={String(rejected)} hint="Declined by either track" />
      </div>

      <Segmented
        ariaLabel="Request type"
        value={requestTab}
        onChange={(v) => setRequestTab(v as RequestTab)}
        options={[
          { value: 'Leave Requests', label: 'Leave Requests', count: requests.filter((r) => r.type !== 'LIEU').length },
          { value: 'LIEU Requests', label: 'LIEU Requests', count: requests.filter((r) => r.type === 'LIEU').length },
        ]}
      />

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 200px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Employee name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Status</div>
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as LeaveStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 180px' }}>
          <div className="field-label">Leave Type</div>
          <Select className="input" value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType | 'All')}>
            {leaveTypeOptions.map((t) => (
              <option key={t} value={t}>{t === 'All' ? 'All Leave Types' : t}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Employee</div>
          <Select className="input" value={employee} onChange={(e) => setEmployee(e.target.value)}>
            <option value="All">All Employees</option>
            {employeeNames.map((n) => <option key={n} value={n}>{n}</option>)}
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
          {filtered.length} of {scoped.length} requests
        </div>
      </div>

      <RequestsTable requests={filtered} onReview={setReviewing} />

      {reviewing && <ReviewModal request={reviewing} onClose={() => setReviewing(null)} onSave={save} />}
    </>
  )
}

function RequestsTable({ requests: allRequests, onReview }: { requests: LeaveRequest[]; onReview: (r: LeaveRequest) => void }) {
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState(1)
  const pages = Math.max(1, Math.ceil(allRequests.length / pageSize))
  const current = Math.min(page, pages)
  const requests = allRequests.slice((current - 1) * pageSize, current * pageSize)
  return (
    <>
    <div className="card" style={{ padding: 0, overflow: 'auto' }}>
      <table className="rt">
        <thead>
          <tr>
            <th className="th2"></th>
            <th className="th2">Employee</th>
            <th className="th2">Department</th>
            <th className="th2">Type</th>
            <th className="th2">Dates</th>
            <th className="th2">Days</th>
            <th className="th2">Line Manager</th>
            <th className="th2">HR / Admin</th>
            <th className="th2">Submitted</th>
            <th className="th2">Description</th>
          </tr>
        </thead>
        <tbody>
          {requests.length === 0 ? (
            <tr>
              <td className="td2" colSpan={10} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                No requests match these filters.
              </td>
            </tr>
          ) : (
            requests.map((r) => {
              const person = personByName(r.requestedBy)
              const lm = r.lineManagerStatus ?? r.status
              const hr = r.hrStatus ?? r.status
              return (
                <tr key={r.id}>
                  <td className="td2" data-actions>
                    <button className="row-action-btn" onClick={() => onReview(r)} aria-label="Review" title="Review">
                      <EyeIcon size={14} color="var(--color-text-secondary)" />
                    </button>
                  </td>
                  <td className="td2" data-primary>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {person && <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>}
                      {r.requestedBy}
                    </span>
                  </td>
                  <td className="td2" data-meta data-label="Department">{person?.department ?? '—'}</td>
                  <td className="td2" data-meta data-label="Type">{r.type}</td>
                  <td className="td2" data-meta data-label="Dates">
                    {r.date}{r.days > 1 ? ` – ${leaveEndDate(r)}` : ''}
                    <div style={{ fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--color-text-tertiary)' }}>
                      {r.unit && r.unit !== 'Full Day' ? r.unit.replace('Half Day (', 'Half day – ').replace(')', '') : 'Full day'}
                    </div>
                  </td>
                  <td className="td2" data-meta data-label="Days">{r.days}d</td>
                  <td className="td2" data-status><span className={`badge ${trackBadge[lm]}`}>{lm}{r.lineManagerName ? ` · ${r.lineManagerName}` : ''}</span></td>
                  <td className="td2" data-status><span className={`badge ${trackBadge[hr]}`}>{hr}{r.hrName ? ` · ${r.hrName}` : ''}</span></td>
                  <td className="td2" data-meta data-label="Submitted">{r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—'}</td>
                  <td className="td2 wrap" data-meta data-label="Description">{r.description ?? '—'}</td>
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
    {allRequests.length > 10 && (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 13, color: 'var(--color-text-secondary)' }}>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          Rows per page
          <select className="input" style={{ width: 80 }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}>
            {[10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <span>{(current - 1) * pageSize + 1}–{Math.min(current * pageSize, allRequests.length)} of {allRequests.length}</span>
        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button className="btn-outline" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
          Page {current} of {pages}
          <button className="btn-outline" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
        </span>
      </div>
    )}
    </>
  )
}

function ReviewModal({
  request,
  onClose,
  onSave,
}: {
  request: LeaveRequest
  onClose: () => void
  onSave: (patch: { lineManagerStatus: TrackStatus; hrStatus: TrackStatus; rejectReason?: string }) => void
}) {
  const [lineManagerStatus, setLineManagerStatus] = useState<TrackStatus>(request.lineManagerStatus ?? request.status)
  const [hrStatus, setHrStatus] = useState<TrackStatus>(request.hrStatus ?? request.status)
  const [rejectReason, setRejectReason] = useState(request.rejectReason ?? '')
  const person = personByName(request.requestedBy)
  const rejecting = lineManagerStatus === 'Rejected' || hrStatus === 'Rejected'

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{request.requestedBy}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <ViewField label="Department" value={person?.department ?? '—'} />
          <ViewField label="Type" value={request.type} />
          <ViewField label="Dates" value={`${request.date}${request.days > 1 ? ` – ${leaveEndDate(request)}` : ''}`} />
          <ViewField label="Days" value={`${request.days}d (${request.unit ?? 'Full Day'})`} />
          {request.description && <ViewField label="Description" value={request.description} />}
          <div>
            <div className="field-label">Line Manager{request.lineManagerName ? ` (${request.lineManagerName})` : ''}</div>
            <Select className="input" value={lineManagerStatus} onChange={(e) => setLineManagerStatus(e.target.value as TrackStatus)}>
              {(['Pending', 'Approved', 'Rejected', 'N/A'] as TrackStatus[]).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div>
            <div className="field-label">HR / Admin{request.hrName ? ` (${request.hrName})` : ''}{SESSION_ROLE === 'manager' ? ' · HR decides this track' : ''}</div>
            <Select className="input" disabled={SESSION_ROLE === 'manager'} value={hrStatus} onChange={(e) => setHrStatus(e.target.value as TrackStatus)}>
              {(['Pending', 'Approved', 'Rejected'] as TrackStatus[]).map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </div>
          {rejecting && (
            <div>
              <div className="field-label">Reason for rejecting</div>
              <textarea className="input" rows={2} style={{ resize: 'vertical' }} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} placeholder="e.g. Critical business requirements" />
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 4 }}>The employee sees this on My Leave.</div>
            </div>
          )}
          <button className="btn-dark" disabled={rejecting && rejectReason.trim().length === 0} onClick={() => onSave({ lineManagerStatus, hrStatus, rejectReason: rejecting ? rejectReason.trim() : undefined })}>Save decision</button>
        </div>
      </div>
    </div>
  )
}

// This skips the approval chain — it records leave that's already happened (e.g. backfilling
// from a spreadsheet), created already-approved on both tracks, same as the live reference.
function AddLeaveModal({ people, defaultLieu, onClose }: { people: Person[]; defaultLieu: boolean; onClose: () => void }) {
  const [personId, setPersonId] = useState('')
  const [leaveType, setLeaveType] = useState<LeaveType>(defaultLieu ? 'LIEU' : 'PTO')
  const [unit, setUnit] = useState<LeaveUnit>('Full Day')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [reason, setReason] = useState('')

  const days = unit !== 'Full Day' ? 0.5 : startDate && endDate ? Math.max(1, countWorkingDays(startDate, endDate)) : 0
  const canSubmit = personId && startDate && (unit !== 'Full Day' || endDate) && days > 0

  function changeUnit(next: LeaveUnit) {
    setUnit(next)
    if (next !== 'Full Day') setEndDate(startDate)
  }

  function submit() {
    if (!canSubmit) return
    const person = people.find((p) => p.id === personId)
    if (!person) return
    const request = addLeaveRequest({
      type: leaveType,
      date: formatLeaveDate(new Date(startDate + 'T00:00:00')),
      requestedBy: person.name,
      days,
      unit,
      description: reason.trim() || undefined,
    })
    // Backfilled leave is recorded already-approved — no one needs to review it.
    updateLeaveRequest(request.id, { lineManagerStatus: 'Approved', hrStatus: 'Approved', status: 'Approved' })
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{defaultLieu ? 'Add LIEU manually' : 'Add leave manually'}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>

        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', background: 'var(--color-background-muted)', borderRadius: 8, padding: 10 }}>
          This skips the approval chain. Use it to record leave that's already happened — the entry is created already approved, and no one is asked to review it.
        </div>

        <div>
          <div className="field-label">Employee</div>
          <Select className="input" value={personId} onChange={(e) => setPersonId(e.target.value)}>
            <option value="">Search for an employee…</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
        </div>

        <div>
          <div className="field-label">Leave Type</div>
          <Select className="input" value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)}>
            {leaveTypeOptions.filter((t) => t !== 'All').map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </div>

        <div>
          <div className="field-label">Day Unit</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['Full Day', 'Half Day (AM)', 'Half Day (PM)'] as LeaveUnit[]).map((u) => (
              <button key={u} className={unit === u ? 'btn-dark' : 'btn-outline'} style={{ fontSize: 12, padding: '6px 12px' }} onClick={() => changeUnit(u)}>
                {u}
              </button>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div className="field-label">Start Date</div>
            <DatePicker value={startDate} onChange={(v) => { setStartDate(v); if (unit !== 'Full Day') setEndDate(v) }} />
          </div>
          <div style={{ flex: 1 }}>
            <div className="field-label">End Date</div>
            <DatePicker value={endDate} onChange={setEndDate} min={startDate} disabled={unit !== 'Full Day'} />
          </div>
        </div>

        {startDate && (unit !== 'Full Day' || endDate) && (
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{days} working day{days === 1 ? '' : 's'}</div>
        )}

        <div>
          <div className="field-label">Reason (optional)</div>
          <textarea
            className="input"
            rows={2}
            style={{ resize: 'vertical' }}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. imported from the previous spreadsheet"
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!canSubmit} onClick={submit}>Record leave</button>
        </div>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------------------
// Coverage
// ---------------------------------------------------------------------------------------

function CoverageTab({ requests, people, calendarEvents }: { requests: LeaveRequest[]; people: ReturnType<typeof usePeople>; calendarEvents: ReturnType<typeof useCalendarEvents> }) {
  const today = todayYmd()
  const now = new Date()

  const approvedToday = requests.filter((r) => r.status === 'Approved' && leaveCoversDate(r, today))
  const onLeaveToday = new Set(approvedToday.map((r) => r.requestedBy)).size
  const teamSize = people.length

  const leaveDaysThisMonth = requests
    .filter((r) => r.status === 'Approved')
    .reduce((sum, r) => sum + leaveWorkingDays(r).filter((d) => d.startsWith(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)).length, 0)

  const next14 = useMemo(() => {
    const cutoff = new Date(now)
    cutoff.setDate(cutoff.getDate() + 14)
    return requests
      .filter((r) => r.status === 'Approved')
      .filter((r) => {
        const start = parseLeaveDate(r.date)
        return start && start >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) && start <= cutoff
      })
      .sort((a, b) => (parseLeaveDate(a.date)?.getTime() ?? 0) - (parseLeaveDate(b.date)?.getTime() ?? 0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requests])

  const upcomingHolidays = useMemo(() => {
    const cutoff = new Date(now)
    cutoff.setDate(cutoff.getDate() + 30)
    return calendarEvents
      .filter((e) => e.category === 'Public Holiday')
      .filter((e) => {
        const d = new Date(e.date + 'T00:00:00')
        return d >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) && d <= cutoff
      })
      .sort((a, b) => a.date.localeCompare(b.date))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [calendarEvents])

  return (
    <>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Team Size" value={String(teamSize)} hint="Total employees" />
        <Stat label="On Leave Today" value={String(onLeaveToday)} hint="Approved for today" />
        <Stat label="Available Today" value={String(teamSize - onLeaveToday)} hint="Not on leave" />
        <Stat label="Leave Days This Month" value={String(leaveDaysThisMonth)} hint="Approved, working days" />
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>Approved Leaves — Next 14 days</div>
        {next14.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No approved leave in the next 14 days.</div>
        ) : (
          <table className="rt">
            <thead>
              <tr>
                <th className="th2">Employee</th>
                <th className="th2">Department</th>
                <th className="th2">Type</th>
                <th className="th2">Dates</th>
                <th className="th2">Days</th>
              </tr>
            </thead>
            <tbody>
              {next14.map((r) => {
                const person = personByName(r.requestedBy)
                return (
                  <tr key={r.id}>
                    <td className="td2" data-primary>{r.requestedBy}</td>
                    <td className="td2" data-meta data-label="Department">{person?.department ?? '—'}</td>
                    <td className="td2" data-meta data-label="Type">{r.type}</td>
                    <td className="td2" data-meta data-label="Dates">
                    {r.date}{r.days > 1 ? ` – ${leaveEndDate(r)}` : ''}
                    <div style={{ fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--color-text-tertiary)' }}>
                      {r.unit && r.unit !== 'Full Day' ? r.unit.replace('Half Day (', 'Half day – ').replace(')', '') : 'Full day'}
                    </div>
                  </td>
                    <td className="td2" data-meta data-label="Days">{r.days}d</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>Holidays — Next 30 Days</div>
        {upcomingHolidays.length === 0 ? (
          <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No public holidays in the next 30 days.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {upcomingHolidays.map((h, i) => (
              <div key={h.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)' }}>
                <span style={{ fontSize: 13, display: 'flex', alignItems: 'center', gap: 8 }}>
                  {h.title} {h.detail && <span style={{ color: 'var(--color-text-secondary)' }}>{h.detail}</span>}
                </span>
                <span className="mono" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{fmtDate(h.date)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

// ---------------------------------------------------------------------------------------
// Balances
// ---------------------------------------------------------------------------------------

function BalancesTab({ requests, people }: { requests: LeaveRequest[]; people: ReturnType<typeof usePeople> }) {
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState<Department | 'All'>('All')
  const [show, setShow] = useState<'Everyone' | 'With pending' | 'Low balance'>('Everyone')
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState(1)

  const rows = useMemo(() => {
    return people
      .map((p) => {
        // Only PTO draws on this balance — sick leave, unpaid time off and LIEU have their own rules.
        const mine = requests.filter((r) => r.requestedBy === p.name && r.type === 'PTO')
        const taken = mine.filter((r) => r.status === 'Approved').reduce((sum, r) => sum + r.days, 0)
        const pending = mine.filter((r) => r.status === 'Pending').reduce((sum, r) => sum + r.days, 0)
        const available = Math.max(PTO_TOTAL_ACCRUED - taken - pending, 0)
        return { person: p, taken, pending, available, pct: Math.min(100, Math.round(((taken + pending) / PTO_TOTAL_ACCRUED) * 100)) }
      })
      .filter((r) => (department === 'All' || r.person.department === department) && (!search.trim() || r.person.name.toLowerCase().includes(search.trim().toLowerCase())))
      .filter((r) => show === 'Everyone' || (show === 'With pending' ? r.pending > 0 : r.available <= 2))
  }, [requests, people, search, department, show])
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages)
  const visible = rows.slice((current - 1) * pageSize, current * pageSize)

  return (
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
        <div style={{ flex: '1 1 180px' }}>
          <div className="field-label">Department</div>
          <Select className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department | 'All')}>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Show</div>
          <Select className="input" value={show} onChange={(e) => { setShow(e.target.value as typeof show); setPage(1) }}>
            <option value="Everyone">Everyone</option>
            <option value="With pending">With pending leave</option>
            <option value="Low balance">Low balance (≤ 2d)</option>
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {rows.length} of {people.length} employees
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Employee</th>
              <th className="th2">Department</th>
              <th className="th2">Balance</th>
              <th className="th2">PTO</th>
              <th className="th2">Taken</th>
              <th className="th2">Pending</th>
              <th className="th2">Available</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ person, taken, pending, available, pct }) => (
              <tr key={person.id}>
                <td className="td2" data-primary>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>
                    {person.name}
                  </span>
                </td>
                <td className="td2" data-meta data-label="Department">{person.department ?? '—'}</td>
                <td className="td2" data-meta data-label="Balance">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 60, height: 6, background: 'var(--color-border-default)', borderRadius: 9999, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${pct}%`, background: 'var(--brand-deep)' }} />
                    </div>
                    <span className="mono" style={{ fontSize: 12 }}>{pct}%</span>
                  </div>
                </td>
                <td className="td2 mono" data-meta data-label="PTO">{PTO_TOTAL_ACCRUED}d</td>
                <td className="td2 mono" data-meta data-label="Taken">{taken}d</td>
                <td className="td2 mono" data-meta data-label="Pending">{pending}d</td>
                <td className="td2 mono" data-meta data-label="Available" style={{ background: 'rgba(58,168,160,0.14)' }}>{available.toFixed(1)}d</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length > 10 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 13, color: 'var(--color-text-secondary)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            Rows per page
            <select className="input" style={{ width: 80 }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}>
              {[10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <span>{(current - 1) * pageSize + 1}–{Math.min(current * pageSize, rows.length)} of {rows.length}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn-outline" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
            Page {current} of {pages}
            <button className="btn-outline" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
          </span>
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------------------
// Payroll
// ---------------------------------------------------------------------------------------

function PayrollTab({ requests, people }: { requests: LeaveRequest[]; people: ReturnType<typeof usePeople> }) {
  const now = new Date()
  const periods = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
      return { value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, label: d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [period, setPeriod] = useState(periods[0].value)
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState(1)

  // Days that actually fall inside the chosen month: a request spanning two months is split
  // across them, a half-day counts 0.5.
  const rows = useMemo(() => {
    return people.map((p) => {
      const byType: Record<string, number> = {}
      for (const r of requests) {
        if (r.requestedBy !== p.name || r.status !== 'Approved') continue
        const days = leaveWorkingDays(r)
        if (days.length === 0) continue
        const perDay = r.days / days.length
        const inMonth = days.filter((d) => d.startsWith(period)).length
        if (inMonth > 0) byType[r.type] = (byType[r.type] ?? 0) + perDay * inMonth
      }
      const round = (n: number) => Math.round(n * 10) / 10
      const unpaid = round(byType['Unpaid Time Off'] ?? 0)
      const paid = round(Object.entries(byType).filter(([t]) => t !== 'Unpaid Time Off').reduce((sum, [, n]) => sum + n, 0))
      const breakdown = Object.entries(byType).map(([t, n]) => `${round(n)} d ${t === 'Unpaid Time Off' ? 'Unpaid' : t}`).join(', ')
      return { person: p, paid, unpaid, breakdown }
    })
  }, [requests, people, period])

  const totalPaid = Math.round(rows.reduce((sum, r) => sum + r.paid, 0) * 10) / 10
  const totalUnpaid = Math.round(rows.reduce((sum, r) => sum + r.unpaid, 0) * 10) / 10
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages)
  const visible = rows.slice((current - 1) * pageSize, current * pageSize)

  return (
    <>
      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
        <div style={{ width: 220 }}>
          <div className="field-label">Period</div>
          <Select className="input" value={period} onChange={(e) => { setPeriod(e.target.value); setPage(1) }}>
            {periods.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </Select>
        </div>
        <span style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          <span style={{ color: 'var(--brand-mid)' }}>{totalPaid}d paid</span>
          {' · '}
          <span style={{ color: totalUnpaid > 0 ? 'var(--danger-fg)' : undefined }}>{totalUnpaid}d unpaid</span>
          {' '}across {people.length} employees
        </span>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Employee</th>
              <th className="th2">Department</th>
              <th className="th2">Paid Leave Days</th>
              <th className="th2">Unpaid Leave Days</th>
              <th className="th2">Breakdown</th>
            </tr>
          </thead>
          <tbody>
            {visible.map(({ person, paid, unpaid, breakdown }) => (
              <tr key={person.id}>
                <td className="td2" data-primary>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>
                    {person.name}
                  </span>
                </td>
                <td className="td2" data-meta data-label="Department">{person.department ?? '—'}</td>
                <td className="td2 mono" data-meta data-label="Paid Leave Days" style={{ background: paid > 0 ? 'rgba(58,168,160,0.14)' : undefined }}>{paid}d</td>
                <td className="td2 mono" data-meta data-label="Unpaid Leave Days" style={{ background: unpaid > 0 ? 'rgba(220,80,40,0.14)' : undefined, color: unpaid > 0 ? 'var(--danger-fg)' : undefined }}>{unpaid}d</td>
                <td className="td2" data-meta data-label="Breakdown">{breakdown || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {rows.length > 10 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 13, color: 'var(--color-text-secondary)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            Rows per page
            <select className="input" style={{ width: 80 }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}>
              {[10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <span>{(current - 1) * pageSize + 1}–{Math.min(current * pageSize, rows.length)} of {rows.length}</span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn-outline" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
            Page {current} of {pages}
            <button className="btn-outline" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
          </span>
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------------------

function HistoryTab({ requests }: { requests: LeaveRequest[] }) {
  const [requestTab, setRequestTab] = useState<RequestTab>('Leave Requests')
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState<Department | 'All'>('All')

  const scoped = requestTab === 'Leave Requests' ? requests.filter((r) => r.type !== 'LIEU') : requests.filter((r) => r.type === 'LIEU')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return scoped
      .filter((r) => {
        const person = personByName(r.requestedBy)
        if (department !== 'All' && person?.department !== department) return false
        if (q && !r.requestedBy.toLowerCase().includes(q)) return false
        return true
      })
      .sort((a, b) => (parseLeaveDate(b.date)?.getTime() ?? 0) - (parseLeaveDate(a.date)?.getTime() ?? 0))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scoped, search, department])

  return (
    <>
      <Segmented
        ariaLabel="Request type"
        value={requestTab}
        onChange={(v) => setRequestTab(v as RequestTab)}
        options={[
          { value: 'Leave Requests', label: 'Leave Requests', count: requests.filter((r) => r.type !== 'LIEU').length },
          { value: 'LIEU Requests', label: 'LIEU Requests', count: requests.filter((r) => r.type === 'LIEU').length },
        ]}
      />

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
        <div style={{ flex: '1 1 180px' }}>
          <div className="field-label">Department</div>
          <Select className="input" value={department} onChange={(e) => setDepartment(e.target.value as Department | 'All')}>
            {departmentOptions.map((d) => (
              <option key={d} value={d}>{d === 'All' ? 'All Departments' : d}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {scoped.length} records
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Employee</th>
              <th className="th2">Department</th>
              <th className="th2">Type</th>
              <th className="th2">Dates</th>
              <th className="th2">Days</th>
              <th className="th2">Line Manager</th>
              <th className="th2">HR / Admin</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={7} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No records match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((r) => {
                const person = personByName(r.requestedBy)
                const lm = r.lineManagerStatus ?? r.status
                const hr = r.hrStatus ?? r.status
                return (
                  <tr key={r.id}>
                    <td className="td2" data-primary>{r.requestedBy}</td>
                    <td className="td2" data-meta data-label="Department">{person?.department ?? '—'}</td>
                    <td className="td2" data-meta data-label="Type">{r.type}</td>
                    <td className="td2" data-meta data-label="Dates">
                    {r.date}{r.days > 1 ? ` – ${leaveEndDate(r)}` : ''}
                    <div style={{ fontSize: 10, letterSpacing: 0.5, textTransform: 'uppercase', color: 'var(--color-text-tertiary)' }}>
                      {r.unit && r.unit !== 'Full Day' ? r.unit.replace('Half Day (', 'Half day – ').replace(')', '') : 'Full day'}
                    </div>
                  </td>
                    <td className="td2" data-meta data-label="Days">{r.days}d</td>
                    <td className="td2" data-status><span className={`badge ${trackBadge[lm]}`}>{lm}</span></td>
                    <td className="td2" data-status><span className={`badge ${trackBadge[hr]}`}>{hr}</span></td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>
    </>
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
