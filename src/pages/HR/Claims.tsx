import { useMemo, useRef, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import FilterBar from '../../components/FilterBar'
import EmptyState from '../../components/EmptyState'
import Segmented from '../../components/Segmented'
import DatePicker from '../../components/DatePicker'
import SearchableSelect from '../../components/SearchableSelect'
import { Field, Sheet, Steps, StatStrip, ViewField, fmtDate, fmtUsd } from '../../components/HrParts'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, PlusIcon, DownloadIcon } from '../../components/icons'
import { Can } from '../../components/Guard'
import { CURRENT_USER_ID, personById, usePeople } from '../../data/people'
import { useCan } from '../../data/access'
import { useUrlParam } from '../../lib/useUrlState'
import { showToast } from '../../data/toast'
import {
  BENEFITS,
  CLAIM_STEPS,
  EXPENSE_CATEGORIES,
  addClaim,
  attachReceipt,
  benefitUsed,
  decideClaim,
  markReimbursed,
  useClaims,
  withdrawClaim,
  type Claim,
  type ClaimKind,
  type ClaimStatus,
} from '../../data/claims'

const STATUS_BADGE: Record<ClaimStatus, string> = {
  'Awaiting decision': 'b-ember',
  'Awaiting receipt': 'b-neutral',
  'Queued for payroll': 'b-neutral',
  Reimbursed: 'b-pine',
  Rejected: 'b-danger',
}

const COPY: Record<ClaimKind, { title: string; sub: string; noun: string; cta: string; side: 'benefits' | 'expenses'; categoryLabel: string }> = {
  benefit: { title: 'Benefits', sub: 'Your yearly allowances. Claim against one and it is reimbursed with your next payslip.', noun: 'claim', cta: 'New claim', side: 'benefits', categoryLabel: 'Benefit' },
  expense: { title: 'Expenses', sub: 'Spent your own money on work? Log it with the receipt and get it back with your next payslip.', noun: 'expense', cta: 'Log expense', side: 'expenses', categoryLabel: 'Category' },
}

