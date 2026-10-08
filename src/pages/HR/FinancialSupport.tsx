import { useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import EmptyState from '../../components/EmptyState'
import { Field, Sheet, StatStrip, Steps, fmtDate, fmtUsd } from '../../components/HrParts'
import { IdBadgeIcon, PlusIcon, LockIcon } from '../../components/icons'
import { CURRENT_USER_ID } from '../../data/people'
import { showToast } from '../../data/toast'
import { addFinanceSupportRequest, useFinanceSupportRequests, type SupportRequest, type SupportStatus, type SupportType } from '../../data/financeSupport'

interface TypeDef {
  type: SupportType
  desc: string
  max: number
  terms: number[]
  decided: string
}

const TYPES: TypeDef[] = [
  { type: 'Salary Advance', desc: 'A portion of pay early, taken back over the next few payslips.', max: 1500, terms: [1, 2, 3], decided: 'Usually within 2 working days' },
  { type: 'Emergency Loan', desc: 'For urgent, unexpected costs such as repairs or travel.', max: 2000, terms: [3, 6, 9, 12], decided: 'Usually within 3 working days' },
  { type: 'Medical Assistance', desc: 'Help with medical or dental costs for you or family.', max: 1500, terms: [3, 4, 6], decided: 'Fast-tracked — usually 1 working day' },
  { type: 'Education Support', desc: 'Courses and certifications that are not covered by your benefits.', max: 1000, terms: [3, 6], decided: 'Usually within 5 working days' },
]

const BADGE: Record<SupportStatus, string> = { Pending: 'b-ember', Approved: 'b-neutral', Rejected: 'b-danger', Disbursed: 'b-pine' }
const FLOW: SupportStatus[] = ['Pending', 'Approved', 'Disbursed']

export default function FinancialSupport() {
  const all = useFinanceSupportRequests()
  const mine = all.filter((r) => r.personId === CURRENT_USER_ID).sort((a, b) => b.requestedDate.localeCompare(a.requestedDate))
  const [composing, setComposing] = useState<SupportType | null | false>(false)

  const open = mine.filter((r) => r.status === 'Pending' || r.status === 'Approved')
  const received = mine.filter((r) => r.status === 'Disbursed')
  const monthly = received.reduce((n, r) => n + (r.repaymentMonths ? r.amount / r.repaymentMonths : 0), 0)

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="financial-support" />}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Financial Support</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 560 }}>Help when you need it. Requests are private — only HR and Finance can see them.</div>
        </div>
        <button className="btn-dark" onClick={() => setComposing(null)}>
          <PlusIcon size={14} color="currentColor" /> Request support
        </button>
      </div>

      <StatStrip
        items={[
          { label: 'Open requests', value: open.length, sub: open.length ? 'waiting on a decision' : 'nothing pending' },
          { label: 'Received', value: fmtUsd(received.reduce((n, r) => n + r.amount, 0)), sub: `${received.length} disbursed` },
          { label: 'Repaid per month', value: fmtUsd(Math.round(monthly)), sub: 'taken from your payslip' },
        ]}
      />

      <div>
        <div className="pol-h" style={{ marginBottom: 10 }}>What you can ask for</div>
        <div className="hp-allow">
          {TYPES.map((t) => (
            <button key={t.type} className="hp-allow-card" onClick={() => setComposing(t.type)}>
              <div style={{ fontSize: 13, fontWeight: 700 }}>{t.type}</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.4, minHeight: 50 }}>{t.desc}</div>
              <div style={{ fontSize: 12, display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700 }}>Up to {fmtUsd(t.max)}</span>
                <span style={{ color: 'var(--color-text-tertiary)' }}>{t.terms[t.terms.length - 1]} mo max</span>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="pol-h" style={{ marginBottom: 10 }}>Your requests</div>
        {mine.length === 0 ? (
          <EmptyState title="No requests yet" body="If you need help, choose a type above — it stays between you, HR and Finance." />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {mine.map((r) => (
              <RequestCard key={r.id} r={r} />
            ))}
          </div>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--color-text-tertiary)' }}>
        <LockIcon size={13} color="currentColor" /> Confidential. Repayments come out of your payslip over the term you choose.
      </div>

      {composing !== false && <ComposeSheet initial={composing} onClose={() => setComposing(false)} />}
    </AppShell>
  )
}

