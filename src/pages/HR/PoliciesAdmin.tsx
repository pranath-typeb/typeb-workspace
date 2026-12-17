import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon, PlusIcon } from '../../components/icons'
import { CURRENT_USER_ID, personById, usePeople } from '../../data/people'
import { usePolicies, addPolicy, updatePolicyStatus, POLICY_CATEGORIES, type Policy, type PolicyCategory, type PolicyStatus } from '../../data/policies'

const statusBadge: Record<PolicyStatus, string> = {
  Published: 'b-pine',
  Draft: 'b-ember',
  Archived: 'b-neutral',
}

const categoryOptions: Array<PolicyCategory | 'All'> = ['All', ...POLICY_CATEGORIES]
const statusOptions: Array<PolicyStatus | 'All'> = ['All', 'Published', 'Draft', 'Archived']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function PoliciesAdmin() {
  const people = usePeople()
  const policies = usePolicies()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<PolicyCategory | 'All'>('All')
  const [status, setStatus] = useState<PolicyStatus | 'All'>('All')
  const [tab, setTab] = useState<'Policies' | 'Compliance'>('Policies')
  const [viewing, setViewing] = useState<Policy | null>(null)
  const [creating, setCreating] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const [newCategory, setNewCategory] = useState<PolicyCategory>('General')
  const [newBody, setNewBody] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return policies.filter((p) => {
      if (category !== 'All' && p.category !== category) return false
      if (status !== 'All' && p.status !== status) return false
      if (q && !p.title.toLowerCase().includes(q)) return false
      return true
    })
  }, [policies, search, category, status])

  const published = policies.filter((p) => p.status === 'Published').length
  const draft = policies.filter((p) => p.status === 'Draft').length
  const totalEmployees = people.length
  const publishedPolicies = policies.filter((p) => p.status === 'Published')
  const avgAck = publishedPolicies.length && totalEmployees
    ? Math.round((publishedPolicies.reduce((sum, p) => sum + p.acknowledgedBy.length, 0) / (publishedPolicies.length * totalEmployees)) * 100)
    : 0

  function createPolicy() {
    if (!newTitle.trim()) return
    addPolicy({
      title: newTitle.trim(),
      category: newCategory,
      version: 'v1.0',
      status: 'Draft',
      lastUpdated: new Date().toISOString().slice(0, 10),
      ownerId: CURRENT_USER_ID,
      body: newBody.trim() || 'No content added yet.',
    })
    setCreating(false)
    setNewTitle('')
    setNewCategory('General')
    setNewBody('')
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="manage-policies" />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Policies</span>
        <button className="btn-dark" onClick={() => setCreating(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> New Policy
        </button>
      </div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
        {(['Policies', 'Compliance'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 16px', fontSize: 13, fontWeight: 600, borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent', color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>{t}</button>
        ))}
      </div>

      {tab === 'Compliance' ? (
        <ComplianceTab policies={publishedPolicies} />
      ) : (
        <>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Policies" value={String(policies.length)} hint="All categories" />
        <Stat label="Published" value={String(published)} hint="Visible to employees" />
        <Stat label="Draft" value={String(draft)} hint="Not yet published" />
        <Stat label="Avg. Acknowledged" value={`${avgAck}%`} hint="Across published policies" />
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Policy title" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ flex: '1 1 180px' }}>
          <div className="field-label">Category</div>
          <Select className="input" value={category} onChange={(e) => setCategory(e.target.value as PolicyCategory | 'All')}>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Status</div>
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as PolicyStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {policies.length} policies
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Policy</th>
              <th className="th2">Category</th>
              <th className="th2">Version</th>
              <th className="th2">Status</th>
              <th className="th2">Acknowledged</th>
              <th className="th2">Last Updated</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={7} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No policies match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id}>
                  <td className="td2" data-actions>
                    <button className="row-action-btn" onClick={() => setViewing(p)} aria-label="View" title="View">
                      <EyeIcon size={14} color="var(--color-text-secondary)" />
                    </button>
                  </td>
                  <td className="td2" data-primary>
                    {p.title}
                    <div className="mono" style={{ fontSize: 11, color: 'var(--color-text-tertiary)' }}>{policyCode(p, policies)} · Everyone</div>
                  </td>
                  <td className="td2" data-meta data-label="Category">{p.category}</td>
                  <td className="td2 mono" data-meta data-label="Version">{p.version}</td>
                  <td className="td2" data-status><span className={`badge ${statusBadge[p.status]}`}>{p.status}</span></td>
                  <td className="td2" data-meta data-label="Acknowledged">{p.status === 'Published' ? `${p.acknowledgedBy.length}/${totalEmployees}` : '—'}</td>
                  <td className="td2" data-meta data-label="Last Updated">{fmtDate(p.lastUpdated)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

        </>
      )}

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 440 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{viewing.title}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Category" value={viewing.category} />
              <ViewField label="Version" value={viewing.version} />
              <ViewField label="Owner" value={personById(viewing.ownerId)?.name ?? '—'} />
              <ViewField label="Last Updated" value={fmtDate(viewing.lastUpdated)} />
              <ViewField label="Content" value={viewing.body} />
              {viewing.status === 'Published' && <ViewField label="Acknowledged" value={`${viewing.acknowledgedBy.length} of ${totalEmployees} employees`} />}
              <div>
                <div className="field-label">Status</div>
                <Select className="input" value={viewing.status} onChange={(e) => updatePolicyStatus(viewing.id, e.target.value as PolicyStatus)}>
                  {(['Draft', 'Published', 'Archived'] as PolicyStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </div>
      )}

      {creating && (
        <div className="modal-backdrop" onClick={() => setCreating(false)}>
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New policy</div>
              <button onClick={() => setCreating(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div>
              <div className="field-label">Title</div>
              <input className="input" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="e.g. Data Retention Policy" />
            </div>
            <div>
              <div className="field-label">Category</div>
              <Select className="input" value={newCategory} onChange={(e) => setNewCategory(e.target.value as PolicyCategory)}>
                {POLICY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div>
              <div className="field-label">Content</div>
              <textarea className="input" rows={3} style={{ resize: 'vertical' }} value={newBody} onChange={(e) => setNewBody(e.target.value)} placeholder="What does this policy cover?" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newTitle.trim()} onClick={createPolicy}>Create policy</button>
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

// A short code per policy, like the live app's "CODE-01 · Leaves": numbered by creation order.
function policyCode(p: Policy, all: Policy[]): string {
  const n = String(all.findIndex((x) => x.id === p.id) + 1).padStart(2, '0')
  return `CODE-${n} · ${p.category}`
}

function ComplianceTab({ policies }: { policies: Policy[] }) {
  const people = usePeople()
  const [search, setSearch] = useState('')
  const [pendingOnly, setPendingOnly] = useState(true)
  const rows = people
    .map((person) => {
      const missing = policies.filter((p) => !p.acknowledgedBy.includes(person.id))
      return { person, missing, done: policies.length - missing.length }
    })
    .filter((r) => (!pendingOnly || r.missing.length > 0) && (!search.trim() || r.person.name.toLowerCase().includes(search.trim().toLowerCase())))
    .sort((a, b) => b.missing.length - a.missing.length)
  const everyonePending = people.filter((person) => policies.some((p) => !p.acknowledgedBy.includes(person.id))).length
  return (
    <>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Published Policies" value={String(policies.length)} hint="People must acknowledge these" />
        <Stat label="Employees" value={String(people.length)} hint="Everyone is in scope" />
        <Stat label="Unacknowledged" value={String(everyonePending)} hint="Employees with at least one policy pending" />
      </div>
      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <input className="input" placeholder="Employee name" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 10 }}>
          <input type="checkbox" checked={pendingOnly} onChange={(e) => setPendingOnly(e.target.checked)} /> Only people with pending policies
        </label>
      </div>
      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Employee</th>
              <th className="th2">Department</th>
              <th className="th2">Acknowledged</th>
              <th className="th2">Pending policies</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td className="td2" colSpan={4} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>Everyone is up to date.</td></tr>
            ) : (
              rows.map(({ person, missing, done }) => (
                <tr key={person.id}>
                  <td className="td2" data-primary>{person.name}</td>
                  <td className="td2" data-meta data-label="Department">{person.department ?? '—'}</td>
                  <td className="td2 mono" data-meta data-label="Acknowledged">{done}/{policies.length}</td>
                  <td className="td2 wrap" data-meta data-label="Pending policies">{missing.length ? missing.map((m) => m.title).join(', ') : '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}
