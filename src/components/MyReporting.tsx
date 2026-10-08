import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, categoryColor, entriesInRange, formatMinutes, projectLabel, todayLocal, weekStartFor, type TimeEntry } from '../data/timeEntries'
import { projectColor } from '../data/projects'
import { fmtHours } from '../data/projectInsights'
import { AlertCircleIcon } from './icons'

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

export default function MyReporting({
  allEntries,
  personId,
  rangeStart,
  rangeEnd,
  weeklyTarget,
  onAssign,
}: {
  allEntries: TimeEntry[]
  personId: string
  rangeStart: string
  rangeEnd: string
  weeklyTarget: number
  onAssign: () => void
}) {
  const today = todayLocal()
  const mine = useMemo(() => allEntries.filter((e) => e.personId === personId), [allEntries, personId])
  const entries = useMemo(() => entriesInRange(mine, rangeStart, rangeEnd, personId), [mine, rangeStart, rangeEnd, personId])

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

  // Previous period of the same length (not meaningful for "all time").
  const isAllTime = rangeStart < firstDate
  // This week so far is compared with the same days last week; other ranges with the period just before.
  const isWeekToDate = rangeStart === weekStartFor(today) && !isAllTime
  const prevEnd = isWeekToDate ? addDays(end, -7) : addDays(start, -1)
  const prevStart = isWeekToDate ? addDays(start, -7) : addDays(start, -spanDays)
  const prevLabel = isWeekToDate ? 'same days last week' : `previous ${spanDays} days`
  const prevTotal = isAllTime ? null : entriesInRange(mine, prevStart, prevEnd, personId).reduce((s, e) => s + e.minutes, 0)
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
      {/* summary */}
      <div className="rp-strip">
        <div className="rp-tile">
          <span className="pr-tile-label">Logged</span>
          <span className="mono rp-val">{formatMinutes(total)}</span>
          {delta === null ? (
            <span className="rp-sub">across {daysLogged} {daysLogged === 1 ? 'day' : 'days'}</span>
          ) : (
            <span className={`rp-delta ${delta >= 0 ? 'up' : 'down'}`}>
              {delta >= 0 ? '▲' : '▼'} {fmtHours(Math.abs(delta))}{deltaPct !== null && Math.abs(deltaPct) <= 500 ? ` (${Math.abs(deltaPct)}%)` : ''} <span className="rp-sub">vs {prevLabel}</span>
            </span>
          )}
        </div>
        <div className="rp-tile">
          <span className="pr-tile-label">Billable</span>
          <span className="mono rp-val">{total ? Math.round((billable / total) * 100) : 0}%</span>
          <span className="rp-sub">{fmtHours(billable)} of {fmtHours(total)}</span>
        </div>
        <div className="rp-tile">
          <span className="pr-tile-label">Daily average</span>
          <span className="mono rp-val">{formatMinutes(avgPerDay)}</span>
          <span className="rp-sub">per working day</span>
        </div>
        <div className="rp-tile">
          <span className="pr-tile-label">vs allocation</span>
          <span className="mono rp-val">{utilPct}%</span>
          <div className="pp-meter"><div className="pp-meter-fill" style={{ width: `${Math.min(utilPct, 100)}%`, background: utilPct > 115 ? 'var(--warn-fg)' : 'var(--brand-mid)' }} /></div>
          <span className="rp-sub">of {fmtHours(targetMinutes)} expected</span>
        </div>
        <div className="rp-tile">
          <span className="pr-tile-label">Days logged</span>
          <span className="mono rp-val">{daysLogged}<span className="rp-of"> / {workdays}</span></span>
          <span className="rp-sub">{workdays - Math.min(daysLogged, workdays) > 0 ? `${workdays - Math.min(daysLogged, workdays)} working days empty` : 'Every working day'}</span>
        </div>
      </div>

      {/* things worth a look */}
      {unassigned && unassigned.pct >= 5 && (
        <div className="rp-callout">
          <AlertCircleIcon size={16} color="var(--warn-fg)" />
          <span className="rp-callout-text">
            <b>{fmtHours(unassigned.minutes)}</b> ({Math.round(unassigned.pct)}%) of this range isn’t linked to a project, so it won’t show on any project’s hours.
          </span>
          <button className="btn-outline" style={{ height: 30, fontSize: 12.5 }} onClick={onAssign}>Assign to a project</button>
        </div>
      )}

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

      {/* where it went */}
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
      </div>

      {/* patterns */}
      <div className="rp-two">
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
  )
}
