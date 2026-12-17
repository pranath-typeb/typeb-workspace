import { useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import EmptyState from '../../components/EmptyState'
import SearchableSelect from '../../components/SearchableSelect'
import { Field, Sheet, StatStrip, Steps, fmtDate, fmtUsd } from '../../components/HrParts'
import { IdBadgeIcon, PlusIcon } from '../../components/icons'
import { CURRENT_USER_ID, type Department } from '../../data/people'
import { showToast } from '../../data/toast'
import { addReferral, useReferrals, type Referral, type ReferralStatus } from '../../data/referrals'

const FLOW: ReferralStatus[] = ['Submitted', 'Interviewing', 'Hired']
const DEPARTMENTS: Department[] = ['Technology', 'Growth', 'Strategy', 'Operations', 'People']
const BADGE: Record<ReferralStatus, string> = { Submitted: 'b-neutral', Interviewing: 'b-ember', Hired: 'b-pine', Rejected: 'b-danger' }

export default function MyReferrals() {
  const all = useReferrals()
  const mine = all.filter((r) => r.referredBy === CURRENT_USER_ID).sort((a, b) => b.submittedDate.localeCompare(a.submittedDate))
  const [composing, setComposing] = useState(false)

  const hired = mine.filter((r) => r.status === 'Hired')
  const inProgress = mine.filter((r) => r.status === 'Submitted' || r.status === 'Interviewing')
  const earned = hired.reduce((n, r) => n + r.rewardAmount, 0)
  const paid = hired.filter((r) => r.rewardPaid).reduce((n, r) => n + r.rewardAmount, 0)

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="my-referrals" />}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>My Referrals</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 560 }}>Know someone great? Refer them. If they are hired, you earn a bonus — paid with your next payslip, no forms and no chasing finance.</div>
        </div>
        <button className="btn-dark" onClick={() => setComposing(true)}>
          <PlusIcon size={14} color="currentColor" /> Refer someone
        </button>
      </div>

      <StatStrip
        items={[
          { label: 'Referred', value: mine.length, sub: 'people so far' },
          { label: 'In progress', value: inProgress.length, sub: 'being considered' },
          { label: 'Hired', value: hired.length, sub: 'joined Type B' },
          { label: 'Bonus earned', value: fmtUsd(earned), sub: `${fmtUsd(paid)} paid` },
        ]}
      />

      <div className="card" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
        {[
          ['1', 'Refer', 'Send us their name and the role you have in mind.'],
          ['2', 'We interview', 'You can follow every stage here.'],
          ['3', 'Bonus in your payslip', 'Once they are hired, finance confirms and it is paid with your next payslip.'],
        ].map(([n, t, d]) => (
          <div key={n} style={{ flex: '1 1 180px', display: 'flex', gap: 12 }}>
            <span className="hp-step-dot" style={{ flexShrink: 0, background: 'var(--color-background-inverse)', color: 'var(--color-text-inverse)' }}>{n}</span>
            <div>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{t}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{d}</div>
            </div>
          </div>
        ))}
      </div>

      <div>
        <div className="pol-h" style={{ marginBottom: 10 }}>Your referrals</div>
        {mine.length === 0 ? (
          <EmptyState title="You have not referred anyone yet" body="Your first referral takes a minute — just a name and a role." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mine.map((r) => (
              <ReferralCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </div>

      {composing && <ComposeSheet onClose={() => setComposing(false)} />}
    </AppShell>
  )
}

function ReferralCard({ r }: { r: Referral }) {
  const rejected = r.status === 'Rejected'
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{r.candidateName}</span>
            <span className={`badge ${BADGE[r.status]}`}>{r.status}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{r.role} · {r.department} · referred {fmtDate(r.submittedDate)}</div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="mono" style={{ fontSize: 16, fontWeight: 500, opacity: r.status === 'Hired' ? 1 : 0.5 }}>{fmtUsd(r.rewardAmount)}</div>
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{r.status === 'Hired' ? (r.rewardPaid ? 'paid' : 'with next payslip') : 'if hired'}</div>
        </div>
      </div>
      <Steps steps={rejected ? ['Submitted', 'Not progressed'] : FLOW} current={rejected ? 1 : FLOW.indexOf(r.status) + (r.status === 'Hired' ? 1 : 0)} failed={rejected} />
    </div>
  )
}

function ComposeSheet({ onClose }: { onClose: () => void }) {
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [dept, setDept] = useState<Department>('Technology')
  const valid = name.trim().length > 1 && role.trim().length > 1
  return (
    <Sheet
      title="Refer someone"
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn-dark"
            disabled={!valid}
            onClick={() => {
              addReferral({ candidateName: name.trim(), role: role.trim(), department: dept, referredBy: CURRENT_USER_ID })
              showToast(`Thanks — ${name.trim()} has been referred`, 'success')
              onClose()
            }}
          >
            Submit referral
          </button>
        </>
      }
    >
      <Field label="Their name">
        <input className="input" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Role you have in mind">
        <input className="input" placeholder="e.g. Senior Backend Engineer" value={role} onChange={(e) => setRole(e.target.value)} />
      </Field>
      <Field label="Team">
        <SearchableSelect value={dept} onChange={(v) => setDept(v as Department)} options={DEPARTMENTS.map((d) => ({ value: d, label: d }))} ariaLabel="Team" />
      </Field>
    </Sheet>
  )
}
