import { useState } from 'react'
import { Link } from 'react-router-dom'
import { avatarContent } from './Avatar'
import { AlertCircleIcon, CalendarIcon, ClockIcon, FlagIcon, StaffingIcon } from './icons'
import { personById } from '../data/people'
import FilterBar from './FilterBar'
import { categoryColor, formatMinutes, formatTimeRange, type TimeEntry } from '../data/timeEntries'
import { fmtHours, type HeadsUp, type MemberStat, type ProjectHealth, type ProjectStats } from '../data/projectInsights'


const HEALTH_STYLE: Record<ProjectHealth, { dot: string; badge: string }> = {
  'on-track': { dot: '#1f8a5b', badge: 'b-pine' },
  'ending-soon': { dot: '#d99a00', badge: 'b-ember' },
  'over-allocated': { dot: '#e11d48', badge: 'b-danger' },
  idle: { dot: '#8a8a8a', badge: 'b-neutral' },
  completed: { dot: '#8a8a8a', badge: 'b-neutral' },
}

export function healthDot(health: ProjectHealth) {
  return HEALTH_STYLE[health].dot
}

export function HealthBadge({ health, label }: { health: ProjectHealth; label: string }) {
  return (
    <span className="pp-health" title={label}>
      <span className="pp-health-dot" style={{ background: HEALTH_STYLE[health].dot }} />
      {label}
    </span>
  )
}

const ago = (ymd: string | null, today: string) => {
  if (!ymd) return 'Never'
  const d = Math.round((new Date(today + 'T00:00:00').getTime() - new Date(ymd + 'T00:00:00').getTime()) / 86400000)
  if (d <= 0) return 'Today'
  if (d === 1) return 'Yesterday'
  if (d < 14) return `${d} days ago`
  return `${Math.round(d / 7)} weeks ago`
}

function Meter({ pct, color = 'var(--brand-mid)', over }: { pct: number; color?: string; over?: boolean }) {
  return (
    <div className="pp-meter">
      <div className="pp-meter-fill" style={{ width: `${Math.min(Math.max(pct, 0), 100)}%`, background: over ? '#e11d48' : color }} />
    </div>
  )
}

// ---- 1. Health summary: timeline · hours vs plan · billable share ----------------------------------
export function HealthStrip({ stats, status, billable }: { stats: ProjectStats; status: string; billable: boolean }) {
  const planned = stats.plannedMinutesToDate
  const burnPct = planned ? Math.round((stats.teamLoggedMinutes / planned) * 100) : 0
  const billPct = stats.totalMinutes ? Math.round((stats.billableMinutes / stats.totalMinutes) * 100) : 0
  const done = status === 'Completed' || stats.daysLeft < 0
  return (
    <div className="pp-strip">
      <div className="pp-tile">
        <div className="pp-tile-label">Timeline</div>
        <div className="pp-tile-value">{done ? 'Ended' : `${Math.max(stats.daysLeft, 0)}d left`}</div>
        <Meter pct={stats.timelinePct} />
        <div className="pp-tile-sub">{stats.timelinePct}% of the schedule elapsed</div>
      </div>
      <div className="pp-tile">
        <div className="pp-tile-label">Team hours vs plan</div>
        <div className="pp-tile-value mono">{fmtHours(stats.teamLoggedMinutes)}</div>
        {planned > 0 ? (
          <>
            <Meter pct={burnPct} over={burnPct > 110} />
            <div className="pp-tile-sub">{burnPct}% of {fmtHours(planned)} planned to date</div>
          </>
        ) : (
          <div className="pp-tile-sub">{stats.committedPerWeek ? `${stats.committedPerWeek}h/week committed` : 'No hours committed yet'}</div>
        )}
      </div>
      <div className="pp-tile">
        <div className="pp-tile-label">Billable</div>
        <div className="pp-tile-value mono">{billable ? `${billPct}%` : '—'}</div>
        {billable ? <Meter pct={billPct} color="var(--brand-deep)" /> : null}
        <div className="pp-tile-sub">{billable ? `${fmtHours(stats.billableMinutes)} of ${fmtHours(stats.totalMinutes)} billable` : 'Non-billable project'}</div>
      </div>
    </div>
  )
}

