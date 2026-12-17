import { useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Field, Sheet, fmtDate } from '../../components/HrParts'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, CheckIcon, CakeIcon, TrendingUpIcon, FlagIcon, TrophyIcon } from '../../components/icons'
import { CURRENT_USER_ID, people, personById } from '../../data/people'
import { useHistoryFor } from '../../data/employeeHistory'
import { useTeamMilestones } from '../../data/teamMilestones'
import { REVIEW_STEPS, acknowledgeMilestone, advanceAsManager, journeyFor, submitSelfEvaluation, useJourneys } from '../../data/reviewJourney'
import { showToast } from '../../data/toast'

const MARKS = [1, 3, 6, 12, 24, 36, 48, 60]

function addMonths(iso: string, m: number): Date {
  const d = new Date(iso + 'T00:00:00')
  d.setMonth(d.getMonth() + m)
  return d
}

const markLabel = (m: number) => (m >= 12 ? `${m / 12} ${m === 12 ? 'year' : 'years'}` : `${m} ${m === 1 ? 'month' : 'months'}`)
const reviewName = (m: number) => (m >= 12 ? `${m / 12}-year review` : `${m}-month check-in`)

export default function MyMilestones() {
  useJourneys()
  const me = personById(CURRENT_USER_ID)!
  const manager = me.managerId ? personById(me.managerId) : undefined
  const history = useHistoryFor(me.id)
  const celebrations = useTeamMilestones().filter((m) => m.personId === me.id)
  const [evalOpen, setEvalOpen] = useState(false)

  const now = new Date()
  const start = new Date(me.startDate + 'T00:00:00')
  const day = Math.max(1, Math.floor((now.getTime() - start.getTime()) / 86400000) + 1)
  const marks = MARKS.map((m) => ({ m, date: addMonths(me.startDate, m) }))
  const passed = marks.filter((x) => x.date <= now)
  const next = marks.find((x) => x.date > now)
  const current = passed[passed.length - 1] ?? next!
  // A window around today: the last few milestones passed and the next couple coming up.
  const shown = [...passed.slice(-3), ...marks.filter((x) => x.date > now).slice(0, 2)]
  const prevDate = passed.length ? passed[passed.length - 1].date : start
  const pct = next ? Math.min(100, Math.max(0, Math.round(((now.getTime() - prevDate.getTime()) / (next.date.getTime() - prevDate.getTime())) * 100))) : 100

  const j = journeyFor(me.id)
  const step = REVIEW_STEPS[j.step]
  const reports = people.filter((p) => p.managerId === me.id)
  const waitingOnMe = reports.filter((r) => REVIEW_STEPS[journeyFor(r.id).step]?.actor === 'manager')

  const events = [
    ...history.map((h) => ({ date: h.date, title: h.type === 'Hire' ? `Joined as ${h.title}` : h.title || h.type, sub: h.type === 'Hire' ? undefined : h.type, icon: h.type === 'Promotion' ? 'up' : 'flag' })),
    ...celebrations.map((c) => ({ date: c.date, title: c.title, sub: c.type, icon: c.type === 'Award' ? 'trophy' : 'cake' })),
  ].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="my-milestones" />}>
      <div>
        <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>My Milestones</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>Your review journey at Type B, tracked automatically from your start date.</div>
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>Day {day} of your Type B journey</div>
            <div className="serif" style={{ fontSize: 26, letterSpacing: '-0.8px', marginTop: 4 }}>
              {passed.length ? `${markLabel(passed[passed.length - 1].m)} complete` : 'Welcome aboard'}
            </div>
          </div>
          {manager && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--color-text-secondary)' }}>
              <span className="avatar" style={{ width: 24, height: 24, fontSize: 9 }}>{avatarContent(manager)}</span>
              Manager: <b style={{ color: 'var(--color-text-primary)' }}>{manager.name}</b>
            </div>
          )}
        </div>

        <ol className="ms-track">
          {passed.length <= 3 && <li className="done"><span className="ms-dot"><CheckIcon size={11} color="currentColor" /></span><b>Joined</b><span>{fmtDate(me.startDate)}</span></li>}
          {shown.map((x) => {
            const isPassed = x.date <= now
            const isNext = next?.m === x.m
            return (
              <li key={x.m} className={isPassed ? 'done' : isNext ? 'now' : ''}>
                <span className="ms-dot">{isPassed ? <CheckIcon size={11} color="currentColor" /> : null}</span>
                <b>{markLabel(x.m)}</b>
                <span>{x.date.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              </li>
            )
          })}
        </ol>

        {next && (
          <div>
            <div className="hp-meter"><span style={{ width: `${pct}%` }} /></div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 6 }}>{pct}% of the way to your {markLabel(next.m)} milestone</div>
          </div>
        )}
      </div>

      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.5px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>Your next step · {reviewName(current.m)}</div>
            <div style={{ fontSize: 17, fontWeight: 650, marginTop: 4 }}>{j.step >= 7 ? 'All done — milestone completed' : step.todo}</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2 }}>
              {j.step >= 7 ? 'Nice work. Your next review will open at your next anniversary.' : step.actor === 'employee' ? step.desc : step.actor === 'manager' ? `Waiting on ${manager?.name ?? 'your manager'}.` : step.desc}
            </div>
          </div>
          {j.step === 1 && <button className="btn-dark" onClick={() => setEvalOpen(true)}>Fill in self-evaluation</button>}
          {j.step === 6 && (
            <button className="btn-dark" onClick={() => { acknowledgeMilestone(me.id); showToast('Milestone acknowledged', 'success') }}>Acknowledge</button>
          )}
        </div>

        <ol className="ms-steps">
          {REVIEW_STEPS.map((s, i) => {
            const state = i < j.step ? 'done' : i === j.step ? 'now' : ''
            return (
              <li key={s.title} className={state}>
                <span className="ms-step-dot">{i < j.step ? <CheckIcon size={11} color="currentColor" /> : i + 1}</span>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{s.title}</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    {s.desc}
                    {s.actor !== 'system' && state !== 'done' && <span className="role-chip" style={{ marginLeft: 8 }}>{s.actor === 'employee' ? 'You' : 'Manager'}</span>}
                  </div>
                  {j.notes[i] && <div style={{ fontSize: 12, marginTop: 4, fontStyle: 'italic' }}>“{j.notes[i]}”</div>}
                </div>
              </li>
            )
          })}
        </ol>
      </div>

      {waitingOnMe.length > 0 && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>Reviews waiting on you <span className="role-chip" style={{ marginLeft: 6 }}>{waitingOnMe.length}</span></div>
          {waitingOnMe.map((r) => {
            const rs = REVIEW_STEPS[journeyFor(r.id).step]
            const jr = journeyFor(r.id)
            return (
              <div key={r.id} className="ms-report">
                <span className="avatar" style={{ width: 32, height: 32, fontSize: 11 }}>{avatarContent(r)}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{r.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                    {rs.title}{jr.step === 2 && jr.selfEval ? ' — they highlighted: ' + jr.selfEval.wins.slice(0, 70) : ''}
                  </div>
                </div>
                <button className="btn-dark" style={{ fontSize: 12, padding: '6px 12px' }} onClick={() => { advanceAsManager(r.id); showToast(`Recorded for ${r.name}`, 'success') }}>
                  {jr.step === 2 ? 'Mark evaluated' : jr.step === 3 ? 'Record feedback' : jr.step === 4 ? 'Schedule meeting' : 'Record conclusion'}
                </button>
              </div>
            )
          })}
        </div>
      )}

      {events.length > 0 && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 8 }}>Career highlights</div>
          {events.map((e, i) => (
            <div key={i} style={{ display: 'flex', gap: 12, padding: '10px 0', borderTop: i ? '1px solid var(--color-border-default)' : 'none', alignItems: 'center' }}>
              <span style={{ width: 32, height: 32, borderRadius: 9, background: 'var(--brand-soft-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {e.icon === 'up' ? <TrendingUpIcon size={15} color="var(--brand-text)" /> : e.icon === 'trophy' ? <TrophyIcon size={15} color="var(--brand-text)" /> : e.icon === 'cake' ? <CakeIcon size={15} color="var(--brand-text)" /> : <FlagIcon size={15} color="var(--brand-text)" />}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 600 }}>{e.title}</div>
                {e.sub && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{e.sub}</div>}
              </div>
              <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', flexShrink: 0 }}>{fmtDate(e.date)}</div>
            </div>
          ))}
        </div>
      )}

      {evalOpen && <SelfEvalSheet onClose={() => setEvalOpen(false)} personId={me.id} manager={manager?.name} />}
    </AppShell>
  )
}

