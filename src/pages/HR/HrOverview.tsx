import { Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { IdBadgeIcon, ClockIcon, LetterIcon } from '../../components/icons'
import { usePeople, personById } from '../../data/people'
import { useLeaveRequests } from '../../data/leave'
import { useLetterRequests } from '../../data/letters'
import { usePayrollPeriods } from '../../data/payroll'
import { useCalendarEvents } from '../../data/calendarEvents'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short' })
}

export default function HrOverview() {
  const people = usePeople()
  const leaveRequests = useLeaveRequests()
  const letterRequests = useLetterRequests()
  const payrollPeriods = usePayrollPeriods()
  const calendarEvents = useCalendarEvents()

  const pendingLeave = leaveRequests.filter((r) => r.status === 'Pending')
  const underReviewPayroll = payrollPeriods.filter((p) => p.status === 'Under review')

  const now = new Date()
  const weekAhead = new Date(now)
  weekAhead.setDate(weekAhead.getDate() + 7)
  const upcomingEvents = calendarEvents
    .filter((e) => {
      const d = new Date(e.date + 'T00:00:00')
      return d >= new Date(now.getFullYear(), now.getMonth(), now.getDate()) && d <= weekAhead
    })
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5)

  const attentionItems = [
    ...pendingLeave.slice(0, 3).map((r) => ({
      key: `leave-${r.id}`,
      icon: <ClockIcon size={14} color="var(--color-text-secondary)" />,
      title: `${r.requestedBy} submitted a leave request`,
      detail: `${r.type} · ${r.date}`,
      to: '/hr/leave-approvals',
    })),
    ...letterRequests.slice(0, 3).map((r) => ({
      key: `letter-${r.id}`,
      icon: <LetterIcon size={14} color="var(--color-text-secondary)" />,
      title: `${personById(r.requestedBy)?.name ?? r.requestedBy} requested a letter`,
      detail: `${r.type} · requested ${r.requestedAt}`,
      to: '/hr/letter-desk',
    })),
  ].slice(0, 5)

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="overview" />}
    >
      <div className="page-title">Human Resources</div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Active Employees" value={String(people.length)} hint={`${people.length} direct · 0 indirect`} />
        <Stat label="Leaves to Approve" value={String(pendingLeave.length)} hint="Awaiting a decision" />
        <Stat label="Payroll" value={String(underReviewPayroll.length)} hint="Periods under review" />
        <Stat label="Letters" value={String(letterRequests.length)} hint="Total requests" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 16 }}>
        <div className="card">
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 12 }}>Needs your attention</div>
          {attentionItems.length === 0 ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>Nothing needs your attention right now.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              {attentionItems.map((item, i) => (
                <div key={item.key} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--brand-deep)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{item.title}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{item.detail}</div>
                  </div>
                  <Link to={item.to} className="btn-outline" style={{ fontSize: 12, padding: '4px 10px', flexShrink: 0 }}>View</Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Events & this week</div>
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
