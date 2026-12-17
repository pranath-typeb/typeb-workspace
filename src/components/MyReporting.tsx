import { useMemo, useState } from 'react'
import Segmented from './Segmented'
import { useUrlParam } from '../lib/useUrlState'
import { Link } from 'react-router-dom'
import { addDays, categoryColor, entriesInRange, formatMinutes, projectLabel, submissionFor, todayLocal, useSubmissions, weekStartFor, type TimeEntry } from '../data/timeEntries'
import { projectById, projectColor } from '../data/projects'
import { personByName } from '../data/people'
import { leaveWorkingDays, useLeaveRequests } from '../data/leave'
import { useCalendarEvents } from '../data/calendarEvents'
import { fmtHours } from '../data/projectInsights'
import { AlertCircleIcon, CheckCircleIcon } from './icons'

// "My reporting" body: summary with change vs the previous period, a trend chart you can switch between
// day / week / month, where the time went (project, category), and when in the week you work.

type Gran = 'day' | 'week' | 'month'

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const parse = (s: string) => new Date(`${s}T00:00:00`)
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000)

function workdaysIn(start: string, end: string): number {
  let n = 0
  for (let d = parse(start); ymd(d) <= end; d.setDate(d.getDate() + 1)) if (d.getDay() !== 0 && d.getDay() !== 6) n++
  return n
}

const billableOf = (e: TimeEntry) => e.billable !== false

const HOURS_PER_DAY = 8
const hm = (m: number) => `${Math.floor(m / 60)}h ${String(Math.round(m % 60)).padStart(2, '0')}m`

