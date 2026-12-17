import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon } from '../../components/icons'
import { usePeople, personById } from '../../data/people'
import {
  useOffboardingCases,
  startOffboarding,
  advanceOffboardingStage,
  type OffboardingCase,
  type OffboardingStage,
  type OffboardingReason,
} from '../../data/offboarding'

const stageBadge: Record<OffboardingStage, string> = {
  'Notice Period': 'b-neutral',
  'Exit Interview': 'b-ember',
  'Asset Return': 'b-ember',
  'Final Settlement': 'b-ember',
  Completed: 'b-pine',
}

const stageOptions: Array<OffboardingStage | 'All'> = ['All', 'Notice Period', 'Exit Interview', 'Asset Return', 'Final Settlement', 'Completed']
const reasonOptions: Array<OffboardingReason | 'All'> = ['All', 'Resignation', 'Termination', 'Retirement', 'End of Contract']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Offboarding() {
  const people = usePeople()
  const cases = useOffboardingCases()
  const [search, setSearch] = useState('')
  const [scope, setScope] = useState<'Active' | 'Completed' | 'All'>('Active')
  const [stage, setStage] = useState<OffboardingStage | 'All'>('All')
  const [reason, setReason] = useState<OffboardingReason | 'All'>('All')
  const [viewing, setViewing] = useState<OffboardingCase | null>(null)
  const [startPersonId, setStartPersonId] = useState('')

  const eligiblePeople = people.filter((p) => !cases.some((c) => c.personId === p.id && c.stage !== 'Completed'))

  function handleStartOffboarding() {
    if (!startPersonId) return
    startOffboarding(startPersonId)
    setStartPersonId('')
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return cases.filter((c) => {
      if (scope === 'Active' && c.stage === 'Completed') return false
      if (scope === 'Completed' && c.stage !== 'Completed') return false
      if (stage !== 'All' && c.stage !== stage) return false
      if (reason !== 'All' && c.reason !== reason) return false
      if (q && !personById(c.personId)?.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [cases, search, stage, reason, scope])

  const active = cases.filter((c) => c.stage !== 'Completed').length
  const now = new Date()
  const completingThisMonth = cases.filter((c) => {
    const d = new Date(c.lastWorkingDay + 'T00:00:00')
    return c.stage !== 'Completed' && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()
  }).length
  const completed = cases.filter((c) => c.stage === 'Completed').length

  const STAGE_ORDER: OffboardingStage[] = ['Notice Period', 'Exit Interview', 'Asset Return', 'Final Settlement', 'Completed']

  function advanceStage(id: string) {
    advanceOffboardingStage(id)
    setViewing((v) => {
      if (!v || v.id !== id) return v
      const idx = STAGE_ORDER.indexOf(v.stage)
      const nextStage = STAGE_ORDER[Math.min(idx + 1, STAGE_ORDER.length - 1)]
      const nextProgress = nextStage === 'Completed' ? 100 : Math.min(90, v.progress + 20)
      return { ...v, stage: nextStage, progress: nextProgress }
    })
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="offboarding" badges={{ offboarding: active }} />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }} className="page-title">
        <span>Offboarding</span>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <Select className="input" style={{ width: 220 }} value={startPersonId} onChange={(e) => setStartPersonId(e.target.value)}>
            <option value="">Start offboarding for…</option>
            {eligiblePeople.map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
          <button className="btn-dark" disabled={!startPersonId} onClick={handleStartOffboarding}>Start</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Active Offboardings" value={String(active)} hint="In progress" />
        <Stat label="Completing This Month" value={String(completingThisMonth)} hint="Last working day falls now" />
        <Stat label="Completed" value={String(completed)} hint="Fully processed" />
        <Stat label="Total Cases" value={String(cases.length)} hint="All time" />
      </div>

      <div style={{ display: 'flex', gap: 8 }}>
        {(['Active', 'Completed', 'All'] as const).map((t) => (
          <button key={t} onClick={() => setScope(t)} style={{ padding: '6px 14px', borderRadius: 999, fontSize: 13, fontWeight: 600, border: '1px solid var(--color-border-default)', background: scope === t ? 'var(--color-text-primary)' : 'transparent', color: scope === t ? 'var(--color-text-inverse)' : 'var(--color-text-secondary)' }}>{t}</button>
        ))}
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
          <div className="field-label">Stage</div>
          <Select className="input" value={stage} onChange={(e) => setStage(e.target.value as OffboardingStage | 'All')}>
            {stageOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Stages' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Reason</div>
          <Select className="input" value={reason} onChange={(e) => setReason(e.target.value as OffboardingReason | 'All')}>
            {reasonOptions.map((r) => (
              <option key={r} value={r}>{r === 'All' ? 'All Reasons' : r}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {cases.length} cases
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Employee</th>
              <th className="th2">Last Working Day</th>
              <th className="th2">Reason</th>
              <th className="th2">Stage</th>
              <th className="th2">Progress</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No offboarding cases match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const person = personById(c.personId)
                return (
                  <tr key={c.id}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => setViewing(c)} aria-label="View" title="View">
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
                    <td className="td2" data-meta data-label="Last Working Day">{fmtDate(c.lastWorkingDay)}</td>
                    <td className="td2" data-meta data-label="Reason">{c.reason}</td>
                    <td className="td2" data-status><span className={`badge ${stageBadge[c.stage]}`}>{c.stage}</span></td>
                    <td className="td2" data-meta data-label="Progress">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div style={{ width: 60, height: 6, background: 'var(--color-border-default)', borderRadius: 9999, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${c.progress}%`, background: 'var(--brand-deep)' }} />
                        </div>
                        <span className="mono" style={{ fontSize: 12 }}>{c.progress}%</span>
                      </div>
                    </td>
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
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{personById(viewing.personId)?.name}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Last Working Day" value={fmtDate(viewing.lastWorkingDay)} />
              <ViewField label="Reason" value={viewing.reason} />
              <div>
                <div className="field-label">Stage</div>
                <span className={`badge ${stageBadge[viewing.stage]}`}>{viewing.stage}</span>
              </div>
              <ViewField label="Progress" value={`${viewing.progress}%`} />
              {viewing.stage !== 'Completed' && (
                <button className="btn-dark" onClick={() => advanceStage(viewing.id)}>Advance to next stage</button>
              )}
            </div>
          </div>
        </div>
      )}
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
