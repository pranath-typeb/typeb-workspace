import { useMemo, useState } from 'react'
import HubShell from '../../components/HubShell'
import EmptyState from '../../components/EmptyState'
import Segmented from '../../components/Segmented'
import FilterBar from '../../components/FilterBar'
import { Field, Sheet, fmtDate } from '../../components/HrParts'
import { LockIcon } from '../../components/icons'
import { CURRENT_USER_ID, personById } from '../../data/people'
import { useUrlParam } from '../../lib/useUrlState'
import { showToast } from '../../data/toast'
import { requestAccess, useHub, type AccessStatus, type SharedTool } from '../../data/hub'

const BADGE: Record<AccessStatus, string> = { Pending: 'b-ember', Approved: 'b-pine', Rejected: 'b-danger' }

export default function SharedAccess() {
  const { tools, requests } = useHub()
  const [tab, setTab] = useUrlParam<'catalogue' | 'requests'>('tab', 'catalogue')
  const [search, setSearch] = useState('')
  const [asking, setAsking] = useState<SharedTool | null>(null)

  const mine = requests.filter((r) => r.personId === CURRENT_USER_ID)
  const catalogue = useMemo(() => {
    const q = search.trim().toLowerCase()
    return tools.filter((t) => t.status === 'Published' && (!q || `${t.name} ${t.summary} ${t.department}`.toLowerCase().includes(q)))
  }, [tools, search])
  const statusFor = (toolId: string) => mine.find((r) => r.toolId === toolId && r.status !== 'Rejected')?.status

  return (
    <HubShell active="access">
      <div>
        <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Shared access</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 620 }}>The team seats the company pays for, and how to get one. Hub never holds the login itself — approval points you at where the real credential lives.</div>
      </div>

      <div className="card" style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
        <span className="ep-icon-btn" style={{ flexShrink: 0 }}><LockIcon size={16} color="currentColor" /></span>
        <div>
          <div style={{ fontSize: 14, fontWeight: 650 }}>No passwords live here</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>Hub holds what a tool is, who owns it, and how to get in — never the credential itself. Approving a request points you at the vault entry or the IT process that does hold it, so a seat can always be traced and taken back.</div>
        </div>
      </div>

      <Segmented ariaLabel="Shared access view" value={tab} onChange={(v) => setTab(v as 'catalogue' | 'requests')} options={[{ value: 'catalogue', label: 'Catalogue' }, { value: 'requests', label: 'My requests', count: mine.length }]} />

      {tab === 'catalogue' ? (
        <>
          <FilterBar search={{ value: search, onChange: setSearch, placeholder: 'Search tools' }} count={`${catalogue.length} tool${catalogue.length === 1 ? '' : 's'}`} />
          {catalogue.length === 0 ? (
            <EmptyState title="No tools match that search" />
          ) : (
            <div className="hub-grid">
              {catalogue.map((t) => {
                const st = statusFor(t.id)
                const full = t.seatsUsed >= t.seats
                const pct = Math.round((t.seatsUsed / t.seats) * 100)
                const approved = st === 'Approved'
                return (
                  <div key={t.id} className="hub-card">
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge b-neutral">{t.department}</span>
                      {st && <span className={`badge ${BADGE[st]}`}>{st === 'Approved' ? 'You have access' : 'Requested'}</span>}
                    </div>
                    <div className="hub-card-title">{t.name}</div>
                    <div className="hub-card-sum">{t.summary}</div>
                    <div>
                      <div className={`hp-meter${pct >= 90 ? ' warn' : ''}`}><span style={{ width: `${pct}%` }} /></div>
                      <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 4 }}>{t.seats - t.seatsUsed} of {t.seats} seats free</div>
                    </div>
                    {approved ? (
                      <div style={{ fontSize: 12, background: 'var(--color-background-muted)', padding: '8px 10px', borderRadius: 8 }}><b>How to get in:</b> {t.howToGetIn}</div>
                    ) : (
                      <button className="btn-dark" disabled={!!st || full} onClick={() => setAsking(t)}>{st ? 'Request pending' : full ? 'No seats free' : 'Request access'}</button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </>
      ) : mine.length === 0 ? (
        <EmptyState title="No requests yet" body="Find a tool in the catalogue and request a seat." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {mine.map((r) => {
            const tool = tools.find((t) => t.id === r.toolId)
            return (
              <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 14, fontWeight: 650 }}>{tool?.name ?? 'Removed tool'}</span>
                  <span className={`badge ${BADGE[r.status]}`}>{r.status}</span>
                </div>
                <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{r.reason}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>Requested {fmtDate(r.raised)}{r.decidedBy ? ` · decided by ${personById(r.decidedBy)?.name ?? 'an approver'}` : ''}</div>
                {r.status === 'Approved' && tool && <div style={{ fontSize: 12, background: 'var(--color-background-muted)', padding: '8px 10px', borderRadius: 8 }}><b>How to get in:</b> {tool.howToGetIn}</div>}
                {r.status === 'Rejected' && r.note && <div style={{ fontSize: 12, color: 'var(--danger-fg)' }}>{r.note}</div>}
              </div>
            )
          })}
        </div>
      )}

      {asking && <RequestSheet tool={asking} onClose={() => setAsking(null)} />}
    </HubShell>
  )
}

function RequestSheet({ tool, onClose }: { tool: SharedTool; onClose: () => void }) {
  const [reason, setReason] = useState('')
  return (
    <Sheet
      title={`Request ${tool.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={reason.trim().length < 5} onClick={() => { requestAccess(tool.id, reason.trim()); showToast('Request sent to the approver', 'success'); onClose() }}>Send request</button>
        </>
      }
    >
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{tool.approvers.map((a) => personById(a)?.name).filter(Boolean).join(', ') || 'The owner'} will review it.</div>
      <Field label="Why do you need it?"><textarea className="input" rows={3} style={{ height: 'auto', padding: '10px 12px', resize: 'vertical' }} placeholder="A line of context helps the approver decide" value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
    </Sheet>
  )
}
