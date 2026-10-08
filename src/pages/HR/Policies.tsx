import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import FilterBar from '../../components/FilterBar'
import EmptyState from '../../components/EmptyState'
import { IdBadgeIcon, ChevronRightIcon, CheckCircleIcon } from '../../components/icons'
import { CURRENT_USER_ID } from '../../data/people'
import { useUrlParam } from '../../lib/useUrlState'
import { policyContent } from '../../data/policyContent'
import { usePolicies, POLICY_CATEGORIES, type Policy } from '../../data/policies'

export function fmtPolicyDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

function PolicyRow({ p, done }: { p: Policy; done: boolean }) {
  return (
    <Link to={`/hr/policies/${p.id}`} className="pol-row">
      <span className={`pol-state${done ? ' done' : ''}`} aria-hidden>
        {done ? <CheckCircleIcon size={18} color="currentColor" /> : <span className="pol-dot" />}
      </span>
      <span className="pol-main">
        <span className="pol-title">{p.title}</span>
        <span className="pol-sum">{p.body}</span>
        <span className="pol-meta">{p.category} · {p.version} · Updated {fmtPolicyDate(p.lastUpdated)}{policyContent[p.id] ? ` · ${policyContent[p.id].sections.length} sections` : ''}</span>
      </span>
      <span className={`badge ${done ? 'b-pine' : 'b-amber'} pol-badge`}>{done ? 'Acknowledged' : 'Needs review'}</span>
      <ChevronRightIcon size={14} color="var(--color-text-tertiary)" />
    </Link>
  )
}

export default function Policies() {
  const allPolicies = usePolicies()
  const policies = useMemo(() => allPolicies.filter((p) => p.status === 'Published'), [allPolicies])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useUrlParam('category', 'All')

  const isDone = (p: Policy) => p.acknowledgedBy.includes(CURRENT_USER_ID)
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return policies.filter((p) => (category === 'All' || p.category === category) && (!q || p.title.toLowerCase().includes(q) || p.body.toLowerCase().includes(q)))
  }, [policies, search, category])

  const pending = filtered.filter((p) => !isDone(p))
  const done = filtered.filter(isDone)
  const totalDone = policies.filter(isDone).length
  const pct = policies.length ? Math.round((totalDone / policies.length) * 100) : 100

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="policies" />}>
      <div className="page-title">Policies</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: -10 }}>
        Company policies that apply to you. Open each one, read it, and confirm you've seen it.
      </div>

      <div className="card pol-progress">
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ fontSize: 15, fontWeight: 600 }}>
            {totalDone === policies.length ? 'You are all caught up' : `${policies.length - totalDone} of ${policies.length} policies need your acknowledgement`}
          </div>
          <div className="mono" style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{totalDone}/{policies.length} acknowledged</div>
        </div>
        <div className="pol-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
      </div>

      <FilterBar
        search={{ value: search, onChange: setSearch, placeholder: 'Search policies' }}
        filters={[{ key: 'category', label: 'Category', options: [{ value: 'All', label: 'All' }, ...POLICY_CATEGORIES.map((c) => ({ value: c, label: c }))], value: category, defaultValue: 'All', onChange: setCategory }]}
        count={`${filtered.length} ${filtered.length === 1 ? 'policy' : 'policies'}`}
      />

      {filtered.length === 0 ? (
        <EmptyState title="No policies match" body="Try a different search or category." />
      ) : (
        <>
          {pending.length > 0 && (
            <section className="pol-section">
              <div className="pol-h">Needs your acknowledgement <span className="mono">{pending.length}</span></div>
              <div className="pol-list">{pending.map((p) => <PolicyRow key={p.id} p={p} done={false} />)}</div>
            </section>
          )}
          {done.length > 0 && (
            <section className="pol-section">
              <div className="pol-h">Acknowledged <span className="mono">{done.length}</span></div>
              <div className="pol-list">{done.map((p) => <PolicyRow key={p.id} p={p} done />)}</div>
            </section>
          )}
        </>
      )}
    </AppShell>
  )
}
