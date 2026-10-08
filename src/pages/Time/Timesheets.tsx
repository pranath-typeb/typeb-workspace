import { useMemo, useState } from 'react'
import Segmented from '../../components/Segmented'
import DatePicker from '../../components/DatePicker'
import { useNavigate } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import TimeSidebar from '../../components/TimeSidebar'
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon } from '../../components/icons'
import EmptyState from '../../components/EmptyState'
import { CURRENT_USER_ID } from '../../data/people'
import { committedHoursFor, useAssignments } from '../../data/staffing'
import {
  addDays,
  entriesInRange,
  formatMinutes,
  formatWeekRange,
  minutesForPersonDate,
  minutesForPersonWeek,
  payCycleRangeFor,
  submissionFor,
  submitWeek,
  todayLocal,
  toLocalDateStr,
  useSubmissions,
  useTimeEntries,
  weekStartFor,
  weeksOverlapping,
  WEEKLY_TARGET_MINUTES,
} from '../../data/timeEntries'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function fmtDate(dateStr: string): string {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

// Plain-language status: the stored value is kept, only the wording changes ("Pending" → "In review").
const STATUS: Record<string, { label: string; tone: string; color: string }> = {
  'Not Submitted': { label: 'Not submitted', tone: 'neutral', color: 'var(--brand-bar)' },
  Pending: { label: 'In review', tone: 'amber', color: '#f5a524' },
  Approved: { label: 'Approved', tone: 'green', color: '#1f8a5b' },
  Rejected: { label: 'Rejected', tone: 'red', color: '#e11d48' },
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

function StatusChip({ status }: { status: string }) {
  const st = STATUS[status] ?? STATUS['Not Submitted']
  return (
    <span className={`pr-chip tone-${st.tone} sm`}>
      <span className="pr-chip-dot" />
      {st.label}
    </span>
  )
}

function relativeWeek(weekStart: string, currentWeek: string): string | null {
  if (weekStart === currentWeek) return 'This week'
  if (weekStart === addDays(currentWeek, -7)) return 'Last week'
  if (weekStart === addDays(currentWeek, 7)) return 'Next week'
  return null
}

function WeekCard({
  weekStart,
  minutes,
  status,
  dayMinutes,
  target,
  currentWeek,
  today,
  canSubmit,
  onSubmit,
  onClick,
}: {
  weekStart: string
  minutes: number
  status: string
  dayMinutes: number[]
  target: number
  currentWeek: string
  today: string
  canSubmit: boolean
  onSubmit: () => void
  onClick: () => void
}) {
  const max = Math.max(1, ...dayMinutes)
  const st = STATUS[status] ?? STATUS['Not Submitted']
  const rel = relativeWeek(weekStart, currentWeek)
  const pct = Math.min(100, Math.round((minutes / target) * 100))
  return (
    <div className={`ts-week${weekStart === currentWeek ? ' now' : ''}`} style={{ ['--ts-accent' as string]: st.color }} onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onClick()}>
      <div className="ts-week-top">
        <div>
          <div className="ts-week-range">{formatWeekRange(weekStart)}</div>
          {rel && <div className="ts-week-rel">{rel}</div>}
        </div>
        <StatusChip status={status} />
      </div>
      <div className="ts-week-hours">
        <span className="mono ts-week-big">{formatMinutes(minutes)}</span>
        <span className="mono ts-week-of">/ {formatMinutes(target)}</span>
      </div>
      <div className="ts-bars" aria-hidden>
        {dayMinutes.map((m, i) => {
          const date = addDays(weekStart, i)
          return (
            <div key={i} className={`ts-bar-col${date === today ? ' today' : ''}${i > 4 ? ' wk' : ''}`}>
              <div className="ts-bar-track">
                <div className="ts-bar" style={{ height: m > 0 ? Math.max(4, (m / max) * 100) + '%' : 3, opacity: m > 0 ? 1 : 0.35 }} />
              </div>
              <span className="ts-bar-day">{DAY_LETTERS[i]}</span>
            </div>
          )
        })}
      </div>
      <div className="ts-week-foot">
        <div className="pp-meter" style={{ flex: 1 }}><div className="pp-meter-fill" style={{ width: `${pct}%`, background: st.color }} /></div>
        {canSubmit ? (
          <button className="btn-dark ts-submit" onClick={(e) => { e.stopPropagation(); onSubmit() }}>Submit</button>
        ) : (
          <span className="ts-pct mono">{pct}%</span>
        )}
      </div>
    </div>
  )
}

export default function Timesheets() {
  const entries = useTimeEntries()
  const submissions = useSubmissions()
  const navigate = useNavigate()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [customRangeOpen, setCustomRangeOpen] = useState(false)

  // Your real weekly target is your own allocation across assigned projects, not the flat
  // 40h cap — see data/timesheetFlags.ts for the same reasoning applied to review flags.
  const assignments = useAssignments()
  const allocatedMinutes = committedHoursFor(assignments, CURRENT_USER_ID, 1) * 60
  const weeklyTarget = allocatedMinutes > 0 ? allocatedMinutes : WEEKLY_TARGET_MINUTES

  const today = todayLocal()
  const [monthCursor, setMonthCursor] = useState(() => {
    const d = new Date(today + 'T00:00:00')
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  const monthLabel = new Date(monthCursor.year, monthCursor.month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
  const isCurrentMonth = (() => {
    const d = new Date(today + 'T00:00:00')
    return d.getFullYear() === monthCursor.year && d.getMonth() === monthCursor.month
  })()

  function goPrevMonth() {
    setMonthCursor((c) => (c.month === 0 ? { year: c.year - 1, month: 11 } : { year: c.year, month: c.month - 1 }))
  }
  function goNextMonth() {
    setMonthCursor((c) => (c.month === 11 ? { year: c.year + 1, month: 0 } : { year: c.year, month: c.month + 1 }))
  }
  function goThisMonth() {
    const d = new Date(today + 'T00:00:00')
    setMonthCursor({ year: d.getFullYear(), month: d.getMonth() })
  }

  const weeks = useMemo(() => {
    const monthStart = `${monthCursor.year}-${pad2(monthCursor.month + 1)}-01`
    const monthEnd = toLocalDateStr(new Date(monthCursor.year, monthCursor.month + 1, 0))
    return weeksOverlapping(monthStart, monthEnd)
  }, [monthCursor])

  const cycle = useMemo(() => payCycleRangeFor(todayLocal()), [])
  const cycleWeeks = useMemo(() => weeksOverlapping(cycle.start, cycle.end), [cycle])

  const rows = weeks.map((w) => {
    const minutes = minutesForPersonWeek(entries, CURRENT_USER_ID, w)
    const submission = submissionFor(CURRENT_USER_ID, w)
    const status = submission?.status ?? 'Not Submitted'
    return { weekStart: w, minutes, submission, status }
  })

  const currentWeek = weekStartFor(today)
  const [listFilter, setListFilter] = useState<'all' | 'todo' | 'review' | 'approved'>('all')
  const needsAction = (r: { status: string; minutes: number }) => (r.status === 'Not Submitted' || r.status === 'Rejected') && r.minutes > 0
  const counts = {
    all: rows.length,
    todo: rows.filter(needsAction).length,
    review: rows.filter((r) => r.status === 'Pending').length,
    approved: rows.filter((r) => r.status === 'Approved').length,
  }
  const visibleRows = rows.filter((r) => (listFilter === 'all' ? true : listFilter === 'todo' ? needsAction(r) : listFilter === 'review' ? r.status === 'Pending' : r.status === 'Approved'))

  // Pay-cycle summary: hours logged against the cycle's share of your weekly target, week by week.
  const cycleRows = cycleWeeks.map((w) => ({
    weekStart: w,
    minutes: minutesForPersonWeek(entries, CURRENT_USER_ID, w),
    status: submissionFor(CURRENT_USER_ID, w)?.status ?? 'Not Submitted',
    dayMinutes: Array.from({ length: 7 }, (_, i) => minutesForPersonDate(entries, CURRENT_USER_ID, addDays(w, i))),
  }))
  const cycleLogged = entriesInRange(entries, cycle.start, cycle.end, CURRENT_USER_ID).reduce((sum, e) => sum + e.minutes, 0)
  const cycleDays = Math.round((new Date(cycle.end + 'T00:00:00').getTime() - new Date(cycle.start + 'T00:00:00').getTime()) / 86400000) + 1
  const cycleTarget = Math.round((weeklyTarget * cycleDays) / 7)
  const daysLeft = Math.round((new Date(cycle.end + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) / 86400000)
  const cycleCounts = {
    approved: cycleRows.filter((r) => r.status === 'Approved').length,
    review: cycleRows.filter((r) => r.status === 'Pending').length,
    todo: cycleRows.filter((r) => needsAction(r) && r.weekStart <= currentWeek).length,
  }
  const nextToSubmit = cycleRows.find((r) => needsAction(r) && r.weekStart <= currentWeek)

  function submitCustomRange() {
    if (!from) return
    const rangeEnd = to || from
    const targets = weeksOverlapping(from, rangeEnd)
    let submitted = 0
    targets.forEach((w) => {
      const sub = submissionFor(CURRENT_USER_ID, w)
      const status = sub?.status ?? 'Not Submitted'
      const minutes = minutesForPersonWeek(entries, CURRENT_USER_ID, w)
      if ((status === 'Not Submitted' || status === 'Rejected') && minutes > 0) {
        submitWeek(CURRENT_USER_ID, w)
        submitted++
      }
    })
    if (submitted > 0) {
      setFrom('')
      setTo('')
      setCustomRangeOpen(false)
    }
  }

  const open = (w: string) => navigate(`/time/timesheets/${CURRENT_USER_ID}/${w}`)

  return (
    <AppShell appIcon={<ClockIcon size={16} color="var(--color-text-secondary)" />} appLabel="Time" appHref="/time" sidebar={<TimeSidebar active="timesheets" />}>
      <div className="page-title">Timesheets</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: -8 }}>
        Submit your hours each week for review. Open a week to see the full breakdown before you send it.
      </div>

      {/* pay cycle summary + what to do next */}
      <div className="card ts-hero">
        <div className="ts-hero-main">
          <div className="ts-hero-top">
            <div>
              <div className="pr-tile-label">This pay cycle</div>
              <div className="ts-hero-range">{fmtDate(cycle.start)} – {fmtDate(cycle.end)}</div>
            </div>
            <span className="pr-flag ok">{daysLeft >= 0 ? `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left` : 'Cycle ended'}</span>
          </div>
          <div className="ts-hero-hours">
            <span className="mono ts-hero-big">{formatMinutes(cycleLogged)}</span>
            <span className="mono ts-hero-of">of {formatMinutes(cycleTarget)} logged</span>
          </div>
          <div className="ts-segs" aria-label="Weeks in this pay cycle">
            {cycleRows.map((r) => {
              const st = STATUS[r.status] ?? STATUS['Not Submitted']
              return (
                <button key={r.weekStart} type="button" className="ts-seg" title={`${formatWeekRange(r.weekStart)} · ${formatMinutes(r.minutes)} · ${st.label}`} onClick={() => open(r.weekStart)}>
                  <span className="ts-seg-fill" style={{ width: `${Math.min(100, (r.minutes / weeklyTarget) * 100)}%`, background: st.color }} />
                </button>
              )
            })}
          </div>
          <div className="ts-legend">
            <span><i style={{ background: '#1f8a5b' }} />{cycleCounts.approved} approved</span>
            <span><i style={{ background: '#f5a524' }} />{cycleCounts.review} in review</span>
            <span><i style={{ background: 'var(--brand-bar)' }} />{cycleCounts.todo} to submit</span>
          </div>
        </div>
        <div className="ts-next">
          {nextToSubmit ? (
            <>
              <div className="pr-tile-label">Next step</div>
              <div className="ts-next-title">Submit {formatWeekRange(nextToSubmit.weekStart)}</div>
              <div className="pr-dash-sub">{formatMinutes(nextToSubmit.minutes)} logged{nextToSubmit.status === 'Rejected' ? ' · sent back, fix and re-submit' : ''}</div>
              <button className="btn-dark" style={{ marginTop: 10 }} onClick={() => submitWeek(CURRENT_USER_ID, nextToSubmit.weekStart)}>Submit week</button>
            </>
          ) : (
            <>
              <div className="pr-tile-label">Next step</div>
              <div className="ts-next-title">You’re all caught up</div>
              <div className="pr-dash-sub">{cycleCounts.review > 0 ? `${cycleCounts.review} ${cycleCounts.review === 1 ? 'week is' : 'weeks are'} waiting for review.` : 'Nothing to submit right now.'}</div>
            </>
          )}
        </div>
      </div>

      {/* the weeks of this cycle */}
      <div className="ts-weeks">
        {cycleRows.map((r) => (
          <WeekCard
            key={r.weekStart}
            {...r}
            target={weeklyTarget}
            currentWeek={currentWeek}
            today={today}
            canSubmit={needsAction(r)}
            onSubmit={() => submitWeek(CURRENT_USER_ID, r.weekStart)}
            onClick={() => open(r.weekStart)}
          />
        ))}
      </div>

      {customRangeOpen && (
        <div className="card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
            <div style={{ fontWeight: 700, fontSize: 15 }}>Submit a custom range</div>
            <button className="btn-outline" style={{ height: 28, padding: '0 10px', fontSize: 12 }} onClick={() => { setCustomRangeOpen(false); setFrom(''); setTo('') }}>Cancel</button>
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 12 }}>Leave "To" empty to submit a single day's week.</div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 160 }}>
              <div className="field-label">From</div>
              <DatePicker value={from} onChange={setFrom} allowClear />
            </div>
            <div style={{ flex: 1, minWidth: 160 }}>
              <div className="field-label">To</div>
              <DatePicker value={to} onChange={setTo} placeholder="Same as From" allowClear />
            </div>
            <button className="btn-dark" disabled={!from} onClick={submitCustomRange}>Submit for review</button>
          </div>
        </div>
      )}

      {/* all timesheets, by month */}
      <div className="ts-list-head">
        <Segmented
          ariaLabel="Show timesheets"
          value={listFilter}
          options={[
            { value: 'all', label: 'All', count: counts.all },
            { value: 'todo', label: 'To submit', count: counts.todo },
            { value: 'review', label: 'In review', count: counts.review },
            { value: 'approved', label: 'Approved', count: counts.approved },
          ]}
          onChange={(v) => setListFilter(v as 'all' | 'todo' | 'review' | 'approved')}
        />
        <div className="ts-month">
          {!isCurrentMonth && <button className="btn-outline" onClick={goThisMonth}>This month</button>}
          <button className="btn-outline ts-month-btn" onClick={goPrevMonth} aria-label="Previous month"><ChevronLeftIcon size={14} color="var(--color-text-primary)" /></button>
          <span className="ts-month-label">{monthLabel}</span>
          <button className="btn-outline ts-month-btn" onClick={goNextMonth} aria-label="Next month"><ChevronRightIcon size={14} color="var(--color-text-primary)" /></button>
        </div>
      </div>

      <div className="ts-rows">
        {visibleRows.map((r) => (
          <TimesheetRow key={r.weekStart} {...r} weeklyTarget={weeklyTarget} currentWeek={currentWeek} canSubmit={needsAction(r)} onClick={() => open(r.weekStart)} />
        ))}
        {visibleRows.length === 0 && (
          <EmptyState compact title={listFilter === 'todo' ? 'Nothing to submit' : listFilter === 'review' ? 'Nothing in review' : listFilter === 'approved' ? 'No approved weeks yet' : 'No weeks this month'} body={listFilter === 'all' ? 'Try another month.' : 'Switch the filter above to see other weeks.'} />
        )}
      </div>

      {!customRangeOpen && (
        <button className="ts-custom" onClick={() => setCustomRangeOpen(true)}>Need to submit several weeks at once? Submit a custom range…</button>
      )}
    </AppShell>
  )
}

function TimesheetRow({
  weekStart,
  minutes,
  status,
  submission,
  weeklyTarget,
  currentWeek,
  canSubmit,
  onClick,
}: {
  weekStart: string
  minutes: number
  status: string
  submission?: { comment?: string }
  weeklyTarget: number
  currentWeek: string
  canSubmit: boolean
  onClick: () => void
}) {
  const pct = Math.min(100, Math.round((minutes / weeklyTarget) * 100))
  const st = STATUS[status] ?? STATUS['Not Submitted']
  const rel = relativeWeek(weekStart, currentWeek)
  return (
    <div className="tsl" style={{ ['--ts-accent' as string]: st.color }} onClick={onClick} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onClick()}>
      <div className="ts-row-main">
        <div className="ts-row-title">
          <span>{formatWeekRange(weekStart)}</span>
          {rel && <span className="ts-row-rel">{rel}</span>}
        </div>
        <div className="ts-row-meter">
          <div className="pp-meter" style={{ maxWidth: 220, flex: 1 }}><div className="pp-meter-fill" style={{ width: `${pct}%`, background: st.color }} /></div>
          <span className="mono ts-row-hours">{formatMinutes(minutes)} <span className="pr-muted">/ {formatMinutes(weeklyTarget)}</span></span>
        </div>
      </div>
      <div className="ts-row-side">
        <StatusChip status={status} />
        {canSubmit && (
          <button className="btn-dark" onClick={(e) => { e.stopPropagation(); submitWeek(CURRENT_USER_ID, weekStart) }}>Submit</button>
        )}
        <ChevronRightIcon size={14} color="var(--color-text-tertiary)" />
      </div>
      {status === 'Rejected' && submission?.comment && (
        <div className="ts-row-reject"><b>Sent back:</b> {submission.comment}</div>
      )}
    </div>
  )
}
