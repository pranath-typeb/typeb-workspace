import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { IdBadgeIcon } from '../../components/icons'
import { usePeople, personById, personByName } from '../../data/people'
import { useLeaveRequests, leaveCoversDate } from '../../data/leave'
import { useLetterRequests } from '../../data/letters'
import { usePayrollPeriods, earningsTotal, deductionsTotal } from '../../data/payroll'
import { useCalendarEvents } from '../../data/calendarEvents'
import { useReferrals } from '../../data/referrals'
import { usePolicies } from '../../data/policies'
import { useCheckIns } from '../../data/checkIns'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
}
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

export default function HrOverview() {
  const people = usePeople()
  const leaveRequests = useLeaveRequests()
  const letterRequests = useLetterRequests()
  const payrollPeriods = usePayrollPeriods()
  const calendarEvents = useCalendarEvents()
  const referrals = useReferrals()
  const policies = usePolicies()
  const checkIns = useCheckIns()
  const [checkTab, setCheckTab] = useState<'Due' | 'Overdue'>('Due')

  const today = new Date()
  const todayIso = ymd(today)

  const pendingLeave = leaveRequests.filter((r) => r.status === 'Pending')
  const leaveByKind = {
    pto: pendingLeave.filter((r) => r.type === 'PTO').length,
    sick: pendingLeave.filter((r) => r.type === 'Sick Leave').length,
    other: pendingLeave.filter((r) => r.type !== 'PTO' && r.type !== 'Sick Leave').length,
  }
  const underReviewPayroll = payrollPeriods.filter((p) => p.status === 'Under review')
  const nextPayDate = payrollPeriods.map((p) => p.payDate).filter((d): d is string => !!d && d >= todayIso).sort()[0]
  const pendingLetters = letterRequests.filter((r) => r.status === 'Pending')
  const direct = people.filter((p) => p.employmentType !== 'contract').length

  const weekAhead = new Date(today)
  weekAhead.setDate(weekAhead.getDate() + 7)
  const upcomingEvents = calendarEvents
    .filter((e) => e.date >= todayIso && e.date <= ymd(weekAhead))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4)

  const attention = [
    ...pendingLeave.slice(0, 2).map((r) => ({ key: `l-${r.id}`, chip: 'Leave', title: `${r.requestedBy} submitted a leave request`, detail: `${r.type} · ${r.date}`, to: '/hr/leave-approvals' })),
    ...pendingLetters.slice(0, 2).map((r) => ({ key: `lt-${r.id}`, chip: 'Letter', title: `${personById(r.requestedBy)?.name ?? r.requestedBy} requested a letter`, detail: `${r.type} · requested ${fmtDate(r.requestedAt)}`, to: `/hr/letter-desk/${r.id}` })),
    ...referrals.filter((r) => r.status === 'Submitted').slice(0, 1).map((r) => ({ key: `r-${r.id}`, chip: 'Referrals', title: `${personById(r.referredBy)?.name ?? 'Someone'} referred a candidate`, detail: `${r.candidateName} · ${r.role}`, to: '/hr/referrals' })),
  ].slice(0, 5)

  const published = policies.filter((p) => p.status === 'Published')
  const ackTotal = published.length * people.length
  const ackDone = published.reduce((sum, p) => sum + p.acknowledgedBy.length, 0)
  const ackPending = Math.max(ackTotal - ackDone, 0)

  const due = checkIns.filter((c) => c.status === 'Scheduled' && c.scheduledDate >= todayIso).sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
  const overdue = checkIns.filter((c) => c.status === 'Overdue' || (c.status === 'Scheduled' && c.scheduledDate < todayIso))
  const checkList = checkTab === 'Due' ? due : overdue

  // Latest period month with data → what the company pays this month, split by line.
  const latestLabel = useMemo(() => payrollPeriods.filter((p) => p.payDate).sort((a, b) => (b.payDate ?? '').localeCompare(a.payDate ?? ''))[0]?.label, [payrollPeriods])
  const monthPeriods = payrollPeriods.filter((p) => p.label === latestLabel)
  const breakdown = [
    { label: 'Base salary', value: monthPeriods.reduce((s, p) => s + (p.earnings?.base ?? earningsTotal(p)), 0), color: 'var(--color-text-primary)' },
    { label: 'Incentives', value: monthPeriods.reduce((s, p) => s + (p.earnings?.incentives ?? 0), 0), color: 'var(--brand-mid)' },
    { label: 'Bonus', value: monthPeriods.reduce((s, p) => s + (p.earnings?.bonus ?? 0), 0), color: 'var(--brand-bar)' },
    { label: 'Deductions', value: monthPeriods.reduce((s, p) => s + deductionsTotal(p), 0), color: 'var(--color-text-tertiary)' },
  ]
  const breakdownTotal = breakdown.reduce((s, b) => s + b.value, 0)

  const off = leaveRequests.filter((r) => r.status === 'Approved' && leaveCoversDate(r, todayIso))

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="overview" />}
    >
      <div className="page-title">Human Resources</div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Active Employees" value={String(people.length)} hint={`${direct} direct · ${people.length - direct} indirect`} />
        <Stat label="Leaves to Approve" value={String(pendingLeave.length)} hint={`${leaveByKind.pto} PTO · ${leaveByKind.sick} Sick · ${leaveByKind.other} Other`} />
        <Stat label="Payroll Approvals" value={String(underReviewPayroll.length)} hint={nextPayDate ? `Next payroll on ${fmtDate(nextPayDate)}` : 'No payroll scheduled'} />
        <Stat label="Letter Requests" value={String(letterRequests.length)} hint={`${pendingLetters.length} pending · ${letterRequests.length - pendingLetters.length} done`} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>Needs your attention</div>
          {attention.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>Nothing needs your attention right now.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {attention.map((item, i) => (
                <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand-deep)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{item.detail}</div>
                  </div>
                  <span className="badge b-neutral" style={{ flexShrink: 0 }}>{item.chip}</span>
                  <Link to={item.to} style={{ fontSize: 12, textDecoration: 'underline', flexShrink: 0 }}>View</Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Events &amp; this week</div>
            <Link to="/calendar" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Calendar ›</Link>
          </div>
          {upcomingEvents.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>No events in the next 7 days.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {upcomingEvents.map((e, i) => (
                <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)' }}>
                  <div className="mono" style={{ fontSize: 11, color: 'var(--color-text-secondary)', width: 44, flexShrink: 0 }}>{fmtDate(e.date)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{e.title}</div>
                    {e.detail && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{e.detail}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Check-ins</div>
            <Link to="/hr/check-ins" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>View all ›</Link>
          </div>
          <div style={{ display: 'inline-flex', gap: 4, padding: 3, borderRadius: 10, background: 'var(--color-background-subtle)', marginBottom: 8 }}>
            {(['Due', 'Overdue'] as const).map((t) => (
              <button key={t} onClick={() => setCheckTab(t)} style={{ padding: '4px 12px', borderRadius: 8, fontSize: 12, fontWeight: 600, background: checkTab === t ? 'var(--color-text-primary)' : 'transparent', color: checkTab === t ? 'var(--color-text-inverse)' : 'var(--color-text-secondary)' }}>
                {t} {t === 'Due' ? due.length : overdue.length}
              </button>
            ))}
          </div>
          {checkList.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)', padding: '8px 0' }}>Nothing {checkTab.toLowerCase()}.</div>
          ) : (
            checkList.slice(0, 3).map((c, i) => (
              <div key={c.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 10, padding: '8px 0', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)', fontSize: 13 }}>
                <span style={{ fontWeight: 600 }}>{personById(c.personId)?.name ?? c.personId}</span>
                <span style={{ color: 'var(--color-text-secondary)' }}>{c.scheduledDate === todayIso ? 'Today' : fmtDate(c.scheduledDate)}</span>
              </div>
            ))
          )}
        </div>

        <div className="card">
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 10 }}>Policy acknowledgement</div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <Donut done={ackDone} total={ackTotal} />
            <div style={{ fontSize: 13, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'var(--brand-mid)', marginRight: 6 }} />Acknowledged <b className="mono">{ackDone}</b></div>
              <div><span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: 'var(--color-border-default)', marginRight: 6 }} />Pending <b className="mono">{ackPending}</b></div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{published.length} published policies × {people.length} people</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Payroll breakdown</div>
            <Link to="/payroll" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Payroll ›</Link>
          </div>
          <div style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.8px', marginTop: 8 }}>{money(breakdown[0].value + breakdown[1].value + breakdown[2].value)}</div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>Total pay · {latestLabel ?? '—'}</div>
          <div style={{ display: 'flex', height: 22, borderRadius: 6, overflow: 'hidden', background: 'var(--color-background-muted)' }}>
            {breakdown.map((b) => breakdownTotal > 0 && b.value > 0 && <div key={b.label} title={`${b.label} ${money(b.value)}`} style={{ width: `${(b.value / breakdownTotal) * 100}%`, background: b.color }} />)}
          </div>
          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginTop: 10, fontSize: 12 }}>
            {breakdown.map((b) => (
              <span key={b.label} style={{ color: 'var(--color-text-secondary)' }}>
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: b.color, marginRight: 5 }} />
                {b.label} <b className="mono" style={{ color: 'var(--color-text-primary)' }}>{money(b.value)}</b>
              </span>
            ))}
          </div>
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Who's off</div>
            <Link to="/hr/leave-approvals" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>View all ›</Link>
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', margin: '4px 0 8px' }}>{off.length} {off.length === 1 ? 'employee is' : 'employees are'} away today</div>
          {off.slice(0, 4).map((r, i) => (
            <div key={r.id} style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '2px 10px', padding: '8px 0', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)', fontSize: 13 }}>
              <span style={{ minWidth: 0 }}><b>{personByName(r.requestedBy)?.name ?? r.requestedBy}</b> <span style={{ color: 'var(--color-text-secondary)' }}>· {r.type}</span></span>
              <span style={{ color: 'var(--color-text-secondary)' }}>{r.date}</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  )
}

function Donut({ done, total }: { done: number; total: number }) {
  const r = 38
  const c = 2 * Math.PI * r
  const pct = total > 0 ? done / total : 0
  return (
    <svg width="96" height="96" viewBox="0 0 96 96" role="img" aria-label={`${Math.round(pct * 100)}% acknowledged`}>
      <circle cx="48" cy="48" r={r} fill="none" stroke="var(--color-border-default)" strokeWidth="10" />
      <circle cx="48" cy="48" r={r} fill="none" stroke="var(--brand-mid)" strokeWidth="10" strokeDasharray={`${c * pct} ${c}`} transform="rotate(-90 48 48)" strokeLinecap="round" />
      <text x="48" y="53" textAnchor="middle" fontSize="16" fontWeight="600" fill="currentColor">{Math.round(pct * 100)}%</text>
    </svg>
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