export default function Claims({ kind }: { kind: ClaimKind }) {
  const copy = COPY[kind]
  usePeople()
  const all = useClaims()
  const canReview = useCan('hr.finance')
  const [view, setView] = useUrlParam<'mine' | 'all'>('view', 'mine')
  const [status, setStatus] = useUrlParam('status', 'All')
  const [category, setCategory] = useUrlParam('category', 'All')
  const [search, setSearch] = useState('')
  const [composing, setComposing] = useState<{ category?: string } | null>(null)
  const [viewingId, setViewingId] = useState<string | null>(null)

  const ofKind = useMemo(() => all.filter((c) => c.kind === kind), [all, kind])
  const scope = view === 'all' && canReview ? ofKind : ofKind.filter((c) => c.personId === CURRENT_USER_ID)
  const mine = ofKind.filter((c) => c.personId === CURRENT_USER_ID)

  const categories = kind === 'benefit' ? BENEFITS.map((b) => b.key) : EXPENSE_CATEGORIES
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return scope
      .filter((c) => (status === 'All' || c.status === status) && (category === 'All' || c.category === category))
      .filter((c) => !q || c.description.toLowerCase().includes(q) || (personById(c.personId)?.name ?? '').toLowerCase().includes(q))
      .sort((a, b) => b.raised.localeCompare(a.raised))
  }, [scope, status, category, search])

  const sum = (s: ClaimStatus) => scope.filter((c) => c.status === s)
  const total = scope.filter((c) => c.status !== 'Rejected').reduce((n, c) => n + c.amount, 0)
  const viewing = viewingId ? all.find((c) => c.id === viewingId) ?? null : null

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active={copy.side} />}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>{copy.title}</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 560 }}>{copy.sub}</div>
        </div>
        <button className="btn-dark" onClick={() => setComposing({})}>
          <PlusIcon size={14} color="currentColor" /> {copy.cta}
        </button>
      </div>

      {kind === 'benefit' && (
        <div className="hp-allow">
          {BENEFITS.map((b) => {
            const used = benefitUsed(all, CURRENT_USER_ID, b.key)
            const left = Math.max(b.annual - used, 0)
            const pct = Math.min(100, Math.round((used / b.annual) * 100))
            return (
              <button key={b.key} className="hp-allow-card" onClick={() => setComposing({ category: b.key })} aria-label={`Claim ${b.label}`}>
                <div style={{ fontSize: 13, fontWeight: 700 }}>{b.label}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.4, minHeight: 34 }}>{b.desc}</div>
                <div className={`hp-meter${pct >= 90 ? ' warn' : ''}`}><span style={{ width: `${pct}%` }} /></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                  <span style={{ fontWeight: 700 }}>{fmtUsd(left)} left</span>
                  <span style={{ color: 'var(--color-text-tertiary)' }}>of {fmtUsd(b.annual)}</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      <StatStrip
        items={[
          { label: kind === 'benefit' ? 'Claimed' : 'Logged', value: fmtUsd(total), sub: `${scope.length} ${copy.noun}${scope.length === 1 ? '' : 's'}` },
          { label: 'Awaiting decision', value: sum('Awaiting decision').length, sub: 'with an approver' },
          { label: 'Awaiting receipt', value: sum('Awaiting receipt').length, sub: 'approved, not yet paid' },
          { label: 'Queued for payroll', value: sum('Queued for payroll').length, sub: 'paying with the next run' },
          { label: 'Reimbursed', value: fmtUsd(sum('Reimbursed').reduce((n, c) => n + c.amount, 0)), sub: `${sum('Reimbursed').length} ${copy.noun}${sum('Reimbursed').length === 1 ? '' : 's'}` },
        ]}
      />

      {canReview && (
        <Segmented ariaLabel="Whose claims" value={view} onChange={(v) => setView(v as 'mine' | 'all')} options={[{ value: 'mine', label: `My ${copy.noun}s` }, { value: 'all', label: `All ${copy.noun}s`, count: ofKind.length }]} />
      )}

      <FilterBar
        search={{ value: search, onChange: setSearch, placeholder: view === 'all' ? 'Search by person or description' : 'Search description' }}
        filters={[
          { key: 'status', label: 'Status', options: [{ value: 'All', label: 'All' }, ...(['Awaiting decision', 'Awaiting receipt', 'Queued for payroll', 'Reimbursed', 'Rejected'] as const).map((s) => ({ value: s, label: s }))], value: status, defaultValue: 'All', onChange: setStatus },
          { key: 'category', label: copy.categoryLabel, options: [{ value: 'All', label: 'All' }, ...categories.map((c) => ({ value: c, label: c }))], value: category, defaultValue: 'All', onChange: setCategory },
        ]}
        count={`${filtered.length} ${copy.noun}${filtered.length === 1 ? '' : 's'}`}
      />

      {filtered.length === 0 ? (
        mine.length === 0 && view === 'mine' ? (
          <EmptyState title={`Nothing ${kind === 'benefit' ? 'claimed' : 'logged'} yet`} body={`Raise a ${copy.noun} and it will appear here with its progress.`} />
        ) : (
          <EmptyState title={`No ${copy.noun}s match`} body="Try a different search or filter." />
        )
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="rt">
            <thead>
              <tr>
                <th className="th2" style={{ width: 44 }} />
                {view === 'all' && <th className="th2">Person</th>}
                <th className="th2">Raised</th>
                <th className="th2">{copy.categoryLabel}</th>
                <th className="th2">Description</th>
                <th className="th2">Amount</th>
                <th className="th2">Status</th>
                <th className="th2">Receipts</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => {
                const person = personById(c.personId)
                return (
                  <tr key={c.id}>
                    <td className="td2" data-actions>
                      <button className="row-action-btn" onClick={() => setViewingId(c.id)} aria-label={`View ${c.description}`} title="View">
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                    </td>
                    {view === 'all' && (
                      <td className="td2" data-meta data-label="Person">
                        {person && (
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span className="avatar" style={{ width: 22, height: 22, fontSize: 9 }}>{avatarContent(person)}</span>
                            {person.name}
                          </span>
                        )}
                      </td>
                    )}
                    <td className="td2" data-meta data-label="Raised">{fmtDate(c.raised)}</td>
                    <td className="td2" data-meta data-label={copy.categoryLabel}>{c.category}</td>
                    <td className="td2" data-primary>{c.description}</td>
                    <td className="td2 mono" data-meta data-label="Amount">{fmtUsd(c.amount)}</td>
                    <td className="td2" data-status><span className={`badge ${STATUS_BADGE[c.status]}`}>{c.status}</span></td>
                    <td className="td2" data-meta data-label="Receipts">{c.attachments.length ? `${c.attachments.length} file${c.attachments.length === 1 ? '' : 's'}` : '—'}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {composing && <ComposeSheet kind={kind} initialCategory={composing.category} onClose={() => setComposing(null)} claims={all} />}
      {viewing && <DetailSheet claim={viewing} kind={kind} onClose={() => setViewingId(null)} />}
    </AppShell>
  )
}

function ComposeSheet({ kind, initialCategory, onClose, claims }: { kind: ClaimKind; initialCategory?: string; onClose: () => void; claims: Claim[] }) {
  const copy = COPY[kind]
  const categories = kind === 'benefit' ? BENEFITS.map((b) => b.key) : EXPENSE_CATEGORIES
  const [category, setCategory] = useState(initialCategory ?? categories[0])
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [files, setFiles] = useState<string[]>([])
  const fileRef = useRef<HTMLInputElement>(null)

  const benefit = kind === 'benefit' ? BENEFITS.find((b) => b.key === category) : undefined
  const left = benefit ? Math.max(benefit.annual - benefitUsed(claims, CURRENT_USER_ID, category), 0) : null
  const value = Number(amount)
  const over = left !== null && value > left
  const valid = description.trim().length > 2 && value > 0 && !over

  function submit() {
    addClaim({ kind, category, description: description.trim(), amount: Math.round(value * 100) / 100, attachments: files, raised: date })
    showToast(`${kind === 'benefit' ? 'Claim' : 'Expense'} submitted${files.length ? '' : ' — add the receipt to speed it up'}`, 'success')
    onClose()
  }

  return (
    <Sheet
      title={kind === 'benefit' ? 'New benefit claim' : 'Log an expense'}
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!valid} onClick={submit}>Submit</button>
        </>
      }
    >
      <Field label={copy.categoryLabel}>
        <SearchableSelect value={category} onChange={setCategory} options={categories.map((c) => ({ value: c, label: c }))} ariaLabel={copy.categoryLabel} />
      </Field>
      <Field label="What was it for?">
        <input className="input" placeholder={kind === 'benefit' ? 'e.g. Online course, gym month' : 'e.g. Client visit — train tickets'} value={description} onChange={(e) => setDescription(e.target.value)} />
      </Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}>
          <Field label="Amount (USD)" hint={left !== null ? <span style={over ? { color: 'var(--danger-fg)' } : undefined}>{over ? `Over your allowance — ${fmtUsd(left)} left this year` : `${fmtUsd(left)} left this year`}</span> : undefined}>
            <input className="input" inputMode="decimal" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} />
          </Field>
        </div>
        <div style={{ flex: 1 }}>
          <Field label="Date">
            <DatePicker value={date} onChange={setDate} max={new Date().toISOString().slice(0, 10)} />
          </Field>
        </div>
      </div>
      <Field label="Receipt" hint="Optional now — approval waits for it before payroll pays out.">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button type="button" className="btn-outline" onClick={() => fileRef.current?.click()}>
            <DownloadIcon size={14} color="currentColor" /> Attach file
          </button>
          {files.map((f) => (
            <span key={f} className="hp-file">{f}</span>
          ))}
          <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) setFiles((p) => [...p, f.name]); e.target.value = '' }} />
        </div>
      </Field>
    </Sheet>
  )
}

