import { Link } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { useLeaveRequests, PTO_TOTAL_ACCRUED, PTO_TOTAL_USED } from '../data/leave'
import { CURRENT_USER_ID } from '../data/people'
import { useCalendarEvents } from '../data/calendarEvents'
import { committedHoursFor, useAssignments } from '../data/staffing'
import {
  addDays,
  categoryColor,
  formatMinutes,
  minutesForPersonDate,
  minutesForPersonWeek,
  projectLabel,
  todayLocal,
  useTimeEntries,
  weekStartFor,
  WEEKLY_TARGET_MINUTES,
  type TimeEntry,
} from '../data/timeEntries'
import { startTimer, toggleTimerRunning, useTimerState } from '../data/timer'
import { triggerScreenRipple } from '../data/screenRipple'
import { CakeIcon, ChevronRightIcon, FlagIcon, PlayIcon, StopIcon, TimerActivityIcon } from '../components/icons'
import WellbeingRow from '../components/WellbeingRow'
import DialClock from '../components/DialClock'
import WhoIsOff from '../components/WhoIsOff'
import { QuickLinksCard, TodayCard } from '../components/DashWidgets'

const DAILY_TARGET_MINUTES = 480

interface RecentTask {
  description: string
  category: string
  projectId: string | null
}

interface RecentWorkGroup {
  projectId: string | null
  project: string
  tasksInProgress: number
  tasks: RecentTask[]
}

// The most recently logged tasks, grouped by project — so you can pick up where you left
// off. Sorted by most recent first; within a project, distinct task descriptions only (the
// latest occurrence wins for its category), capped so the card doesn't run on forever.
function recentWorkGroups(entries: TimeEntry[]): RecentWorkGroup[] {
  const mine = entries
    .filter((e) => e.personId === CURRENT_USER_ID)
    .slice()
    .sort((a, b) => (a.date === b.date ? (b.startMinutes ?? 0) - (a.startMinutes ?? 0) : b.date.localeCompare(a.date)))

  const groups = new Map<string, RecentWorkGroup>()
  for (const e of mine) {
    const key = e.projectId ?? '__none__'
    if (!groups.has(key)) {
      if (groups.size >= 2) continue
      groups.set(key, { projectId: e.projectId, project: projectLabel(e.projectId), tasksInProgress: 0, tasks: [] })
    }
    const group = groups.get(key)
    if (!group) continue
    if (group.tasks.length >= 4 || group.tasks.some((t) => t.description === e.description)) continue
    group.tasks.push({ description: e.description, category: e.category, projectId: e.projectId })
  }
  for (const group of groups.values()) group.tasksInProgress = group.tasks.length
  return [...groups.values()]
}

function greeting(hour: number) {
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-text-secondary)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
      {children}
    </div>
  )
}

function SmallLink({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <Link to={to} style={{ display: 'flex', alignItems: 'center', gap: 2, fontSize: 12, fontWeight: 600 }}>
      {children} <ChevronRightIcon size={12} color="var(--color-text-primary)" />
    </Link>
  )
}

