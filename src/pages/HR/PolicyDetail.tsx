import { Link, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import Breadcrumb from '../../components/Breadcrumb'
import EmptyState from '../../components/EmptyState'
import { IdBadgeIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon } from '../../components/icons'
import { CURRENT_USER_ID, people } from '../../data/people'
import { usePolicies, acknowledgePolicy } from '../../data/policies'
import { fmtPolicyDate } from './Policies'
import { policyContent } from '../../data/policyContent'
import { PTO_TOTAL_ACCRUED, PTO_TOTAL_USED, leaveCycleFor, useLeaveRequests } from '../../data/leave'

function Rail({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="pol-rail-card">
      <div className="pol-rail-h">{title}</div>
      {children}
    </section>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="pol-kv">
      <span>{k}</span>
      <b>{v}</b>
    </div>
  )
}

export default function PolicyDetail() {
  const { policyId } = useParams()
  const leaveRequests = useLeaveRequests()
  const navigate = useNavigate()
  const all = usePolicies()
  const published = all.filter((p) => p.status === 'Published')
  const policy = all.find((p) => p.id === policyId)
  const shell = (children: React.ReactNode) => (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="policies" />}>
      {children}
    </AppShell>
  )
  if (!policy || policy.status !== 'Published') {
    return shell(<><Breadcrumb items={[{ label: 'Policies', to: '/hr/policies' }, { label: 'Not found' }]} /><EmptyState title="Policy not found" body="It may have been archived or unpublished." /></>)
  }

  const done = policy.acknowledgedBy.includes(CURRENT_USER_ID)
  const owner = people.find((p) => p.id === policy.ownerId)
  const idx = published.findIndex((p) => p.id === policy.id)
  const prev = published[idx - 1]
  const next = published[idx + 1]
  // After acknowledging, move on to the next policy that still needs it, or back to the list.
  const nextPending = [...published.slice(idx + 1), ...published.slice(0, idx)].find((p) => !p.acknowledgedBy.includes(CURRENT_USER_ID))

  const content = policyContent[policy.id]
  const me = people.find((p) => p.id === CURRENT_USER_ID)
  const everyone = people.filter((p) => !p.payrollExcluded)
  const ackPeople = everyone.filter((p) => policy.acknowledgedBy.includes(p.id))
  const waiting = everyone.length - ackPeople.length
  const ackPct = everyone.length ? Math.round((ackPeople.length / everyone.length) * 100) : 0
  const words = (policy.body + ' ' + (content?.sections.map((x) => `${x.body ?? ''} ${(x.bullets ?? []).join(' ')}`).join(' ') ?? '')).split(/\s+/).length
  const readMins = Math.max(1, Math.round(words / 200))
  const pendingDays = leaveRequests.filter((r) => r.requestedBy === me?.name && r.status === 'Pending').reduce((sum, r) => sum + r.days, 0)
  const cycle = me ? leaveCycleFor(me.startDate) : null

  return shell(
    <>
      <Breadcrumb items={[{ label: 'Policies', to: '/hr/policies' }, { label: policy.title }]} />
      <div className="pol-layout">
      <article className="pol-doc">
        <header>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="badge b-neutral">{policy.category}</span>
            <span className="badge b-neutral mono">{policy.version}</span>
            <span className={`badge ${done ? 'b-pine' : 'b-amber'}`}>{done ? 'Acknowledged' : 'Needs your acknowledgement'}</span>
          </div>
          <h1 className="serif pol-doc-title">{policy.title}</h1>
          <div className="pol-doc-meta">
            Updated {fmtPolicyDate(policy.lastUpdated)}{owner ? ` · Owner: ${owner.name}` : ''} · {readMins} min read
          </div>
        </header>
        <div className="pol-doc-body pol-lead">{policy.body}</div>
        {content?.sections.map((sec) => (
          <section key={sec.heading} className="pol-sec">
            <h2>{sec.heading}</h2>
            {sec.body && <p>{sec.body}</p>}
            {sec.bullets && (
              <ul>
                {sec.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
          </section>
        ))}

        <div className="pol-ack">
          {done ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--color-text-primary)', fontSize: 14, fontWeight: 600 }}>
              <CheckCircleIcon size={18} color="var(--brand-mid)" /> You've acknowledged this policy
            </div>
          ) : (
            <>
              <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', flex: 1, minWidth: 180 }}>By acknowledging, you confirm you've read and understood this policy ({policy.version}).</div>
              <button
                className="btn-dark"
                onClick={() => {
                  acknowledgePolicy(policy.id)
                  navigate(nextPending ? `/hr/policies/${nextPending.id}` : '/hr/policies')
                }}
              >
                {nextPending ? 'Acknowledge & next' : 'Acknowledge'}
              </button>
            </>
          )}
        </div>

        <nav className="pol-pager" aria-label="Other policies">
          {prev ? <Link to={`/hr/policies/${prev.id}`}><ChevronLeftIcon size={12} /> <span>{prev.title}</span></Link> : <span />}
          {next ? <Link to={`/hr/policies/${next.id}`}><span>{next.title}</span> <ChevronRightIcon size={12} /></Link> : <span />}
        </nav>
      </article>

      <aside className="pol-rail">
        {content && content.highlights.length > 0 && (
          <Rail title="At a glance">
            {content.highlights.map((h) => (
              <Row key={h.label} k={h.label} v={h.value} />
            ))}
          </Rail>
        )}
        {content?.live === 'leave' && (
          <Rail title="Your numbers">
            <Row k="Accrued this cycle" v={`${PTO_TOTAL_ACCRUED}d`} />
            <Row k="Taken" v={`${PTO_TOTAL_USED}d`} />
            <Row k="Pending approval" v={`${pendingDays}d`} />
            <Row k="Available" v={`${Math.max(PTO_TOTAL_ACCRUED - PTO_TOTAL_USED - pendingDays, 0)}d`} />
            {cycle && <Row k="Cycle ends" v={cycle.end.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} />}
          </Rail>
        )}
        {content?.live === 'remote' && me && (
          <Rail title="Your setup">
            <Row k="Timezone" v={me.timezone} />
            <Row k="Core hours" v="11:00 – 15:00 local" />
            {me.city && <Row k="Based in" v={me.city} />}
            {me.jurisdiction && <Row k="Jurisdiction" v={me.jurisdiction} />}
          </Rail>
        )}
        <Rail title="Acknowledgement">
          <div className="pol-bar" role="progressbar" aria-valuenow={ackPct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${ackPct}%` }} /></div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 8 }}>{ackPeople.length} of {everyone.length} people · {waiting} still to go</div>
          {ackPeople.length > 0 && (
            <div className="pol-who">
              {ackPeople.slice(0, 8).map((p) => (
                <span key={p.id} className="avatar" title={p.name} style={{ width: 26, height: 26, fontSize: 10 }}>{p.initials}</span>
              ))}
              {ackPeople.length > 8 && <span className="pol-more">+{ackPeople.length - 8}</span>}
            </div>
          )}
        </Rail>
        {content && content.changes.length > 0 && (
          <Rail title="Version history">
            <ol className="pol-log">
              {content.changes.map((c) => (
                <li key={c.version}>
                  <div><b className="mono">{c.version}</b> <span>{fmtPolicyDate(c.date)}</span></div>
                  <p>{c.note}</p>
                </li>
              ))}
            </ol>
          </Rail>
        )}
        {content && content.related.length > 0 && (
          <Rail title="Related">
            <div className="pol-rel">
              {content.related.map((r) => (
                <Link key={r.to} to={r.to}>{r.label} <ChevronRightIcon size={11} /></Link>
              ))}
            </div>
          </Rail>
        )}
      </aside>
      </div>
    </>,
  )
}
