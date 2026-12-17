import { flagsFor } from '../../data/accounts'
import { useMemo, useState } from 'react'
import { teamScope, useCan } from '../../data/access'
import Segmented from '../../components/Segmented'
import MyReporting from '../../components/MyReporting'
import DatePicker from '../../components/DatePicker'
import { Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import TimeSidebar from '../../components/TimeSidebar'
import { ChevronLeftIcon, ChevronRightIcon, ClockIcon, DownloadIcon } from '../../components/icons'
import { avatarContent } from '../../components/Avatar'
import { CURRENT_USER_ID, usePeople } from '../../data/people'
import { useProjects } from '../../data/projects'
import { committedHoursFor, useAssignments } from '../../data/staffing'
import {
  addDays,
  CATEGORIES,
  categoryColor,
  entriesInRange,
  exportEntriesToCSV,
  formatMinutes,
  formatWeekRange,
  minutesForPersonWeek,
  NO_PROJECT_COLOR,
  projectLabel,
  submissionFor,
  useSubmissions,
  todayLocal,
  updateEntry,
  useTimeEntries,
  weekStartFor,
  WEEKLY_TARGET_MINUTES,
} from '../../data/timeEntries'
import { Select } from '../../components/SearchableSelect'
import FilterBar from '../../components/FilterBar'
import { useUrlParam } from '../../lib/useUrlState'

type View = 'mine' | 'team'

// Being under your allocation is the expected, good outcome — never flagged. Only
// meaningfully exceeding it (mirrors the 1.15 ratio used in timesheetFlags.ts) is.
function statusForPct(pct: number): { label: string; badge: string } {
  if (pct > 115) return { label: 'Above allocation', badge: 'b-danger' }
  return { label: 'On track', badge: 'b-pine' }
}

export default function Reporting() {
  const allEntries = useTimeEntries()
  const everyone = usePeople()
  const scope = teamScope()
  const canTeam = useCan('time.viewTeam')
  const people = useMemo(() => (scope ? everyone.filter((p) => scope.includes(p.id)) : everyone).filter((p) => flagsFor(p.id).timeReports), [everyone]) // eslint-disable-line react-hooks/exhaustive-deps
  const projects = useProjects()
  const assignments = useAssignments()
  const [view, setView] = useState<View>('mine')
  const submissions = useSubmissions()
  // Who the report covers, and which slice of their time: people, department, project, and whether
  // to count every logged hour or only hours in weeks that have been approved.
  const [who, setWho] = useUrlParam<'me' | 'team'>('who', 'me')
  const [dept, setDept] = useUrlParam('dept', 'All')
  const [proj, setProj] = useUrlParam('project', 'All')
  const [basis, setBasis] = useUrlParam<'logged' | 'approved'>('basis', 'logged')
  const myAllocatedMinutes = committedHoursFor(assignments, CURRENT_USER_ID, 1) * 60
  const myWeeklyTarget = myAllocatedMinutes > 0 ? myAllocatedMinutes : WEEKLY_TARGET_MINUTES

  const [rangeStart, setRangeStart] = useState(() => addDays(todayLocal(), -29))
  const [rangeEnd, setRangeEnd] = useState(() => todayLocal())
  const [customRange, setCustomRange] = useState(false)
  const rangePresets = useMemo(() => {
    const t = todayLocal()
    const ws = weekStartFor(t)
    return [
      { value: 'week', label: 'This week', start: ws, end: addDays(ws, 6) },
      { value: '30d', label: 'Last 30 days', start: addDays(t, -29), end: t },
      { value: 'all', label: 'All time', start: '2000-01-01', end: t },
    ]
  }, [])
  const activePreset = customRange ? 'custom' : rangePresets.find((p) => p.start === rangeStart && p.end === rangeEnd)?.value ?? 'custom'
  const [assignOpen, setAssignOpen] = useState(false)
  const [assignProjectId, setAssignProjectId] = useState('')

  const [teamWeek, setTeamWeek] = useState(() => weekStartFor(todayLocal()))
  const teamWeekOptions = useMemo(() => {
    const current = weekStartFor(todayLocal())
    return Array.from({ length: 8 }, (_, i) => addDays(current, -7 * i))
  }, [])

  const departments = useMemo(() => Array.from(new Set(people.map((p) => p.department ?? 'No department'))).sort(), [people])
  const viewPeople = useMemo(() => (who === 'me' || !canTeam ? people.filter((p) => p.id === CURRENT_USER_ID) : people.filter((p) => dept === 'All' || (p.department ?? 'No department') === dept)), [who, canTeam, people, dept])
  const viewIds = useMemo(() => viewPeople.map((p) => p.id), [viewPeople])
  const myEntries = useMemo(() => entriesInRange(allEntries, rangeStart, rangeEnd, CURRENT_USER_ID), [allEntries, rangeStart, rangeEnd])

  // Everything the report reads from: the chosen people, project and approval basis (range applied inside).
  const universe = useMemo(() => {
    const ids = new Set(viewIds)
    return allEntries.filter((e) => {
      if (!ids.has(e.personId)) return false
      if (proj === 'none' ? e.projectId : proj !== 'All' && e.projectId !== proj) return false
      if (basis === 'approved' && submissionFor(e.personId, weekStartFor(e.date))?.status !== 'Approved') return false
      return true
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [allEntries, viewIds, proj, basis, submissions])
  const viewTarget = useMemo(() => viewPeople.reduce((sum, p) => { const a = committedHoursFor(assignments, p.id, 1) * 60; return sum + (a > 0 ? a : WEEKLY_TARGET_MINUTES) }, 0), [viewPeople, assignments])

  // Step the window back or forward by its own length (a week for "This week", a month for "Last 30 days").
  function stepRange(dir: -1 | 1) {
    const a = new Date(rangeStart + 'T00:00:00')
    const b = new Date(rangeEnd + 'T00:00:00')
    const span = Math.round((b.getTime() - a.getTime()) / 86400000) + 1
    setCustomRange(true)
    setRangeStart(addDays(rangeStart, dir * span))
    setRangeEnd(addDays(rangeEnd, dir * span))
  }

  const byProject = useMemo(() => {
    const map = new Map<string, number>()
    myEntries.forEach((e) => {
      const key = projectLabel(e.projectId)
      map.set(key, (map.get(key) ?? 0) + e.minutes)
    })
    const max = Math.max(1, ...map.values())
    return Array.from(map.entries())
      .map(([name, minutes]) => ({ name, minutes, pct: Math.round((minutes / max) * 100) }))
      .sort((a, b) => b.minutes - a.minutes)
  }, [myEntries])

  const byCategory = useMemo(() => {
    const map = new Map<string, number>()
    myEntries.forEach((e) => {
      map.set(e.category, (map.get(e.category) ?? 0) + e.minutes)
    })
    const max = Math.max(1, ...map.values())
    return Array.from(map.entries())
      .map(([name, minutes]) => ({ name, minutes, pct: Math.round((minutes / max) * 100) }))
      .sort((a, b) => b.minutes - a.minutes)
  }, [myEntries])

  const trend = useMemo(() => {
    const currentWeek = weekStartFor(todayLocal())
    const weeks = Array.from({ length: 6 }, (_, i) => addDays(currentWeek, -7 * (5 - i)))
    return weeks.map((w) => ({ weekStart: w, minutes: minutesForPersonWeek(allEntries, CURRENT_USER_ID, w) }))
  }, [allEntries])

  const totalMinutes = myEntries.reduce((s, e) => s + e.minutes, 0)
  const thisWeekMinutes = trend[trend.length - 1]?.minutes ?? 0
  const thisWeekPct = Math.round((thisWeekMinutes / myWeeklyTarget) * 100)
  const maxTrend = Math.max(1, ...trend.map((t) => t.minutes))

  const unassignedRow = byProject.find((r) => r.name === 'No project')
  const unassignedEntries = useMemo(() => myEntries.filter((e) => !e.projectId), [myEntries])

  const teamRows = useMemo(() => {
    return people
      .map((p) => {
        const minutes = minutesForPersonWeek(allEntries, p.id, teamWeek)
        const allocatedMinutes = committedHoursFor(assignments, p.id, 1) * 60
        const target = allocatedMinutes > 0 ? allocatedMinutes : WEEKLY_TARGET_MINUTES
        const pct = Math.round((minutes / target) * 100)
        return { person: p, minutes, target, pct }
      })
      // Surface the people who need attention (over their own allocation) first;
      // being under allocation is the expected, good outcome and shouldn't be the
      // thing admins see piled up at the top of the table.
      .sort((a, b) => b.pct - a.pct)
  }, [people, allEntries, assignments, teamWeek])

  const teamAvgPct = teamRows.length ? Math.round(teamRows.reduce((s, r) => s + r.pct, 0) / teamRows.length) : 0
  const teamOverCount = teamRows.filter((r) => r.pct > 115).length
  const teamOnTrackCount = teamRows.length - teamOverCount

  function applyAssign() {
    if (!assignProjectId) return
    unassignedEntries.forEach((e) => updateEntry(e.id, { projectId: assignProjectId }))
    setAssignOpen(false)
    setAssignProjectId('')
  }

  function exportMine() {
    exportEntriesToCSV(entriesInRange(universe, rangeStart, rangeEnd), `timesheet-${who === 'me' ? CURRENT_USER_ID : 'team'}-${rangeStart}-to-${rangeEnd}.csv`)
  }

  function exportTeam() {
    const teamEntries = entriesInRange(allEntries, teamWeek, addDays(teamWeek, 6))
    exportEntriesToCSV(teamEntries, `team-timesheet-${teamWeek}.csv`)
  }

  return (
    <AppShell appIcon={<ClockIcon size={16} color="var(--color-text-secondary)" />} appLabel="Time" appHref="/time" sidebar={<TimeSidebar active="reporting" />}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Reporting</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
            {view === 'mine' ? 'Your own logged time, broken down by week, project and category.' : 'How the team is tracking against their own staffed allocations for a given week.'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        {(view === 'mine' || !canTeam) && <Segmented ariaLabel="Count" phone="fill" value={basis} onChange={(v) => setBasis(v as 'logged' | 'approved')} options={[{ value: 'logged', label: 'Logged' }, { value: 'approved', label: 'Approved' }]} />}
        {canTeam && <Segmented
          ariaLabel="Report view"
          value={view}
          options={[{ value: 'mine', label: 'My Reporting' }, { value: 'team', label: 'Team' }]}
          onChange={(v) => setView(v as View)}
        />}
        </div>
      </div>

      {view === 'mine' || !canTeam ? (
        <>
          <div className="toolbar">
            <Segmented
              ariaLabel="Date range"
              value={activePreset}
              options={[...rangePresets.map((p) => ({ value: p.value, label: p.label })), { value: 'custom', label: 'Custom' }]}
              onChange={(v) => {
                const preset = rangePresets.find((p) => p.value === v)
                if (preset) {
                  setCustomRange(false)
                  setRangeStart(preset.start)
                  setRangeEnd(preset.end)
                } else {
                  setCustomRange(true)
                }
              }}
            />
            <span style={{ display: 'inline-flex', gap: 4 }}>
              <button className="btn-outline btn-icon-phone" style={{ padding: '0 8px' }} onClick={() => stepRange(-1)} aria-label="Previous period" title="Previous period"><ChevronLeftIcon size={14} color="var(--color-text-primary)" /></button>
              <button className="btn-outline btn-icon-phone" style={{ padding: '0 8px' }} onClick={() => stepRange(1)} aria-label="Next period" title="Next period"><ChevronRightIcon size={14} color="var(--color-text-primary)" /></button>
            </span>
            {activePreset === 'custom' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <DatePicker value={rangeStart} onChange={setRangeStart} ariaLabel="From" style={{ width: 150 }} />
                <span style={{ color: 'var(--color-text-tertiary)' }}>–</span>
                <DatePicker value={rangeEnd} onChange={setRangeEnd} min={rangeStart} ariaLabel="To" style={{ width: 150 }} />
              </div>
            )}
            <span className="toolbar-spacer" />
            <button className="btn-outline btn-icon-phone" onClick={exportMine} aria-label="Export CSV" title="Export CSV">
              <DownloadIcon size={14} color="var(--color-text-primary)" /> <span className="btn-label">Export CSV</span>
            </button>
          </div>

          <FilterBar
            filters={[
              ...(canTeam ? [{ key: 'who', label: 'People', required: true, options: [{ value: 'me', label: 'Just me' }, { value: 'team', label: scope ? 'My team' : 'Everyone' }], value: who, defaultValue: 'me', onChange: (v: string) => setWho(v as 'me' | 'team') }] : []),
              ...(canTeam && who === 'team' ? [{ key: 'dept', label: 'Department', options: [{ value: 'All', label: 'All departments' }, ...departments.map((d) => ({ value: d, label: d }))], value: dept, defaultValue: 'All', onChange: setDept }] : []),
              { key: 'project', label: 'Project', options: [{ value: 'All', label: 'All projects' }, { value: 'none', label: 'No project' }, ...projects.map((p) => ({ value: p.id, label: p.name }))], value: proj, defaultValue: 'All', onChange: setProj },
            ]}
            count={`${viewPeople.length} ${viewPeople.length === 1 ? 'person' : 'people'}`}
          />

          <MyReporting
            allEntries={universe}
            personIds={viewIds}
            rangeStart={rangeStart}
            rangeEnd={rangeEnd}
            weeklyTarget={viewTarget || myWeeklyTarget}
            onAssign={() => setAssignOpen(true)}
            canAssign={who === 'me' || !canTeam}
            who={who === 'me' || !canTeam ? 'one' : 'many'}
          />
        </>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div>
              <div className="field-label">Week</div>
              <Select className="input" style={{ width: 220 }} value={teamWeek} onChange={(e) => setTeamWeek(e.target.value)}>
                {teamWeekOptions.map((w) => (
                  <option key={w} value={w}>{formatWeekRange(w)}</option>
                ))}
              </Select>
            </div>
            <button className="btn-outline" onClick={exportTeam}>
              <DownloadIcon size={14} color="var(--color-text-primary)" /> Export CSV
            </button>
          </div>

          <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
            <div className="stat" style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.6px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>Avg utilization</div>
              <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-1px', marginTop: 6 }}>{teamAvgPct}%</div>
            </div>
            <div className="stat" style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.6px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>On track</div>
              <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-1px', marginTop: 6 }}>{teamOnTrackCount}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>at or under their allocation</div>
            </div>
            <div className="stat" style={{ flex: 1, minWidth: 140 }}>
              <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.6px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>Above allocation</div>
              <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-1px', marginTop: 6 }}>{teamOverCount}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>worth a confirm</div>
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <table className="rt">
              <thead>
                <tr>
                  <th className="th2">Employee</th>
                  <th className="th2">Hours logged</th>
                  <th className="th2">Target</th>
                  <th className="th2">Utilization</th>
                  <th className="th2">Status</th>
                </tr>
              </thead>
              <tbody>
                {teamRows.map((r) => {
                  const status = statusForPct(r.pct)
                  return (
                    <tr key={r.person.id}>
                      <td className="td2" data-primary>
                        <Link to={`/time/timesheets/${r.person.id}/${teamWeek}`} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div className="avatar" style={{ width: 32, height: 32, fontSize: 11 }}>{avatarContent(r.person)}</div>
                          <span style={{ fontWeight: 600 }}>{r.person.name}</span>
                        </Link>
                      </td>
                      <td className="td2 mono" data-meta data-label="Hours logged">{formatMinutes(r.minutes)}</td>
                      <td className="td2 mono" data-meta data-label="Target">{formatMinutes(r.target)}</td>
                      <td className="td2" data-meta data-label="Utilization">
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, verticalAlign: 'middle' }}>
                          <div style={{ width: 60, height: 6, background: 'var(--color-border-default)', borderRadius: 9999, overflow: 'hidden' }}>
                            <div style={{ height: '100%', width: `${Math.min(100, r.pct)}%`, background: r.pct > 115 ? '#ff6d33' : 'var(--brand-deep)' }} />
                          </div>
                          <span className="mono" style={{ fontSize: 12 }}>{r.pct}%</span>
                        </div>
                      </td>
                      <td className="td2" data-status><span className={`badge ${status.badge}`}>{status.label}</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {assignOpen && (
        <div className="modal-backdrop" onClick={() => setAssignOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>Assign unassigned time</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              {unassignedEntries.length} {unassignedEntries.length === 1 ? 'entry' : 'entries'} with no project, totaling {unassignedRow ? formatMinutes(unassignedRow.minutes) : '0:00'}, in the selected range.
            </div>

            <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', border: '1px solid var(--table-row-border)', borderRadius: 8 }}>
              {unassignedEntries.map((e, i) => (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '8px 12px', borderTop: i === 0 ? 'none' : '1px solid var(--table-row-border)' }}>
                  <span style={{ fontSize: 13 }}>{e.description || 'Untitled entry'}</span>
                  <span className="mono" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{formatMinutes(e.minutes)}</span>
                </div>
              ))}
            </div>

            <div>
              <div className="field-label">Assign all to</div>
              <Select className="input" value={assignProjectId} onChange={(e) => setAssignProjectId(e.target.value)}>
                <option value="">Choose a project…</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} — {p.client}</option>
                ))}
              </Select>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setAssignOpen(false)}>Cancel</button>
              <button className="btn-dark" disabled={!assignProjectId} onClick={applyAssign}>Assign</button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}