export default function Home() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const timer = useTimerState()
  const requests = useLeaveRequests()
  const pendingDays = requests.filter((r) => r.status === 'Pending').reduce((sum, r) => sum + r.days, 0)
  // Only pending PTO is held against the balance — pending LIEU, unpaid and parental requests don't draw on it.
  const pendingPtoDays = requests.filter((r) => r.status === 'Pending' && r.type === 'PTO').reduce((sum, r) => sum + r.days, 0)
  const availablePto = Math.max(PTO_TOTAL_ACCRUED - PTO_TOTAL_USED - pendingPtoDays, 0)

  const timeEntries = useTimeEntries()
  const recentWorks = useMemo(() => recentWorkGroups(timeEntries), [timeEntries])

  const today = todayLocal()

  // What "on track" means for this person — their own allocated hours across assigned
  // projects, not a flat 40h/week. 40h is a cap, not a target: being under your allocation
  // is the expected, good outcome, not something to flag. Falls back to the weekly cap only
  // for someone with no project allocation on file at all.
  const assignments = useAssignments()
  const allocatedWeeklyMinutes = committedHoursFor(assignments, CURRENT_USER_ID, 1) * 60
  const weeklyTargetMinutes = allocatedWeeklyMinutes > 0 ? allocatedWeeklyMinutes : WEEKLY_TARGET_MINUTES
  const weekMinutesSoFar = minutesForPersonWeek(timeEntries, CURRENT_USER_ID, weekStartFor(today))
  const weeklyTrackingDiff = weekMinutesSoFar - weeklyTargetMinutes
  const weeklyTrackingLabel =
    weeklyTrackingDiff <= 0
      ? `${formatMinutes(-weeklyTrackingDiff)} under your ${formatMinutes(weeklyTargetMinutes)} allocation`
      : `${formatMinutes(weeklyTrackingDiff)} over your ${formatMinutes(weeklyTargetMinutes)} allocation`

  const weekDays = useMemo(() => {
    const start = weekStartFor(today)
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDays(start, i)
      const mins = minutesForPersonDate(timeEntries, CURRENT_USER_ID, date)
      const dow = new Date(date + 'T00:00:00').getDay()
      return {
        label: new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'short' }).toUpperCase(),
        date: date.slice(-2),
        minutes: mins,
        today: date === today,
        isWeekend: dow === 0 || dow === 6,
      }
    })
  }, [timeEntries, today])

  // This week's company events (birthdays, holidays, main events) from the live calendar; leave is shown in "Who's off".
  const calendarEvents = useCalendarEvents()
  const eventsThisWeek = useMemo(() => {
    const start = weekStartFor(today)
    const end = addDays(start, 6)
    return calendarEvents
      .filter((e) => e.category !== 'Employee Leave' && e.date >= start && e.date <= end)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 4)
      .map((e) => {
        const d = new Date(e.date + 'T00:00:00')
        return {
          id: e.id,
          month: d.toLocaleDateString('en-US', { month: 'short' }),
          day: String(d.getDate()),
          title: e.title,
          subtitle: [d.toLocaleDateString('en-US', { weekday: 'long' }), e.detail].filter(Boolean).join(' · '),
          kind: e.category === 'Birthday' ? 'birthday' : 'holiday',
        }
      })
  }, [calendarEvents, today])

  const dateStr = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  const weekdayStr = now.toLocaleDateString('en-US', { weekday: 'long' })
  const dayMonthStr = now.toLocaleDateString('en-US', { day: 'numeric', month: 'long' })

  return (
    <section className="stage">
      <div className="canvas">
        <div style={{ padding: '24px 24px 140px' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-end',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              paddingBottom: 16,
              borderBottom: '1px solid var(--color-border-default)',
              marginBottom: 20,
            }}
          >
            <div>
              <div className="serif" style={{ fontSize: 24, letterSpacing: '-1.2px', color: 'var(--color-text-primary)' }}>
                {greeting(now.getHours())}, Pranath.
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 4 }}>
                {dateStr} · Times shown in Asia/Colombo
              </div>
            </div>
            <DialClock now={now} weekday={weekdayStr} dayMonth={dayMonthStr} />
          </div>

          <div className="dash">
            {/* Main column: the work */}
            <div className="dash-col">
              <div style={{ order: 2, background: 'var(--color-background-subtle)', border: '1px solid var(--color-border-default)', borderRadius: 14 }}>
                <div style={{ padding: '20px 20px 12px' }}>
                  <SectionLabel>Recent Works</SectionLabel>
                </div>
                {recentWorks.length === 0 && (
                  <div style={{ padding: '4px 20px 20px', fontSize: 13, color: 'var(--color-text-secondary)' }}>
                    No time logged yet — entries you track will show up here.
                  </div>
                )}
                {recentWorks.map((work, i) => (
                  <div
                    key={work.projectId ?? '__none__'}
                    style={{
                      padding: '16px 20px 17px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 12,
                      borderBottom: i < recentWorks.length - 1 ? '1px solid var(--color-border-default)' : 'none',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{work.project}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--color-text-secondary)', marginLeft: 8 }}>
                          {work.tasksInProgress} recent {work.tasksInProgress === 1 ? 'task' : 'tasks'}
                        </span>
                      </div>
                      <button
                        onClick={() => {
                          startTimer({ description: '', projectId: work.projectId, category: 'Development' })
                          triggerScreenRipple()
                        }}
                        aria-label={`Start a new task timer for ${work.project}`}
                        title={`Start a new task timer for ${work.project}`}
                        style={{ background: '#2f2f33', color: '#fff', fontSize: 13, fontWeight: 600, padding: '5px 12px', borderRadius: 12, display: 'flex', alignItems: 'center', gap: 4 }}
                      >
                        <PlayIcon size={12} color="#fff" /> New Task
                      </button>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {work.tasks.map((t) => {
                        const isRunningThis =
                          timer.running && timer.description === t.description && (timer.projectId || null) === (t.projectId ?? null)
                        return (
                          <div
                            key={t.description}
                            className="task-row"
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 12,
                              padding: '6px 8px',
                              borderRadius: 4,
                              background: isRunningThis ? 'rgba(0, 115, 111, 0.08)' : undefined,
                            }}
                          >
                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: categoryColor(t.category), flexShrink: 0 }} />
                            <span style={{ flex: 1, fontSize: 13, fontWeight: 500, color: 'var(--color-text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{t.description}</span>
                            {isRunningThis && <TimerActivityIcon size={13} color="#00736f" />}
                            <span className="tag">{t.category}</span>
                            <button
                              onClick={() => {
                                if (isRunningThis) toggleTimerRunning()
                                else startTimer({ description: t.description, projectId: t.projectId, category: t.category })
                                triggerScreenRipple()
                              }}
                              aria-label={isRunningThis ? `Pause "${t.description}"` : `Resume "${t.description}" as timer`}
                              title={isRunningThis ? 'Pause timer' : 'Resume as timer'}
                              style={{
                                width: 22,
                                height: 22,
                                borderRadius: '50%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                background: isRunningThis ? '#00736f' : 'var(--color-background-muted)',
                              }}
                            >
                              {isRunningThis ? <StopIcon size={10} color="#fff" /> : <PlayIcon size={11} color="var(--color-text-primary)" />}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>


              <div className="dash-wellbeing" style={{ order: 3 }}>
                <SectionLabel>Wellbeing</SectionLabel>
                <WellbeingRow />
              </div>
            </div>

            {/* Side column: your time & people */}
            <div className="dash-col">
              <div className="card" style={{ order: 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <SectionLabel>This week</SectionLabel>
                  <SmallLink to="/time">Open Tracker</SmallLink>
                </div>

                <div style={{ display: 'flex', gap: 6 }}>
                  {weekDays.map((d) => {
                    const fillPct = Math.min(d.minutes / DAILY_TARGET_MINUTES, 1) * 100
                    const hasData = d.minutes > 0
                    const deEmphasize = d.isWeekend && !hasData && !d.today
                    return (
                      <button
                        key={d.label}
                        style={{
                          position: 'relative',
                          overflow: 'hidden',
                          flex: 1,
                          height: 64,
                          background: 'var(--color-background-page)',
                          border: d.today ? '1.5px dashed var(--brand-mid)' : '1px solid var(--color-border-default)',
                          boxShadow: d.today ? '0 2px 4px rgba(20,22,27,0.05), 0 4px 12px rgba(20,22,27,0.08)' : 'none',
                          borderRadius: 9999,
                          padding: 3,
                          display: 'flex',
                          flexDirection: 'column',
                          opacity: deEmphasize ? 0.55 : 1,
                          transition: 'opacity 0.2s ease',
                        }}
                      >
                        {hasData && (
                          <div
                            className={d.today ? 'liquid-fill-wavy-top' : undefined}
                            style={{
                              position: 'absolute',
                              left: 0,
                              right: 0,
                              bottom: 0,
                              height: `${fillPct}%`,
                              background: 'var(--brand-deep)',
                              transition: 'height 0.4s ease',
                            }}
                          />
                        )}
                        <div
                          style={{
                            position: 'relative',
                            zIndex: 1,
                            flex: 1,
                            minHeight: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 1,
                            borderRadius: 9999,
                            background: 'rgba(255,255,255,0.7)',
                            border: '1px solid rgba(0,0,0,0.06)',
                            backdropFilter: 'blur(6px)',
                            WebkitBackdropFilter: 'blur(6px)',
                          }}
                        >
                          <span style={{ fontSize: 9, fontWeight: 600, letterSpacing: '0.08em', color: hasData ? '#0f0f10' : 'rgba(0,0,0,0.72)' }}>{d.label}</span>
                          <span className="mono" style={{ fontSize: 15, fontWeight: 500, color: '#0f0f10' }}>{d.date}</span>
                        </div>
                      </button>
                    )
                  })}
                </div>

                <div>
                  <div>
                    <span style={{ fontSize: 24, fontWeight: 500, color: 'var(--color-text-primary)' }}>{formatMinutes(weekMinutesSoFar)}</span>
                    <span style={{ fontSize: 24, fontWeight: 500, color: 'var(--color-text-secondary)' }}> / {Math.round(weeklyTargetMinutes / 60)} h</span>
                  </div>
                  <div style={{ fontSize: 12, fontWeight: 600, color: weeklyTrackingDiff > 0 ? 'var(--warn-fg)' : 'var(--color-text-secondary)' }}>{weeklyTrackingLabel}</div>
                </div>
              </div>

              <div className="dash-card" style={{ order: 4, border: '1px solid var(--color-border-subtle)', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 16, justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <SectionLabel>Time off</SectionLabel>
                  <SmallLink to="/hr/leave">My Leave</SmallLink>
                </div>
                {(() => {
                  const r = 44
                  const circumference = 2 * Math.PI * r
                  const usedLen = Math.min(PTO_TOTAL_USED / PTO_TOTAL_ACCRUED, 1) * circumference
                  const pendingLen = Math.min(pendingDays / PTO_TOTAL_ACCRUED, 1 - PTO_TOTAL_USED / PTO_TOTAL_ACCRUED) * circumference
                  return (
                    <svg width="112" height="112" viewBox="0 0 112 112" style={{ alignSelf: 'center' }}>
                      <circle cx="56" cy="56" r={r} fill="none" stroke="var(--color-border-default)" strokeWidth="12" />
                      <circle
                        cx="56"
                        cy="56"
                        r={r}
                        fill="none"
                        stroke="var(--brand-text)"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={`${usedLen} ${circumference}`}
                        transform="rotate(-90 56 56)"
                      />
                      <circle
                        cx="56"
                        cy="56"
                        r={r}
                        fill="none"
                        stroke="#ff6d33"
                        strokeWidth="12"
                        strokeLinecap="round"
                        strokeDasharray={`${pendingLen} ${circumference}`}
                        strokeDashoffset={-usedLen}
                        transform="rotate(-90 56 56)"
                      />
                      <circle cx="56" cy="56" r="30" fill="var(--brand-deep)" />
                    </svg>
                  )
                })()}
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-1px' }}>{availablePto.toFixed(1)}d</div>
                    <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
                      {PTO_TOTAL_ACCRUED}d accrued · {PTO_TOTAL_USED}d used
                      {pendingDays > 0 ? ` · ${pendingDays}d pending` : ''}
                    </div>
                  </div>
                  <Link to="/hr/leave" className="btn-dark">Request Leave</Link>
                </div>
                <div style={{ borderTop: '1px solid var(--color-border-subtle)', paddingTop: 14 }}>
                  <WhoIsOff />
                </div>
              </div>

                <div className="dash-card" style={{ order: 5, border: '1px solid var(--color-border-subtle)', borderRadius: 12, padding: 21, display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <SectionLabel>Events this week</SectionLabel>
                    <SmallLink to="/calendar">View calendar</SmallLink>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {eventsThisWeek.length === 0 && (
                      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Nothing on the calendar this week.</div>
                    )}
                    {eventsThisWeek.map((e) => (
                      <div key={e.id} style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <div style={{ width: 40, background: 'var(--color-background-muted)', border: '1px solid var(--color-border-subtle)', borderRadius: 12, padding: '5px 1px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2, flexShrink: 0 }}>
                          <span style={{ fontSize: 10, fontWeight: 600, color: 'var(--color-text-secondary)' }}>{e.month}</span>
                          <span style={{ background: '#2f2f33', color: '#fff', fontSize: 13, fontWeight: 500, borderRadius: 10, padding: '1px 7px' }}>{e.day}</span>
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500 }}>
                            {e.kind === 'birthday' ? <CakeIcon size={14} color="var(--color-text-primary)" /> : <FlagIcon size={14} color="var(--color-text-primary)" />}
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.title}</span>
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{e.subtitle}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <TodayCard order={6} />
                <QuickLinksCard order={7} />

            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
