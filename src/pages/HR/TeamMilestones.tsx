import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { usePeople, personById } from '../../data/people'
import { useCheckIns } from '../../data/checkIns'
import { useTeamMilestones, markMilestoneCelebrated, type Milestone, type MilestoneType, type MilestoneStatus } from '../../data/teamMilestones'

const statusBadge: Record<MilestoneStatus, string> = {
  Upcoming: 'b-ember',
  Celebrated: 'b-pine',
}

const typeOptions: Array<MilestoneType | 'All'> = ['All', 'Work Anniversary', 'Certification', 'Promotion', 'Award']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function TeamMilestones() {
  usePeople()
  const milestones = useTeamMilestones()
  const [search, setSearch] = useState('')
  const [type, setType] = useState<MilestoneType | 'All'>('All')
  const [viewing, setViewing] = useState<Milestone | null>(null)
  const [tab, setTab] = useState<'Reviews' | 'Recognition'>('Reviews')
  const checkIns = useCheckIns()

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return milestones
      .filter((m) => (type === 'All' || m.type === type) && (!q || personById(m.personId)?.name.toLowerCase().includes(q)))
      .sort((a, b) => a.date.localeCompare(b.date))
  }, [milestones, search, type])

  const now = new Date()
  const thisMonth = milestones.filter((m) => new Date(m.date + 'T00:00:00').getMonth() === now.getMonth()).length
  const upcoming = milestones.filter((m) => m.status === 'Upcoming').length
  const celebrated = milestones.filter((m) => m.status === 'Celebrated').length

  function markCelebrated(id: string) {
    markMilestoneCelebrated(id)
    setViewing((v) => (v && v.id === id ? { ...v, status: 'Celebrated' } : v))
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="team-milestones" badges={{ 'team-milestones': upcoming }} />}
    >
      <div className="page-title">Team Milestones</div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
        {(['Reviews', 'Recognition'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 16px', fontSize: 13, fontWeight: 600, borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent', color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>{t}</button>
        ))}
      </div>

      {tab === 'Reviews' && <ReviewsPanel checkIns={checkIns} />}
      <div style={{ display: tab === 'Recognition' ? 'contents' : 'none' }}>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Milestones" value={String(milestones.length)} hint="All time" />
        <Stat label="This Month" value={String(thisMonth)} hint="Falling in the current month" />
        <Stat label="Upcoming" value={String(upcoming)} hint="Not yet celebrated" />
        <Stat label="Celebrated" value={String(celebrated)} hint="Recognized so far" />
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
        <div style={{ flex: '1 1 180px' }}>
          <div className="field-label">Type</div>
          <Select className="input" value={type} onChange={(e) => setType(e.target.value as MilestoneType | 'All')}>
            {typeOptions.map((t) => (
              <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {milestones.length} milestones
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Employee</th>
              <th className="th2">Milestone</th>
              <th className="th2">Type</th>
              <th className="th2">Date</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No milestones match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((m) => {
                const person = personById(m.personId)
                return (
                  <tr key={m.id}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => setViewing(m)} aria-label="View" title="View">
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
                    <td className="td2" data-meta data-label="Milestone">{m.title}</td>
                    <td className="td2" data-meta data-label="Type">{m.type}</td>
                    <td className="td2" data-meta data-label="Date">{fmtDate(m.date)}</td>
                    <td className="td2" data-status><span className={`badge ${statusBadge[m.status]}`}>{m.status}</span></td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{viewing.title}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Employee" value={personById(viewing.personId)?.name ?? '—'} />
              <ViewField label="Type" value={viewing.type} />
              <ViewField label="Date" value={fmtDate(viewing.date)} />
              <div>
                <div className="field-label">Status</div>
                <span className={`badge ${statusBadge[viewing.status]}`}>{viewing.status}</span>
              </div>
              {viewing.status === 'Upcoming' && (
                <button className="btn-dark" onClick={() => markCelebrated(viewing.id)}>Mark as celebrated</button>
              )}
            </div>
          </div>
        </div>
      )}
      </div>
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

function ReviewsPanel({ checkIns }: { checkIns: ReturnType<typeof useCheckIns> }) {
  const todayIso = new Date().toISOString().slice(0, 10)
  const weekEnd = new Date()
  weekEnd.setDate(weekEnd.getDate() + 7)
  const weekIso = weekEnd.toISOString().slice(0, 10)
  const monthPrefix = todayIso.slice(0, 7)
  const open = checkIns.filter((c) => c.status !== 'Completed')
  const overdue = open.filter((c) => c.status === 'Overdue' || c.scheduledDate < todayIso).sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
  const dueThisWeek = open.filter((c) => c.scheduledDate >= todayIso && c.scheduledDate <= weekIso)
  const thisMonth = checkIns.filter((c) => c.scheduledDate.startsWith(monthPrefix))
  const first = overdue[0]
  const daysAgo = first ? Math.round((new Date(todayIso).getTime() - new Date(first.scheduledDate).getTime()) / 86400000) : 0
  return (
    <>
      {first && (
        <div className="card" style={{ borderColor: 'var(--danger-fg)', color: 'var(--danger-fg)', fontSize: 13 }}>
          {overdue.length} milestone review{overdue.length === 1 ? ' is' : 's are'} overdue. {personById(first.personId)?.name}'s review was due {daysAgo} day{daysAgo === 1 ? '' : 's'} ago · {fmtDate(first.scheduledDate)}.
        </div>
      )}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Milestones This Month" value={String(thisMonth.length)} hint="Reviews scheduled this month" />
        <Stat label="Due This Week" value={String(dueThisWeek.length)} hint="In the next 7 days" />
        <Stat label="Overdue" value={String(overdue.length)} hint="Past their due date" />
      </div>
      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Employee</th>
              <th className="th2">Manager</th>
              <th className="th2">Due</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {open.length === 0 ? (
              <tr><td className="td2" colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>All reviews are up to date.</td></tr>
            ) : (
              [...open].sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate)).map((c) => (
                <tr key={c.id}>
                  <td className="td2" data-primary>{personById(c.personId)?.name ?? c.personId}</td>
                  <td className="td2" data-meta data-label="Manager">{personById(c.managerId)?.name ?? '—'}</td>
                  <td className="td2" data-meta data-label="Due">{fmtDate(c.scheduledDate)}</td>
                  <td className="td2" data-status><span className={`badge ${c.scheduledDate < todayIso ? 'b-danger' : 'b-neutral'}`}>{c.scheduledDate < todayIso ? 'Overdue' : 'Scheduled'}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