function RequestCard({ r }: { r: SupportRequest }) {
  const rejected = r.status === 'Rejected'
  const idx = rejected ? 1 : FLOW.indexOf(r.status)
  return (
    <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 14, fontWeight: 700 }}>{r.type}</span>
            <span className={`badge ${BADGE[r.status]}`}>{r.status}</span>
          </div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 4 }}>{r.reason}</div>
        </div>
        <div style={{ textAlign: 'right', flexShrink: 0 }}>
          <div className="mono" style={{ fontSize: 18, fontWeight: 500 }}>{fmtUsd(r.amount)}</div>
          <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{fmtDate(r.requestedDate)}</div>
        </div>
      </div>
      <Steps steps={rejected ? ['Pending', 'Rejected'] : FLOW} current={idx} failed={rejected} />
      {r.repaymentMonths && !rejected && (
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
          Repaid over {r.repaymentMonths} months · about {fmtUsd(Math.round((r.amount / r.repaymentMonths) * 100) / 100)} a month
        </div>
      )}
    </div>
  )
}

function ComposeSheet({ initial, onClose }: { initial: SupportType | null; onClose: () => void }) {
  const [type, setType] = useState<SupportType>(initial ?? 'Salary Advance')
  const def = TYPES.find((t) => t.type === type)!
  const [amount, setAmount] = useState('')
  const [months, setMonths] = useState(def.terms[0])
  const [reason, setReason] = useState('')
  const value = Number(amount)
  const over = value > def.max
  const valid = value > 0 && !over && reason.trim().length > 4

  function pick(t: SupportType) {
    setType(t)
    const d = TYPES.find((x) => x.type === t)!
    if (!d.terms.includes(months)) setMonths(d.terms[0])
  }

  return (
    <Sheet
      title="Request support"
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn-dark"
            disabled={!valid}
            onClick={() => {
              addFinanceSupportRequest({ personId: CURRENT_USER_ID, type, amount: value, reason: reason.trim(), repaymentMonths: months })
              showToast('Request sent — HR will be in touch', 'success')
              onClose()
            }}
          >
            Send request
          </button>
        </>
      }
    >
      <Field label="Type">
        <div className="hp-chips">
          {TYPES.map((t) => (
            <button key={t.type} type="button" className={`hp-chip${t.type === type ? ' on' : ''}`} onClick={() => pick(t.type)}>{t.type}</button>
          ))}
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 8 }}>{def.decided}</div>
      </Field>
      <Field label="Amount (USD)" hint={<span style={over ? { color: 'var(--danger-fg)' } : undefined}>{over ? `The most for this type is ${fmtUsd(def.max)}` : `Up to ${fmtUsd(def.max)}`}</span>}>
        <input className="input" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
      </Field>
      <Field label="Repay over" hint={value > 0 && !over ? `About ${fmtUsd(Math.round((value / months) * 100) / 100)} a month from your payslip` : undefined}>
        <div className="hp-chips">
          {def.terms.map((m) => (
            <button key={m} type="button" className={`hp-chip${m === months ? ' on' : ''}`} onClick={() => setMonths(m)}>{m} {m === 1 ? 'month' : 'months'}</button>
          ))}
        </div>
      </Field>
      <Field label="Why do you need it?">
        <textarea className="input" rows={3} style={{ height: 'auto', resize: 'vertical', padding: '10px 12px' }} placeholder="A short note helps HR decide quickly" value={reason} onChange={(e) => setReason(e.target.value)} />
      </Field>
    </Sheet>
  )
}