function SelfEvalSheet({ onClose, personId, manager }: { onClose: () => void; personId: string; manager?: string }) {
  const [wins, setWins] = useState('')
  const [growth, setGrowth] = useState('')
  const [support, setSupport] = useState('')
  const valid = wins.trim().length > 4 && growth.trim().length > 4
  const ta = { height: 'auto', resize: 'vertical' as const, padding: '10px 12px' }
  return (
    <Sheet
      title="Self-evaluation"
      onClose={onClose}
      width={520}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn-dark"
            disabled={!valid}
            onClick={() => {
              submitSelfEvaluation(personId, { wins: wins.trim(), growth: growth.trim(), support: support.trim() })
              showToast(`Submitted${manager ? ` — ${manager} will review it` : ''}`, 'success')
              onClose()
            }}
          >
            Submit
          </button>
        </>
      }
    >
      <Field label="What are you most proud of this year?">
        <textarea className="input" rows={3} style={ta} value={wins} onChange={(e) => setWins(e.target.value)} />
      </Field>
      <Field label="Where do you want to grow?">
        <textarea className="input" rows={3} style={ta} value={growth} onChange={(e) => setGrowth(e.target.value)} />
      </Field>
      <Field label="What support would help (optional)?">
        <textarea className="input" rows={2} style={ta} value={support} onChange={(e) => setSupport(e.target.value)} />
      </Field>
    </Sheet>
  )
}
