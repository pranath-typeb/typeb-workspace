import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChartIcon, ChevronLeftIcon, AlertCircleIcon, CheckCircleIcon, InfoCircleIcon } from '../components/icons'
import { avatarContent } from '../components/Avatar'
import Segmented from '../components/Segmented'
import SearchableSelect from '../components/SearchableSelect'
import EmptyState from '../components/EmptyState'
import { usePeople } from '../data/people'
import { flagsFor } from '../data/accounts'
import { teamScope, scopeLabel } from '../data/access'
import { useProjects } from '../data/projects'
import { useAssignments } from '../data/staffing'
import { addDays, entriesInRange, formatWeekRange, todayLocal, useTimeEntries, weekStartFor } from '../data/timeEntries'
import { useUrlParam } from '../lib/useUrlState'

const CAP = 40 // weekly hours of capacity per person

const pctColor = (p: number) => (p === 0 ? 'var(--color-background-muted)' : p > 100 ? '#e5484d' : p >= 85 ? '#1f8a85' : p >= 50 ? '#5fb3ae' : '#b9dedb')
const short = (iso: string) => new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

function Spark({ values, color = 'var(--brand-mid)' }: { values: number[]; color?: string }) {
  if (values.length < 2) return null
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const w = 72
  const h = 26
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - 3 - ((v - min) / (max - min || 1)) * (h - 6)}`).join(' ')
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function Delta({ now, prev, unit = '%', invert }: { now: number; prev: number; unit?: string; invert?: boolean }) {
  const d = Math.round((now - prev) * 10) / 10
  if (d === 0) return <span className="an2-delta">no change vs last week</span>
  const good = invert ? d < 0 : d > 0
  return (
    <span className={`an2-delta ${good ? 'good' : 'bad'}`}>
      {d > 0 ? '▲' : '▼'} {Math.abs(d)}
      {unit} vs last week
    </span>
  )
}

export default function Analytics() {
  const everyone = usePeople()
  const scope = teamScope()
  const assignments = useAssignments()
  const projects = useProjects()
  const entries = useTimeEntries()
  const [range, setRange] = useUrlParam('range', '8')
  const [dept, setDept] = useUrlParam('dept', 'All')
  const [showAllPeople, setShowAllPeople] = useState(false)
  const [hover, setHover] = useState<number | null>(null)
  const rangeWeeks = Number(range)

  // People who count toward capacity: in scope, and not held out of resource management.
  const people = useMemo(() => everyone.filter((p) => (!scope || scope.includes(p.id)) && flagsFor(p.id).resources), [everyone, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  const deptOf = (p: { department: string | null }) => p.department ?? 'No department'
  const departments = useMemo(() => Array.from(new Set(people.map(deptOf))).sort(), [people])
  const scoped = useMemo(() => (dept === 'All' ? people : people.filter((p) => deptOf(p) === dept)), [people, dept])
  const ids = useMemo(() => new Set(scoped.map((p) => p.id)), [scoped])
  const mine = useMemo(() => assignments.filter((a) => ids.has(a.personId)), [assignments, ids])

  const thisWeek = weekStartFor(todayLocal())
  const weeks = useMemo(() => Array.from({ length: rangeWeeks }, (_, i) => addDays(thisWeek, -(rangeWeeks - 1 - i) * 7)), [rangeWeeks, thisWeek])

  const committedAt = (personId: string, weekStart: string) => mine.filter((a) => a.personId === personId && a.startDate <= addDays(weekStart, 6)).reduce((s, a) => s + a.hoursPerWeek, 0)
  const capacity = scoped.length * CAP

  const series = useMemo(
    () =>
      weeks.map((w) => {
        const committed = scoped.reduce((s, p) => s + committedAt(p.id, w), 0)
        const logged = Math.round(entriesInRange(entries, w, addDays(w, 6)).filter((e) => ids.has(e.personId)).reduce((s, e) => s + e.minutes, 0) / 60)
        return { w, committed, logged, pct: capacity ? Math.round((committed / capacity) * 100) : 0 }
      }),
    [weeks, scoped, entries, ids, capacity, mine], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const cur = series[series.length - 1]
  const prev = series[series.length - 2] ?? cur
  const avgPct = series.length ? Math.round(series.reduce((s, x) => s + x.pct, 0) / series.length) : 0

  const weekEntries = entriesInRange(entries, thisWeek, addDays(thisWeek, 6)).filter((e) => ids.has(e.personId))
  const billableMin = weekEntries.filter((e) => e.billable !== false).reduce((s, e) => s + e.minutes, 0)
  const totalMin = weekEntries.reduce((s, e) => s + e.minutes, 0)
  const billablePct = totalMin ? Math.round((billableMin / totalMin) * 100) : 0

  const perPerson = useMemo(
    () => scoped.map((p) => ({ person: p, committed: committedAt(p.id, thisWeek), history: weeks.map((w) => committedAt(p.id, w)) })),
    [scoped, weeks, mine, thisWeek], // eslint-disable-line react-hooks/exhaustive-deps
  )
  const over = perPerson.filter((r) => r.committed > CAP).sort((a, b) => b.committed - a.committed)
  const bench = perPerson.filter((r) => r.committed === 0)
  const allocated = perPerson.length - bench.length
  const staffedProjects = new Set(mine.map((a) => a.projectId)).size
  const activeProjects = projects.filter((p) => p.status !== 'Completed').length

  const byDept = useMemo(() => {
    const m = new Map<string, { people: number; committed: number; over: number }>()
    for (const r of perPerson) {
      const d = deptOf(r.person)
      const x = m.get(d) ?? { people: 0, committed: 0, over: 0 }
      x.people += 1
      x.committed += r.committed
      if (r.committed > CAP) x.over += 1
      m.set(d, x)
    }
    return [...m.entries()].map(([name, x]) => ({ name, ...x, pct: Math.round((x.committed / (x.people * CAP)) * 100) })).sort((a, b) => b.pct - a.pct)
  }, [perPerson])

  const byProject = useMemo(() => {
    const m = new Map<string, { hours: number; people: Set<string> }>()
    for (const a of mine) {
      const x = m.get(a.projectId) ?? { hours: 0, people: new Set<string>() }
      x.hours += a.hoursPerWeek
      x.people.add(a.personId)
      m.set(a.projectId, x)
    }
    return [...m.entries()]
      .map(([id, x]) => ({ project: projects.find((p) => p.id === id), hours: x.hours, heads: x.people.size }))
      .filter((r) => r.project)
      .sort((a, b) => b.hours - a.hours)
      .slice(0, 6)
  }, [mine, projects])

  // Plain-language callouts, most important first.
  const insights = useMemo(() => {
    const out: Array<{ tone: 'bad' | 'warn' | 'good' | 'info'; text: string; to?: string; cta?: string }> = []
    if (over.length) out.push({ tone: 'bad', text: `${over.length} ${over.length === 1 ? 'person is' : 'people are'} over capacity this week — ${over[0].person.name} is ${over[0].committed - CAP}h over`, to: '/projects/staffing', cta: 'Rebalance' })
    const hot = byDept.find((d) => d.pct > 100 && d.people > 1)
    if (hot) out.push({ tone: 'warn', text: `${hot.name} is ${hot.pct}% committed${hot.over ? ` — ${hot.over} over capacity` : ''}` })
    if (bench.length) out.push({ tone: 'info', text: `${bench.length} ${bench.length === 1 ? 'person has' : 'people have'} no commitments yet — ${bench.slice(0, 3).map((b) => b.person.name.split(' ')[0]).join(', ')}${bench.length > 3 ? ` and ${bench.length - 3} more` : ''} could take on work`, to: '/projects/staffing', cta: 'Staff' })
    if (prev.committed && cur.committed !== prev.committed) {
      const ch = Math.round(((cur.committed - prev.committed) / prev.committed) * 100)
      out.push({ tone: ch > 0 ? 'info' : 'warn', text: `Committed hours ${ch > 0 ? 'rose' : 'fell'} ${Math.abs(ch)}% since last week (${prev.committed}h → ${cur.committed}h)` })
    }
    if (!out.length) out.push({ tone: 'good', text: 'Capacity looks healthy — nobody is over-allocated and work is spread across the team.' })
    return out.slice(0, 4)
  }, [over, byDept, bench, cur, prev])

  const heatRows = [...perPerson].sort((a, b) => b.committed - a.committed)
  const heatShown = showAllPeople ? heatRows : heatRows.slice(0, 10)
  const maxBar = Math.max(120, ...series.map((s) => s.pct))
  const hv = hover !== null ? series[hover] : cur

  return (
    <section className="stage">
      <div className="canvas">
        <div className="topbar">
          <div className="topbar-app">
            <ChartIcon size={16} color="var(--color-text-secondary)" />
            <span className="topbar-app-label">Analytics</span>
          </div>
          <Link to="/" style={{ width: 28, height: 28, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }} aria-label="Close">
            <ChevronLeftIcon color="var(--color-text-secondary)" />
          </Link>
        </div>

        <div className="an2">
          <div className="an2-head">
            <div>
              <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Analytics</div>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
                Team capacity, utilisation and allocation · week of {formatWeekRange(thisWeek)} · <span style={{ whiteSpace: 'nowrap' }}>{scopeLabel()}</span>
              </div>
            </div>
            <div className="an2-controls">
              <div className="an2-dept-select"><SearchableSelect value={dept} onChange={setDept} ariaLabel="Department" options={[{ value: 'All', label: 'All departments' }, ...departments.map((d) => ({ value: d, label: d }))]} /></div>
              <Segmented ariaLabel="Range" phone="fill" value={range} onChange={setRange} options={[{ value: '4', label: '4w' }, { value: '8', label: '8w' }, { value: '12', label: '12w' }]} />
            </div>
          </div>

          {scoped.length === 0 ? (
            <EmptyState title="No people in this view" body="Try a different department." />
          ) : (
            <>
              <div className="an2-insights">
                {insights.map((i, n) => (
                  <div key={n} className={`an2-insight ${i.tone}`}>
                    {i.tone === 'good' ? <CheckCircleIcon size={16} color="currentColor" /> : i.tone === 'info' ? <InfoCircleIcon size={16} color="currentColor" /> : <AlertCircleIcon size={16} color="currentColor" />}
                    <span style={{ flex: 1 }}>{i.text}</span>
                    {i.to && <Link to={i.to} className="an2-cta">{i.cta}</Link>}
                  </div>
                ))}
              </div>

              <div className="stat-strip an2-kpis">
                <div className="an2-kpi">
                  <div className="an2-kpi-l">Capacity committed</div>
                  <div className="an2-kpi-v">{cur.pct}%<Spark values={series.map((s) => s.pct)} /></div>
                  <Delta now={cur.pct} prev={prev.pct} unit=" pts" />
                </div>
                <div className="an2-kpi">
                  <div className="an2-kpi-l">Logged vs planned</div>
                  <div className="an2-kpi-v">{cur.logged}h<span className="an2-of">/ {cur.committed}h</span></div>
                  <span className="an2-delta">{cur.committed ? Math.round((cur.logged / cur.committed) * 100) : 0}% of this week's plan so far</span>
                </div>
                <div className="an2-kpi">
                  <div className="an2-kpi-l">Billable share</div>
                  <div className="an2-kpi-v">{billablePct}%</div>
                  <span className="an2-delta">{Math.round(billableMin / 60)}h of {Math.round(totalMin / 60)}h logged this week</span>
                </div>
                <div className="an2-kpi">
                  <div className="an2-kpi-l">People allocated</div>
                  <div className="an2-kpi-v">{allocated}<span className="an2-of">/ {scoped.length}</span></div>
                  <span className="an2-delta">{bench.length} on the bench · {staffedProjects}/{activeProjects} projects staffed</span>
                </div>
              </div>

              <div className="card an2-card">
                <div className="an2-card-h">
                  <div>
                    <div className="an2-title">Utilisation trend</div>
                    <div className="an2-sub">Committed hours as a share of capacity, with hours actually logged</div>
                  </div>
                  <div className="an2-readout" aria-live="polite">
                    <b>{short(hv.w)} – {short(addDays(hv.w, 6))}</b>
                    <span>{hv.pct}% committed · {hv.committed}h of {capacity}h · {hv.logged}h logged</span>
                  </div>
                </div>
                <div className="an2-chart" onMouseLeave={() => setHover(null)}>
                  <div className="an2-plot" aria-hidden>
                    <div className="an2-line cap" style={{ bottom: `${(100 / maxBar) * 100}%` }}><span>100% capacity</span></div>
                    <div className="an2-line avg" style={{ bottom: `${(avgPct / maxBar) * 100}%` }}><span>avg {avgPct}%</span></div>
                  </div>
                  {series.map((s, i) => (
                    <button key={s.w} className={`an2-col${hover === i ? ' on' : ''}${i === series.length - 1 ? ' now' : ''}`} onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)} aria-label={`${short(s.w)}: ${s.pct}% committed, ${s.logged}h logged`}>
                      <span className="an2-bars">
                        <span className="an2-bar" style={{ height: `${Math.max(1, (s.pct / maxBar) * 100)}%`, background: s.pct > 100 ? '#e5484d' : 'var(--brand-bar)' }} />
                        <span className="an2-bar logged" style={{ height: `${Math.max(1, ((s.logged / (capacity || 1)) * 100 / maxBar) * 100)}%` }} />
                      </span>
                      <span className="an2-x">{short(s.w)}</span>
                    </button>
                  ))}
                </div>
                <div className="an2-legend">
                  <span><i style={{ background: 'var(--brand-bar)' }} /> Committed</span>
                  <span><i style={{ background: '#e5484d' }} /> Over capacity</span>
                  <span><i style={{ background: 'var(--color-text-primary)', opacity: 0.8 }} /> Logged</span>
                </div>
              </div>

              <div className="an2-two">
                <div className="card an2-card">
                  <div className="an2-title">By department</div>
                  <div className="an2-sub">Committed share of each team's capacity this week · tap to filter</div>
                  <div className="an2-depts">
                    {byDept.map((d) => (
                      <button key={d.name} className={`an2-dept${dept === d.name ? ' on' : ''}`} onClick={() => setDept(dept === d.name ? 'All' : d.name)}>
                        <div className="an2-dept-top"><span>{d.name}</span><span className="mono">{d.pct}%</span></div>
                        <div className="an2-track"><span style={{ width: `${Math.min(100, d.pct)}%`, background: d.pct > 100 ? '#e5484d' : 'var(--brand-bar)' }} />{d.pct > 100 && <i style={{ left: `${(100 / d.pct) * 100}%` }} />}</div>
                        <div className="an2-dept-sub">{d.people} {d.people === 1 ? 'person' : 'people'} · {d.committed}h committed{d.over ? ` · ${d.over} over` : ''}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="card an2-card">
                  <div className="an2-title">Busiest projects</div>
                  <div className="an2-sub">Committed hours per week across the team</div>
                  {byProject.length === 0 ? (
                    <div className="an2-sub" style={{ padding: '12px 0' }}>No staffed projects in this view.</div>
                  ) : (
                    <div className="an2-depts">
                      {byProject.map((r) => (
                        <Link key={r.project!.id} to={`/projects/${r.project!.id}`} className="an2-dept">
                          <div className="an2-dept-top"><span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><i style={{ width: 8, height: 8, borderRadius: '50%', background: r.project!.color }} />{r.project!.name}</span><span className="mono">{r.hours}h/wk</span></div>
                          <div className="an2-track"><span style={{ width: `${(r.hours / byProject[0].hours) * 100}%`, background: r.project!.color }} /></div>
                          <div className="an2-dept-sub">{r.project!.client} · {r.heads} {r.heads === 1 ? 'person' : 'people'}</div>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="card an2-card">
                <div className="an2-card-h">
                  <div>
                    <div className="an2-title">Allocation by person</div>
                    <div className="an2-sub">Each square is one week of commitments against {CAP}h capacity</div>
                  </div>
                  <div className="an2-legend" style={{ marginTop: 0 }}>
                    <span><i style={{ background: '#b9dedb' }} /> &lt;50%</span>
                    <span><i style={{ background: '#5fb3ae' }} /> 50–85%</span>
                    <span><i style={{ background: '#1f8a85' }} /> 85–100%</span>
                    <span><i style={{ background: '#e5484d' }} /> Over</span>
                  </div>
                </div>
                <div className="an2-heat-scroll">
                  <div className="an2-heat" style={{ gridTemplateColumns: `minmax(150px, 190px) repeat(${weeks.length}, minmax(26px, 1fr)) 64px` }}>
                    <div />
                    {weeks.map((w) => <div key={w} className="an2-heat-wk">{short(w).replace(' ', ' ')}</div>)}
                    <div className="an2-heat-wk">Now</div>
                    {heatShown.map((r) => {
                      const pct = Math.round((r.committed / CAP) * 100)
                      return (
                        <div key={r.person.id} style={{ display: 'contents' }}>
                          <Link to={`/people/${r.person.id}`} className="an2-heat-who">
                            <span className="avatar" style={{ width: 24, height: 24, fontSize: 9 }}>{avatarContent(r.person)}</span>
                            <span style={{ minWidth: 0 }}>
                              <span className="an2-heat-name">{r.person.name}</span>
                              <span className="an2-heat-role">{r.person.title || r.person.department || '—'}</span>
                            </span>
                          </Link>
                          {r.history.map((h, i) => (
                            <div key={i} className="an2-cell" style={{ background: pctColor(Math.round((h / CAP) * 100)) }} title={`${r.person.name} · week of ${short(weeks[i])}: ${h}h of ${CAP}h (${Math.round((h / CAP) * 100)}%)`} />
                          ))}
                          <div className="an2-heat-total"><span className={`badge ${pct > 100 ? 'b-danger' : pct === 0 ? 'b-neutral' : pct >= 85 ? 'b-pine' : 'b-ember'}`}>{pct}%</span></div>
                        </div>
                      )
                    })}
                  </div>
                </div>
                {heatRows.length > 10 && (
                  <button className="btn-outline" style={{ alignSelf: 'center', fontSize: 12 }} onClick={() => setShowAllPeople((v) => !v)}>
                    {showAllPeople ? 'Show fewer' : `Show all ${heatRows.length} people`}
                  </button>
                )}
              </div>

              <div className="an2-two">
                <PeopleList title="Over-allocated" sub="Committed hours exceed capacity this week" rows={over} empty="No one is over-allocated." tone="bad" action={{ to: '/projects/staffing', label: 'Rebalance in Staffing' }} />
                <PeopleList title="Spare capacity" sub="Nothing committed this week — available for new work" rows={bench.slice(0, 6)} empty="Everyone has at least some commitments." tone="good" extra={bench.length > 6 ? `+${bench.length - 6} more` : undefined} action={{ to: '/projects/staffing', label: 'Staff a project' }} />
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function PeopleList({ title, sub, rows, empty, tone, extra, action }: { title: string; sub: string; rows: Array<{ person: ReturnType<typeof usePeople>[number]; committed: number }>; empty: string; tone: 'bad' | 'good'; extra?: string; action: { to: string; label: string } }) {
  return (
    <div className="card an2-card">
      <div className="an2-card-h">
        <div>
          <div className="an2-title">{title} <span className="role-chip">{rows.length}</span></div>
          <div className="an2-sub">{sub}</div>
        </div>
        <Link to={action.to} className="an2-cta">{action.label}</Link>
      </div>
      {rows.length === 0 ? (
        <div className="an2-sub" style={{ padding: '8px 0' }}>{empty}</div>
      ) : (
        rows.map((r) => {
          const pct = Math.round((r.committed / CAP) * 100)
          return (
            <Link key={r.person.id} to={`/people/${r.person.id}`} className="an2-person">
              <span className="avatar" style={{ width: 34, height: 34, fontSize: 11 }}>{avatarContent(r.person)}</span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span className="an2-heat-name" style={{ fontSize: 13 }}>{r.person.name}</span>
                <span className="an2-heat-role">{r.person.title || r.person.department || '—'}</span>
                <span className="an2-track" style={{ marginTop: 6 }}><span style={{ width: `${Math.min(100, pct)}%`, background: pct > 100 ? '#e5484d' : 'var(--brand-bar)' }} /></span>
              </span>
              <span style={{ textAlign: 'right', flexShrink: 0 }}>
                <span className="mono" style={{ display: 'block', fontSize: 12, color: 'var(--color-text-secondary)' }}>{r.committed}h / {CAP}h</span>
                <span className={`badge ${tone === 'bad' ? 'b-danger' : 'b-pine'}`}>{tone === 'bad' ? `+${r.committed - CAP}H` : `−${CAP}H`}</span>
              </span>
            </Link>
          )
        })
      )}
      {extra && <div className="an2-sub">{extra}</div>}
    </div>
  )
}