// ---- 2. Weekly hours chart ------------------------------------------------------------------------
export function WeeklyChart({ weekly, prevWeekMinutes, weekMinutes }: { weekly: ProjectStats['weekly']; prevWeekMinutes: number; weekMinutes: number }) {
  const max = Math.max(...weekly.map((w) => w.minutes), 60)
  const delta = weekMinutes - prevWeekMinutes
  return (
    <div className="card pp-card">
      <div className="pp-card-head">
        <div className="pp-card-title">Hours per week</div>
        <div className="pp-card-meta">
          This week <b className="mono">{fmtHours(weekMinutes)}</b>
          {prevWeekMinutes > 0 && (
            <span style={{ color: delta >= 0 ? 'var(--brand-text)' : 'var(--warn-fg)' }}> {delta >= 0 ? '▲' : '▼'} {fmtHours(Math.abs(delta))}</span>
          )}
        </div>
      </div>
      <div className="pp-bars" role="img" aria-label="Hours logged per week, last 10 weeks">
        {weekly.map((w, i) => {
          const last = i === weekly.length - 1
          return (
            <div key={w.weekStart} className="pp-bar-col" title={`Week of ${w.weekStart}: ${formatMinutes(w.minutes)}`}>
              <div className="pp-bar-val mono">{w.minutes ? fmtHours(w.minutes) : ''}</div>
              <div className="pp-bar-track">
                <div className="pp-bar" style={{ height: `${(w.minutes / max) * 100}%`, background: last ? 'var(--brand-mid)' : 'var(--brand-bar)', opacity: last ? 1 : 0.7 }} />
              </div>
              <div className="pp-bar-label">{new Date(w.weekStart + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ---- 3. Time by category --------------------------------------------------------------------------
export function CategoryBreakdown({ byCategory, total }: { byCategory: ProjectStats['byCategory']; total: number }) {
  return (
    <div className="card pp-card">
      <div className="pp-card-head">
        <div className="pp-card-title">Time by category</div>
      </div>
      {byCategory.length === 0 ? (
        <div className="pp-empty">No time logged yet.</div>
      ) : (
        <>
          <div className="pp-stack" aria-hidden>
            {byCategory.map((c) => (
              <div key={c.category} style={{ width: `${(c.minutes / total) * 100}%`, background: categoryColor(c.category) }} />
            ))}
          </div>
          <div className="pp-legend">
            {byCategory.map((c) => (
              <div key={c.category} className="pp-legend-row">
                <span className="pp-swatch" style={{ background: categoryColor(c.category) }} />
                <span className="pp-legend-name">{c.category}</span>
                <span className="pp-legend-pct">{Math.round((c.minutes / total) * 100)}%</span>
                <span className="mono pp-legend-val">{fmtHours(c.minutes)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  )
}

// ---- 4. Team table --------------------------------------------------------------------------------
export function TeamPanel({
  members,
  contributors,
  today,
  onCommit,
  onAdd,
}: {
  members: MemberStat[]
  contributors: MemberStat[]
  today: string
  onCommit: (personId: string) => void
  onAdd: () => void
}) {
  const [showOthers, setShowOthers] = useState(false)
  return (
    <div className="card pp-card">
      <div className="pp-card-head">
        <div className="pp-card-title">Team ({members.length})</div>
        <button className="btn-outline" style={{ height: 30, fontSize: 12 }} onClick={onAdd}>
          <StaffingIcon size={13} color="var(--color-text-primary)" /> Commit hours
        </button>
      </div>
      {members.length === 0 ? (
        <div className="pp-empty">No one staffed on this project yet.</div>
      ) : (
        <div className="pp-team">
          <div className="pp-team-row pp-team-head">
            <span>Member</span>
            <span className="r">Committed</span>
            <span className="r">This month</span>
            <span className="r">Share</span>
            <span className="r hide-narrow">Last logged</span>
          </div>
          {[...members, ...(showOthers ? contributors : [])].map((m) => {
            const person = personById(m.personId)
            if (!person) return null
            return (
              <div key={m.personId} className="pp-team-row">
                <Link to={`/people/${person.id}`} className="pp-member">
                  <span className="avatar" style={{ width: 32, height: 32, fontSize: 11, flexShrink: 0 }}>{avatarContent(person)}</span>
                  <span style={{ minWidth: 0 }}>
                    <span className="pp-member-name">{person.name}</span>
                    <span className="pp-member-title">{person.title}</span>
                  </span>
                </Link>
                <span className="r mono" data-label="Committed">{m.committedPerWeek ? `${m.committedPerWeek}h/wk` : <button className="pp-link" onClick={() => onCommit(person.id)}>Commit</button>}</span>
                <span className="r mono" data-label="This month">{m.loggedMonthMinutes ? fmtHours(m.loggedMonthMinutes) : '—'}</span>
                <span className="r" data-label="Share">
                  {m.sharePct ? (
                    <span className="pp-share"><span className="pp-share-bar"><span style={{ width: `${m.sharePct}%` }} /></span>{m.sharePct}%</span>
                  ) : (
                    '—'
                  )}
                </span>
                <span className="r hide-narrow pp-muted">{ago(m.lastLogged, today)}</span>
              </div>
            )
          })}
          {contributors.length > 0 && (
            <button type="button" className="pp-more" onClick={() => setShowOthers((v) => !v)}>
              {showOthers ? 'Hide' : 'Show'} {contributors.length} other {contributors.length === 1 ? 'contributor' : 'contributors'} who logged time
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ---- 5. Heads-up ----------------------------------------------------------------------------------
const HEADSUP_SHOWN = 4

export function HeadsUpPanel({ items }: { items: HeadsUp[] }) {
  const [all, setAll] = useState(false)
  const shown = all ? items : items.slice(0, HEADSUP_SHOWN)
  const icon = (k: HeadsUp['kind']) =>
    k === 'leave' ? <CalendarIcon size={15} color="var(--color-text-secondary)" /> : k === 'event' ? <FlagIcon size={15} color="var(--color-text-secondary)" /> : k === 'over' ? <AlertCircleIcon size={15} color="#e11d48" /> : <ClockIcon size={15} color="var(--color-text-secondary)" />
  return (
    <div className="card pp-card">
      <div className="pp-card-head">
        <div className="pp-card-title">Heads-up</div>
        {items.length > 0 && <span className="badge b-ember">{items.length}</span>}
      </div>
      {items.length === 0 ? (
        <div className="pp-empty">Nothing needs attention. No leave, over-allocation or events in the next two weeks.</div>
      ) : (
        <div className="pp-headsup">
          {shown.map((h, i) => (
            <div key={i} className="pp-headsup-row">
              <span className="pp-headsup-icon">{icon(h.kind)}</span>
              <span style={{ minWidth: 0 }}>
                <span className="pp-headsup-text">{h.text}</span>
                {h.detail && <span className="pp-headsup-detail">{h.detail}</span>}
              </span>
            </div>
          ))}
          {items.length > HEADSUP_SHOWN && (
            <button type="button" className="pp-more" onClick={() => setAll((v) => !v)}>
              {all ? 'Show less' : `Show ${items.length - HEADSUP_SHOWN} more`}
            </button>
          )}
        </div>
      )}
    </div>
  )
}

// ---- 6. Recent activity --------------------------------------------------------------------------
// Grouped by day, then by person within the day, so a busy project reads as a handful of rows per day instead
// of one line per entry. Filter by person or category; earlier days load a few at a time.
const DAYS_PER_PAGE = 4

function dayLabel(ymd: string, today: string): { title: string; sub: string } {
  const d = new Date(`${ymd}T00:00:00`)
  const diff = Math.round((new Date(`${today}T00:00:00`).getTime() - d.getTime()) / 86400000)
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
  const weekday = d.toLocaleDateString('en-US', { weekday: 'long' })
  if (diff === 0) return { title: 'Today', sub: `${weekday}, ${date}` }
  if (diff === 1) return { title: 'Yesterday', sub: `${weekday}, ${date}` }
  return { title: weekday, sub: date }
}

export function ActivityPanel({ activity, today }: { activity: TimeEntry[]; today: string }) {
  const [who, setWho] = useState('All')
  const [cat, setCat] = useState('All')
  const [pages, setPages] = useState(1)
  const [openKeys, setOpenKeys] = useState<Set<string>>(new Set())

  const people = Array.from(new Set(activity.map((e) => e.personId)))
    .map((id) => ({ value: id, label: personById(id)?.name ?? id }))
    .sort((a, b) => a.label.localeCompare(b.label))
  const categories = Array.from(new Set(activity.map((e) => e.category))).sort().map((c) => ({ value: c, label: c }))

  const filtered = activity.filter((e) => (who === 'All' || e.personId === who) && (cat === 'All' || e.category === cat))

  // day → person → entries
  const days: { date: string; entries: TimeEntry[]; byPerson: { personId: string; entries: TimeEntry[]; minutes: number }[]; minutes: number }[] = []
  for (const e of filtered) {
    let day = days[days.length - 1]
    if (!day || day.date !== e.date) {
      day = { date: e.date, entries: [], byPerson: [], minutes: 0 }
      days.push(day)
    }
    day.entries.push(e)
    day.minutes += e.minutes
    let pr = day.byPerson.find((x) => x.personId === e.personId)
    if (!pr) {
      pr = { personId: e.personId, entries: [], minutes: 0 }
      day.byPerson.push(pr)
    }
    pr.entries.push(e)
    pr.minutes += e.minutes
  }
  days.forEach((d) => d.byPerson.sort((a, b) => b.minutes - a.minutes))

  const shown = days.slice(0, pages * DAYS_PER_PAGE)
  const peopleCount = new Set(filtered.map((e) => e.personId)).size

  function toggle(key: string) {
    setOpenKeys((s) => {
      const n = new Set(s)
      if (n.has(key)) n.delete(key)
      else n.add(key)
      return n
    })
  }

  return (
    <div className="card pp-card">
      <div className="pp-card-head">
        <div className="pp-card-title">Recent activity</div>
        <div className="pp-card-meta">
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'} · {peopleCount} {peopleCount === 1 ? 'person' : 'people'}
        </div>
      </div>

      {activity.length > 0 && (
        <FilterBar
          filters={[
            { key: 'who', label: 'Person', value: who, defaultValue: 'All', onChange: (v) => { setWho(v); setPages(1) }, options: people },
            { key: 'cat', label: 'Category', value: cat, defaultValue: 'All', onChange: (v) => { setCat(v); setPages(1) }, options: categories },
          ]}
        />
      )}

      {activity.length === 0 ? (
        <div className="pp-empty">Time logged on this project will show up here.</div>
      ) : filtered.length === 0 ? (
        <div className="pp-empty">No activity matches those filters.</div>
      ) : (
        <div className="pa-feed">
          {shown.map((day) => {
            const label = dayLabel(day.date, today)
            return (
              <div key={day.date} className="pa-day">
                <div className="pa-day-head">
                  <span className="pa-day-title">{label.title}</span>
                  <span className="pa-day-sub">{label.sub}</span>
                  <span className="pa-day-line" />
                  <span className="pa-day-total">
                    {day.byPerson.length} {day.byPerson.length === 1 ? 'person' : 'people'} · <b className="mono">{fmtHours(day.minutes)}</b>
                  </span>
                </div>
                {day.byPerson.map((pr) => {
                  const person = personById(pr.personId)
                  const key = `${day.date}:${pr.personId}`
                  const multi = pr.entries.length > 1
                  const open = openKeys.has(key)
                  const descs = Array.from(new Set(pr.entries.map((e) => e.description || 'Untitled entry')))
                  const cats = Array.from(new Set(pr.entries.map((e) => e.category)))
                  if (!multi) {
                    const e = pr.entries[0]
                    return (
                      <div key={key} className="pa-person">
                        <div className="pa-person-head single">
                          <span className="avatar" style={{ width: 30, height: 30, fontSize: 10.5, flexShrink: 0 }}>{person ? avatarContent(person) : '?'}</span>
                          <span className="pa-person-main">
                            <span className="pa-person-line"><b>{person?.name ?? 'Someone'}</b></span>
                            <span className="pa-person-desc" style={{ color: 'var(--color-text-primary)' }}>{e.description || 'Untitled entry'}</span>
                            <span className="pa-entry-meta">
                              <span className="pp-swatch" style={{ background: categoryColor(e.category), marginRight: 5 }} />
                              {e.category}
                              {e.startMinutes !== undefined ? ` · ${formatTimeRange(e.startMinutes, e.minutes)}` : ''}
                              {e.billable === false ? ' · Non-billable' : ''}
                            </span>
                          </span>
                          <span className="mono pa-person-time">{formatMinutes(e.minutes)}</span>
                        </div>
                      </div>
                    )
                  }
                  return (
                    <div key={key} className={`pa-person${open ? ' open' : ''}`}>
                      <button type="button" className="pa-person-head" aria-expanded={open} onClick={() => toggle(key)}>
                        <span className="avatar" style={{ width: 30, height: 30, fontSize: 10.5, flexShrink: 0 }}>{person ? avatarContent(person) : '?'}</span>
                        <span className="pa-person-main">
                          <span className="pa-person-line">
                            <b>{person?.name ?? 'Someone'}</b>
                            <span className="pa-person-n">{multi ? `${pr.entries.length} entries` : ''}</span>
                          </span>
                          <span className="pa-person-desc">
                            {descs[0]}
                            {descs.length > 1 ? ` +${descs.length - 1} more` : ''}
                          </span>
                        </span>
                        <span className="pa-cats" aria-hidden>
                          {cats.slice(0, 3).map((c) => <span key={c} className="pp-swatch" style={{ background: categoryColor(c) }} />)}
                        </span>
                        <span className="mono pa-person-time">{fmtHours(pr.minutes)}</span>
                        <span className="pa-chevron" aria-hidden>›</span>
                      </button>
                      {open && (
                        <div className="pa-entries">
                          {pr.entries.map((e) => (
                            <div key={e.id} className="pa-entry">
                              <span className="pp-swatch" style={{ background: categoryColor(e.category) }} />
                              <span className="pa-entry-main">
                                <span className="pa-entry-desc">{e.description || 'Untitled entry'}</span>
                                <span className="pa-entry-meta">
                                  {e.category}
                                  {e.startMinutes !== undefined ? ` · ${formatTimeRange(e.startMinutes, e.minutes)}` : ''}
                                  {e.billable === false ? ' · Non-billable' : ''}
                                </span>
                              </span>
                              <span className="mono pa-entry-dur">{formatMinutes(e.minutes)}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            )
          })}
          {days.length > shown.length && (
            <button type="button" className="pp-more" onClick={() => setPages((p) => p + 1)}>
              Show earlier days · {days.length - shown.length} more with activity
            </button>
          )}
        </div>
      )}
    </div>
  )
}