export default function MyReporting({
  allEntries,
  personIds,
  rangeStart,
  rangeEnd,
  weeklyTarget,
  onAssign,
  canAssign,
  who,
}: {
  // Already narrowed to the people / project / status the page is filtered to.
  allEntries: TimeEntry[]
  personIds: string[]
  rangeStart: string
  rangeEnd: string
  weeklyTarget: number // combined weekly target of everyone in view
  onAssign: () => void
  canAssign: boolean
  who: 'one' | 'many'
}) {
  const today = todayLocal()
  const mine = allEntries
  const people = Math.max(personIds.length, 1)
  const entries = useMemo(() => entriesInRange(mine, rangeStart, rangeEnd), [mine, rangeStart, rangeEnd])
  const submissions = useSubmissions()
  const leave = useLeaveRequests()
  const calendar = useCalendarEvents()
  const [dayUnit, setDayUnit] = useState<'days' | 'hours'>('days')
  const [avgUnit, setAvgUnit] = useState<'day' | 'week'>('day')
  const [tab, setTab] = useUrlParam<'summary' | 'projects' | 'days' | 'patterns'>('tab', 'summary')

  // "All time" starts at the first entry rather than the year 2000.
  const firstDate = mine.reduce((m, e) => (e.date < m ? e.date : m), today)
  const start = rangeStart < firstDate ? firstDate : rangeStart
  const end = rangeEnd > today ? today : rangeEnd
  const spanDays = Math.max(daysBetween(start, end) + 1, 1)

  const total = entries.reduce((s, e) => s + e.minutes, 0)
  const billable = entries.filter(billableOf).reduce((s, e) => s + e.minutes, 0)
  const workdays = Math.max(workdaysIn(start, end), 1)
  const daysLogged = new Set(entries.map((e) => e.date)).size
  const avgPerDay = Math.round(total / workdays)
  const targetMinutes = Math.round((weeklyTarget * workdays) / 5)
  const utilPct = targetMinutes ? Math.round((total / targetMinutes) * 100) : 0

  // ---- where the working days went: worked / leave / holiday / not logged (counted in person-days) ----
  const workdayList = useMemo(() => {
    const out: string[] = []
    for (let d = parse(start); ymd(d) <= end; d.setDate(d.getDate() + 1)) if (d.getDay() !== 0 && d.getDay() !== 6) out.push(ymd(d))
    return out
  }, [start, end])
  const holidaySet = useMemo(() => new Set(calendar.filter((e) => e.category === 'Public Holiday').map((e) => e.date)), [calendar])
  const holidayDays = workdayList.filter((d) => holidaySet.has(d)).length * people
  const leaveDays = useMemo(() => {
    const ids = new Set(personIds)
    const inRange = new Set(workdayList.filter((d) => !holidaySet.has(d)))
    let n = 0
    for (const r of leave) {
      if (r.status !== 'Approved') continue
      const who = personByName(r.requestedBy)
      if (!who || !ids.has(who.id)) continue
      n += leaveWorkingDays(r).filter((d) => inRange.has(d)).length
    }
    return n
  }, [leave, personIds, workdayList, holidaySet])
  const loggedPersonDays = new Set(entries.filter((e) => workdayList.includes(e.date)).map((e) => `${e.personId}|${e.date}`)).size
  const capacityDays = workdayList.length * people
  const notLoggedDays = Math.max(0, capacityDays - holidayDays - leaveDays - loggedPersonDays)
  const workedDays = Math.round((total / (HOURS_PER_DAY * 60)) * 10) / 10
  const capacityMinutes = Math.max(0, capacityDays - holidayDays - leaveDays) * HOURS_PER_DAY * 60
  const approvedMinutes = entries.filter((e) => submissionFor(e.personId, weekStartFor(e.date))?.status === 'Approved').reduce((s, e) => s + e.minutes, 0)
  void submissions // re-render when a week is approved or sent back
  const totalWithLeave = total + (leaveDays + holidayDays) * HOURS_PER_DAY * 60
  const avgMinutes = avgUnit === 'day' ? Math.round(total / Math.max(workdayList.length * people - holidayDays - leaveDays, 1)) : Math.round(total / Math.max((spanDays / 7) * people, 1))
  const fmtDays = (n: number) => `${Math.round(n * 10) / 10}`
  const dayVal = (n: number) => (dayUnit === 'days' ? { v: fmtDays(n), u: Math.round(n * 10) / 10 === 1 ? 'day' : 'days' } : { v: fmtDays(n * HOURS_PER_DAY), u: 'h' })

  // Previous period of the same length (not meaningful for "all time").
  const isAllTime = rangeStart < firstDate
  // This week so far is compared with the same days last week; other ranges with the period just before.
  const isWeekToDate = rangeStart === weekStartFor(today) && !isAllTime
  const prevEnd = isWeekToDate ? addDays(end, -7) : addDays(start, -1)
  const prevStart = isWeekToDate ? addDays(start, -7) : addDays(start, -spanDays)
  const prevLabel = isWeekToDate ? 'same days last week' : `previous ${spanDays} days`
  const prevTotal = isAllTime ? null : entriesInRange(mine, prevStart, prevEnd).reduce((s, e) => s + e.minutes, 0)
  const delta = prevTotal === null ? null : total - prevTotal
  const deltaPct = prevTotal ? Math.round(((total - prevTotal) / prevTotal) * 100) : null

  // ---- trend ----
  const autoGran: Gran = spanDays <= 14 ? 'day' : spanDays <= 120 ? 'week' : 'month'
  const [gran, setGran] = useState<Gran | null>(null)
  const g = gran ?? autoGran

  const buckets = useMemo(() => {
    type B = { key: string; label: string; sub?: string; billable: number; other: number }
    const out: B[] = []
    const map = new Map<string, B>()
    const keyOf = (date: string) => (g === 'day' ? date : g === 'week' ? weekStartFor(date) : date.slice(0, 7))
    const add = (key: string, label: string, sub?: string) => {
      if (!map.has(key)) {
        const b = { key, label, sub, billable: 0, other: 0 }
        map.set(key, b)
        out.push(b)
      }
    }
    // Lay out every bucket in the range first so quiet days/weeks show as gaps, not missing bars.
    if (g === 'day') {
      for (let d = parse(start); ymd(d) <= end; d.setDate(d.getDate() + 1)) add(ymd(d), String(d.getDate()), d.toLocaleDateString('en-US', { month: 'short' }))
    } else if (g === 'week') {
      for (let w = weekStartFor(start); w <= end; w = addDays(w, 7)) add(w, parse(w).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }))
    } else {
      const s = parse(start)
      for (let d = new Date(s.getFullYear(), s.getMonth(), 1); ymd(d) <= end; d.setMonth(d.getMonth() + 1)) {
        add(ymd(d).slice(0, 7), d.toLocaleDateString('en-US', { month: 'short' }), String(d.getFullYear()))
      }
    }
    entries.forEach((e) => {
      const b = map.get(keyOf(e.date))
      if (!b) return
      if (billableOf(e)) b.billable += e.minutes
      else b.other += e.minutes
    })
    return out
  }, [entries, g, start, end])

  const targetPerBucket = g === 'day' ? weeklyTarget / 5 : g === 'week' ? weeklyTarget : (weeklyTarget * 52) / 12
  const maxBucket = Math.max(60, ...buckets.map((b) => b.billable + b.other), targetPerBucket)
  const labelEvery = buckets.length > 20 ? Math.ceil(buckets.length / 10) : 1

  // ---- where it went ----
  const byProject = useMemo(() => {
    const map = new Map<string, { id: string | null; minutes: number }>()
    entries.forEach((e) => {
      const k = e.projectId ?? ''
      const cur = map.get(k) ?? { id: e.projectId, minutes: 0 }
      cur.minutes += e.minutes
      map.set(k, cur)
    })
    return Array.from(map.values())
      .map((r) => ({ ...r, name: projectLabel(r.id), pct: total ? (r.minutes / total) * 100 : 0 }))
      .sort((a, b) => b.minutes - a.minutes)
  }, [entries, total])
  const [showAllProjects, setShowAllProjects] = useState(false)
  const projectRows = showAllProjects ? byProject : byProject.slice(0, 6)
  const maxProject = Math.max(1, ...byProject.map((r) => r.minutes))
  const unassigned = byProject.find((r) => r.id === null)

  const byClient = useMemo(() => {
    const map = new Map<string, number>()
    entries.forEach((e) => {
      const c = (e.projectId && projectById(e.projectId)?.client) || 'No client'
      map.set(c, (map.get(c) ?? 0) + e.minutes)
    })
    return Array.from(map.entries()).map(([name, minutes]) => ({ name, minutes, pct: total ? (minutes / total) * 100 : 0 })).sort((a, b) => b.minutes - a.minutes)
  }, [entries, total])
  const maxClient = Math.max(1, ...byClient.map((r) => r.minutes))
  const top3 = byProject.filter((r) => r.id).slice(0, 3)

  // ---- per-day picture for the Days tab ----
  const dayCells = useMemo(() => {
    const ids = new Set(personIds)
    const minutes = new Map<string, number>()
    entries.forEach((e) => minutes.set(e.date, (minutes.get(e.date) ?? 0) + e.minutes))
    const onLeave = new Map<string, number>()
    for (const r of leave) {
      if (r.status !== 'Approved') continue
      const who = personByName(r.requestedBy)
      if (!who || !ids.has(who.id)) continue
      leaveWorkingDays(r).forEach((d) => onLeave.set(d, (onLeave.get(d) ?? 0) + 1))
    }
    // The grid shows at most the last 14 weeks so a long range stays readable.
    const gridStart = weekStartFor(daysBetween(start, end) > 97 ? addDays(end, -97) : start)
    const out: Array<{ date: string; in: boolean; kind: 'worked' | 'leave' | 'holiday' | 'gap' | 'weekend' | 'future'; hours: number }> = []
    for (let d = parse(gridStart); ymd(d) <= addDays(weekStartFor(end), 6); d.setDate(d.getDate() + 1)) {
      const date = ymd(d)
      const wk = d.getDay() === 0 || d.getDay() === 6
      const m = (minutes.get(date) ?? 0) / people
      const inRange = date >= start && date <= end
      let kind: (typeof out)[number]['kind'] = 'worked'
      if (!inRange) kind = 'future'
      else if (holidaySet.has(date) && !wk) kind = 'holiday'
      else if (!wk && (onLeave.get(date) ?? 0) >= people) kind = 'leave'
      else if (wk && m === 0) kind = 'weekend'
      else if (m === 0) kind = 'gap'
      out.push({ date, in: inRange, kind, hours: m / 60 })
    }
    return out
  }, [entries, leave, personIds, start, end, people, holidaySet])

  // Plain-language things worth knowing, most useful first.
  const insights = useMemo(() => {
    const out: Array<{ tone: 'warn' | 'info' | 'good'; text: string; action?: { label: string; to?: string; onClick?: () => void } }> = []
    const unlinked = byProject.find((r) => r.id === null)
    if (unlinked && unlinked.pct >= 5) out.push({ tone: 'warn', text: `${fmtHours(unlinked.minutes)} (${Math.round(unlinked.pct)}%) isn’t linked to a project, so it won’t count toward any project’s hours.`, action: canAssign ? { label: 'Assign to a project', onClick: onAssign } : undefined })
    if (notLoggedDays > 0) out.push({ tone: 'warn', text: `${notLoggedDays === 1 ? '1 working day has' : `${fmtDays(notLoggedDays)} working days have`} nothing logged.`, action: { label: 'See which days', onClick: () => setTab('days') } })
    const top = byProject.find((r) => r.id)
    if (top && top.pct >= 40) out.push({ tone: 'info', text: `${top.name} takes ${Math.round(top.pct)}% of the time in this range.`, action: { label: 'Projects', onClick: () => setTab('projects') } })
    const weekend = entries.filter((e) => [0, 6].includes(parse(e.date).getDay())).reduce((s, e) => s + e.minutes, 0)
    if (weekend >= 60) out.push({ tone: 'info', text: `${fmtHours(weekend)} was logged on weekends.` })
    if (total && billable / total < 0.6) out.push({ tone: 'info', text: `Only ${Math.round((billable / total) * 100)}% of the time is billable.` })
    if (!out.length) out.push({ tone: 'good', text: 'Everything looks in order — no gaps and every hour is linked to a project.' })
    return out.slice(0, 3)
  }, [byProject, notLoggedDays, entries, total, billable, canAssign, onAssign, setTab])

  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    entries.forEach((e) => map.set(e.category, (map.get(e.category) ?? 0) + e.minutes))
    return Array.from(map.entries())
      .map(([name, minutes]) => ({ name, minutes, pct: total ? (minutes / total) * 100 : 0 }))
      .sort((a, b) => b.minutes - a.minutes)
  }, [entries, total])

  // ---- when you work: average per weekday over the range ----
  const dow = useMemo(() => {
    const sums = Array(7).fill(0) as number[]
    const counts = Array(7).fill(0) as number[]
    for (let d = parse(start); ymd(d) <= end; d.setDate(d.getDate() + 1)) counts[(d.getDay() + 6) % 7]++
    entries.forEach((e) => (sums[(parse(e.date).getDay() + 6) % 7] += e.minutes))
    return sums.map((s, i) => ({ day: DOW[i], avg: counts[i] ? s / counts[i] : 0 }))
  }, [entries, start, end])
  const maxDow = Math.max(60, ...dow.map((d) => d.avg))
  const busiest = dow.reduce((m, d) => (d.avg > m.avg ? d : m), dow[0])

  if (entries.length === 0) {
    return (
      <div className="card pp-card">
        <div className="pp-card-title">Nothing logged in this range</div>
        <div className="pp-empty">Pick a wider range, or log some time and it will show up here.</div>
      </div>
    )
  }

  const donut = (() => {
    const R = 52
    const C = 2 * Math.PI * R
    let offset = 0
    return byCategory.map((c) => {
      const len = (c.pct / 100) * C
      const seg = { name: c.name, dash: `${Math.max(len - 2, 0)} ${C}`, offset: -offset }
      offset += len
      return seg
    })
  })()

  return (
    <>
      {/* headline */}
      <div className="rp-hero">
        <div className="rp-hero-main">
          <div className="rp-hero-label">{who === 'one' ? 'You worked' : 'Worked'}</div>
          <div className="rp-hero-num">{hm(total)}</div>
          <div className="rp-hero-sentence">
            {delta === null ? (
              <>across {daysLogged} {daysLogged === 1 ? 'day' : 'days'}</>
            ) : (
              <>
                <b className={delta >= 0 ? 'up' : 'down'}>{delta >= 0 ? '▲' : '▼'} {fmtHours(Math.abs(delta))}{deltaPct !== null && Math.abs(deltaPct) <= 500 ? ` (${Math.abs(deltaPct)}%)` : ''}</b> {delta >= 0 ? 'more' : 'less'} than {prevLabel}
              </>
            )}
          </div>
          <div className="rp-hero-cap">
            <div className="pp-meter"><div className="pp-meter-fill" style={{ width: `${Math.min(100, capacityMinutes ? Math.round((total / capacityMinutes) * 100) : 0)}%`, background: capacityMinutes && total > capacityMinutes * 1.15 ? 'var(--warn-fg)' : 'var(--brand-mid)' }} /></div>
            <span className="rp-sub">{capacityMinutes ? Math.round((total / capacityMinutes) * 100) : 0}% of {fmtHours(capacityMinutes)} capacity (leave and holidays excluded)</span>
          </div>
        </div>
        <div className="rp-hero-side">
          <div className="rp-hero-stat">
            <span className="rp-hero-stat-v">{total ? Math.round((billable / total) * 100) : 0}%</span>
            <span className="rp-hero-stat-l">billable</span>
            <span className="rp-sub">{fmtHours(billable)} of {fmtHours(total)}</span>
          </div>
          <div className="rp-hero-stat">
            <span className="rp-hero-stat-v">{total ? Math.round((approvedMinutes / total) * 100) : 0}%</span>
            <span className="rp-hero-stat-l">approved</span>
            <span className="rp-sub">{fmtHours(approvedMinutes)} signed off</span>
          </div>
          <div className="rp-hero-stat">
            <span className="rp-hero-stat-v">{fmtDays(notLoggedDays)}</span>
            <span className="rp-hero-stat-l">{Math.round(notLoggedDays * 10) / 10 === 1 ? 'day' : 'days'} not logged</span>
            <span className="rp-sub">working days with nothing</span>
          </div>
        </div>
      </div>

      <Segmented
        ariaLabel="Report section"
        phone="fill"
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        options={[
          { value: 'summary', label: 'Summary' },
          { value: 'projects', label: 'Projects', count: byProject.length },
          { value: 'days', label: 'Days', count: notLoggedDays > 0 ? Math.round(notLoggedDays) : undefined },
          { value: 'patterns', label: 'Patterns' },
        ]}
      />

      {tab === 'summary' && (
        <>
          <div className="rp-insights">
            {insights.map((i, n) => (
              <div key={n} className={`rp-insight ${i.tone}`}>
                {i.tone === 'good' ? <CheckCircleIcon size={16} color="currentColor" /> : <AlertCircleIcon size={16} color="currentColor" />}
                <span className="rp-insight-text">{i.text}</span>
                {i.action && <button className="rp-insight-cta" onClick={i.action.onClick}>{i.action.label}</button>}
              </div>
            ))}
          </div>
      {/* trend */}
      <div className="card pp-card">
        <div className="pp-card-head">
          <div>
            <div className="pp-card-title">Hours logged</div>
            <div className="pp-card-meta">{g === 'day' ? 'Per day' : g === 'week' ? 'Per week' : 'Per month'} · dashed line is your expected {g === 'day' ? 'daily' : g === 'week' ? 'weekly' : 'monthly'} hours</div>
          </div>
          <div className="pr-tabs rp-gran" role="tablist">
            {(['day', 'week', 'month'] as const).map((k) => (
              <button key={k} role="tab" aria-selected={g === k} className={g === k ? 'on' : ''} onClick={() => setGran(k)}>{k === 'day' ? 'Day' : k === 'week' ? 'Week' : 'Month'}</button>
            ))}
          </div>
        </div>
        <div className="rp-chart" style={{ ['--rp-target' as string]: `${(targetPerBucket / maxBucket) * 100}%` }}>
          <div className="rp-target-line" />
          <div className="rp-bars" style={{ gridTemplateColumns: `repeat(${buckets.length}, minmax(0, 1fr))` }}>
            {buckets.map((b, i) => {
              const sum = b.billable + b.other
              return (
                <div key={b.key} className="rp-col" title={`${b.label}${b.sub ? ' ' + b.sub : ''} · ${formatMinutes(sum)} (${formatMinutes(b.billable)} billable)`}>
                  <div className="rp-col-track">
                    <div className="rp-col-bar" style={{ height: `${(sum / maxBucket) * 100}%` }}>
                      {buckets.length <= 14 && sum > 0 && <span className="rp-col-val mono">{fmtHours(sum)}</span>}
                      <div className="rp-col-stack">
                        {b.other > 0 && <span className="rp-seg other" style={{ flex: b.other }} />}
                        {b.billable > 0 && <span className="rp-seg bill" style={{ flex: b.billable }} />}
                      </div>
                    </div>
                  </div>
                  <span className="rp-col-label">{i % labelEvery === 0 ? b.label : ''}</span>
                </div>
              )
            })}
          </div>
        </div>
        <div className="rp-legend">
          <span><i style={{ background: 'var(--brand-deep)' }} />Billable</span>
          <span><i style={{ background: 'var(--brand-bar)', opacity: 0.55 }} />Non-billable</span>
          <span><i className="dash" />Expected</span>
        </div>
      </div>

        </>
      )}

      {tab === 'projects' && (
        <>
      <div className="rp-two">
        <div className="card pp-card">
          <div className="pp-card-head">
            <div className="pp-card-title">By project</div>
            <div className="pp-card-meta">{byProject.length} {byProject.length === 1 ? 'project' : 'projects'}</div>
          </div>
          <div className="rp-rows">
            {projectRows.map((r) => {
              const color = r.id ? projectColor(r.id) : 'var(--warn-fg)'
              const inner = (
                <>
                  <span className="rp-row-top">
                    <span className="pp-swatch" style={{ background: color }} />
                    <span className="rp-row-name">{r.name}</span>
                    {r.id === null && <span className="pr-flag warn">No project</span>}
                    <span className="rp-row-pct">{Math.round(r.pct)}%</span>
                    <span className="mono rp-row-val">{formatMinutes(r.minutes)}</span>
                  </span>
                  <span className="pp-meter"><span className="pp-meter-fill" style={{ width: `${(r.minutes / maxProject) * 100}%`, background: color }} /></span>
                </>
              )
              return r.id ? (
                <Link key={r.id} to={`/projects/${r.id}`} className="rp-row link">{inner}</Link>
              ) : (
                <div key="none" className="rp-row">{inner}</div>
              )
            })}
          </div>
          {byProject.length > 6 && (
            <button type="button" className="pp-more" onClick={() => setShowAllProjects((v) => !v)}>
              {showAllProjects ? 'Show fewer' : `Show all ${byProject.length}`}
            </button>
          )}
        </div>

        <div className="card pp-card">
          <div className="pp-card-head">
            <div className="pp-card-title">By client</div>
            <div className="pp-card-meta">{byClient.length} {byClient.length === 1 ? 'client' : 'clients'}</div>
          </div>
          <div className="rp-rows">
            {byClient.slice(0, 8).map((r) => (
              <div key={r.name} className="rp-row">
                <span className="rp-row-top">
                  <span className="pp-swatch" style={{ background: r.name === 'No client' ? 'var(--warn-fg)' : 'var(--brand-mid)' }} />
                  <span className="rp-row-name">{r.name}</span>
                  <span className="rp-row-pct">{Math.round(r.pct)}%</span>
                  <span className="mono rp-row-val">{formatMinutes(r.minutes)}</span>
                </span>
                <span className="pp-meter"><span className="pp-meter-fill" style={{ width: `${(r.minutes / maxClient) * 100}%`, background: r.name === 'No client' ? 'var(--warn-fg)' : 'var(--brand-mid)' }} /></span>
              </div>
            ))}
          </div>
        </div>
      </div>

        </>
      )}

      {tab === 'days' && (
        <>
          <div className="rp-daysum">
            <div className="rp-daysum-toggle">
              <span className="pr-tabs rp-gran" role="tablist">
                {(['days', 'hours'] as const).map((k) => (
                  <button key={k} role="tab" aria-selected={dayUnit === k} className={dayUnit === k ? 'on' : ''} onClick={() => setDayUnit(k)}>{k === 'days' ? 'Days' : 'Hours'}</button>
                ))}
              </span>
            </div>
            <div><span className="rp-dot worked" /> <b className="mono">{dayVal(workedDays).v}</b> <span>{dayVal(workedDays).u} worked</span></div>
            <div><span className="rp-dot leave" /> <b className="mono">{dayVal(leaveDays).v}</b> <span>{dayVal(leaveDays).u} leave</span></div>
            <div><span className="rp-dot holiday" /> <b className="mono">{dayVal(holidayDays).v}</b> <span>{dayVal(holidayDays).u} holiday</span></div>
            <div><span className="rp-dot gap" /> <b className="mono">{dayVal(notLoggedDays).v}</b> <span>{dayVal(notLoggedDays).u} not logged</span></div>
          </div>
          <div className="card pp-card">
            <div className="pp-card-head">
              <div>
                <div className="pp-card-title">Day by day</div>
                <div className="pp-card-meta">Each square is a day{people > 1 ? ' — average hours per person' : ''}. Hover for the hours.</div>
              </div>
            </div>
            <div className="rp-cal">
              {DOW.map((d) => <span key={d} className="rp-cal-h">{d}</span>)}
              {dayCells.map((c) => (
                <div key={c.date} className={`rp-cal-d ${c.kind}${c.kind === 'worked' && c.hours / HOURS_PER_DAY > 0.45 ? ' dk' : ''}`} title={`${parse(c.date).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })} · ${c.kind === 'worked' ? formatMinutes(Math.round(c.hours * 60)) + (people > 1 ? ' avg' : '') : c.kind === 'gap' ? 'Nothing logged' : c.kind === 'leave' ? 'On leave' : c.kind === 'holiday' ? 'Public holiday' : c.kind === 'weekend' ? 'Weekend' : ''}`} style={c.kind === 'worked' ? { ['--lvl' as string]: Math.min(1, c.hours / HOURS_PER_DAY) } : undefined}>
                  <span className="rp-cal-n">{parse(c.date).getDate()}</span>
                  {c.kind === 'worked' && <span className="rp-cal-v mono">{fmtHours(c.hours * 60)}</span>}
                  {c.kind === 'leave' && <span className="rp-cal-v">Leave</span>}
                  {c.kind === 'holiday' && <span className="rp-cal-v">Holiday</span>}
                  {c.kind === 'gap' && <span className="rp-cal-v">—</span>}
                </div>
              ))}
            </div>
            <div className="rp-legend">
              <span><i className="rp-dot worked" />Worked (darker = longer)</span>
              <span><i className="rp-dot leave" />Leave</span>
              <span><i className="rp-dot holiday" />Public holiday</span>
              <span><i className="rp-dot gap" />Nothing logged</span>
            </div>
          </div>
        </>
      )}

      {tab === 'patterns' && (
        <>
      <div className="rp-two">
        <div className="card pp-card">
          <div className="pp-card-head">
            <div className="pp-card-title">By category</div>
          </div>
          <div className="rp-donut-wrap">
            <div className="rp-donut" role="img" aria-label="Hours by category">
              <svg viewBox="0 0 140 140" width="140" height="140">
                <circle cx="70" cy="70" r="52" fill="none" stroke="var(--color-background-muted)" strokeWidth="18" />
                {donut.map((s) => (
                  <circle key={s.name} cx="70" cy="70" r="52" fill="none" stroke={categoryColor(s.name)} strokeWidth="18" strokeDasharray={s.dash} strokeDashoffset={s.offset} transform="rotate(-90 70 70)" />
                ))}
              </svg>
              <div className="rp-donut-center">
                <span className="mono rp-donut-total">{fmtHours(total)}</span>
                <span className="rp-sub">total</span>
              </div>
            </div>
            <div className="rp-legend-list">
              {byCategory.map((c) => (
                <div key={c.name} className="rp-legend-row">
                  <span className="pp-swatch" style={{ background: categoryColor(c.name) }} />
                  <span className="rp-row-name">{c.name}</span>
                  <span className="rp-row-pct">{Math.round(c.pct)}%</span>
                  <span className="mono rp-row-val">{formatMinutes(c.minutes)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="card pp-card">
          <div className="pp-card-head">
            <div className="pp-card-title">When you work</div>
            <div className="pp-card-meta">Busiest: <b>{busiest.day}</b> · avg {fmtHours(busiest.avg)}</div>
          </div>
          <div className="rp-dow">
            {dow.map((d) => (
              <div key={d.day} className={`rp-dow-col${d.day === busiest.day ? ' top' : ''}${d.day === 'Sat' || d.day === 'Sun' ? ' wk' : ''}`} title={`${d.day}: average ${formatMinutes(Math.round(d.avg))}`}>
                <div className="rp-col-track">
                  <div className="rp-col-bar" style={{ height: `${(d.avg / maxDow) * 100}%` }}>
                    {d.avg >= 1 && <span className="rp-col-val mono">{fmtHours(d.avg)}</span>}
                    <div className="rp-dow-bar" />
                  </div>
                </div>
                <span className="rp-col-label">{d.day}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card pp-card">
          <div className="pp-card-head">
            <div className="pp-card-title">Billable vs non-billable</div>
          </div>
          <div className="rp-split-bar">
            <span style={{ flex: billable || 0.0001, background: 'var(--brand-deep)' }} />
            <span style={{ flex: total - billable || 0.0001, background: 'var(--brand-bar)', opacity: 0.55 }} />
          </div>
          <div className="rp-split-rows">
            <div><span className="pp-swatch" style={{ background: 'var(--brand-deep)' }} /> Billable <b className="mono">{formatMinutes(billable)}</b> <span className="rp-sub">{total ? Math.round((billable / total) * 100) : 0}%</span></div>
            <div><span className="pp-swatch" style={{ background: 'var(--brand-bar)', opacity: 0.55 }} /> Non-billable <b className="mono">{formatMinutes(total - billable)}</b> <span className="rp-sub">{total ? Math.round(((total - billable) / total) * 100) : 0}%</span></div>
          </div>
        </div>
      </div>
        </>
      )}
    </>
  )
}