function DetailSheet({ claim, kind, onClose }: { claim: Claim; kind: ClaimKind; onClose: () => void }) {
  const person = personById(claim.personId)
  const mine = claim.personId === CURRENT_USER_ID
  const fileRef = useRef<HTMLInputElement>(null)
  const rejected = claim.status === 'Rejected'
  const current = rejected ? 0 : CLAIM_STEPS.indexOf(claim.status)
  return (
    <Sheet title={kind === 'benefit' ? 'Benefit claim' : 'Expense'} onClose={onClose} width={480}>
      <Steps steps={rejected ? ['Awaiting decision', 'Rejected'] : CLAIM_STEPS} current={rejected ? 1 : current} failed={rejected} />
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
        <div style={{ fontSize: 15, fontWeight: 600 }}>{claim.description}</div>
        <div className="mono" style={{ fontSize: 20, fontWeight: 500 }}>{fmtUsd(claim.amount)}</div>
      </div>
      {rejected && claim.decisionNote && (
        <div style={{ fontSize: 13, background: 'var(--danger-bg)', color: 'var(--danger-fg)', padding: '10px 12px', borderRadius: 10 }}>{claim.decisionNote}</div>
      )}
      {claim.status === 'Awaiting receipt' && mine && (
        <div style={{ fontSize: 13, background: 'var(--color-background-muted)', padding: '10px 12px', borderRadius: 10 }}>Approved — attach your receipt so payroll can pay it.</div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <ViewField label="Person" value={person?.name ?? '—'} />
        <ViewField label={kind === 'benefit' ? 'Benefit' : 'Category'} value={claim.category} />
        <ViewField label="Raised" value={fmtDate(claim.raised)} />
        <ViewField label="Status" value={<span className={`badge ${STATUS_BADGE[claim.status]}`}>{claim.status}</span>} />
      </div>
      <div>
        <div className="field-label">Receipts</div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          {claim.attachments.length === 0 && <span style={{ fontSize: 13, color: 'var(--color-text-tertiary)' }}>None attached</span>}
          {claim.attachments.map((f) => (
            <span key={f} className="hp-file">{f}</span>
          ))}
          {mine && claim.status !== 'Reimbursed' && claim.status !== 'Rejected' && (
            <>
              <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => fileRef.current?.click()}>Add receipt</button>
              <input ref={fileRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={(e) => { const f = e.target.files?.[0]; if (f) attachReceipt(claim.id, f.name); e.target.value = '' }} />
            </>
          )}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {mine && claim.status === 'Awaiting decision' && (
          <button className="btn-outline" onClick={() => { withdrawClaim(claim.id); showToast('Withdrawn', 'success'); onClose() }}>Withdraw</button>
        )}
        <Can cap="hr.finance">
          {claim.status === 'Awaiting decision' && (
            <>
              <button className="btn-outline" onClick={() => { decideClaim(claim.id, false); onClose() }}>Reject</button>
              <button className="btn-dark" onClick={() => { decideClaim(claim.id, true); onClose() }}>Approve</button>
            </>
          )}
          {claim.status === 'Queued for payroll' && <button className="btn-dark" onClick={() => { markReimbursed(claim.id); onClose() }}>Mark reimbursed</button>}
        </Can>
      </div>
    </Sheet>
  )
}
