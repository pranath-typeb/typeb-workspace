import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { IdBadgeIcon, EyeIcon, SearchIcon, CloseIcon, PlusIcon } from '../../components/icons'
import { CURRENT_USER_ID, personById } from '../../data/people'
import { useHrForms, addHrForm, updateHrFormStatus, type HrForm, type FormCategory, type FormStatus } from '../../data/hrForms'

const statusBadge: Record<FormStatus, string> = {
  Active: 'b-pine',
  Draft: 'b-ember',
  Archived: 'b-neutral',
}

const categoryOptions: Array<FormCategory | 'All'> = ['All', 'Onboarding', 'Offboarding', 'Leave', 'Performance', 'General']
const statusOptions: Array<FormStatus | 'All'> = ['All', 'Active', 'Draft', 'Archived']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Forms() {
  const forms = useHrForms()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<FormCategory | 'All'>('All')
  const [status, setStatus] = useState<FormStatus | 'All'>('All')
  const [viewing, setViewing] = useState<HrForm | null>(null)
  const [creating, setCreating] = useState(false)
  // Folders are an organising layer kept in this browser (the forms table has no folder column).
  const [folders, setFolders] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('typeb-hr.form-folders.v1') ?? '[]') as string[] } catch { return [] } })
  const [folderOf, setFolderOf] = useState<Record<string, string>>(() => { try { return JSON.parse(localStorage.getItem('typeb-hr.form-folder-map.v1') ?? '{}') as Record<string, string> } catch { return {} } })
  const [folder, setFolder] = useState<'All' | 'Unfiled' | string>('All')
  const [newFolderOpen, setNewFolderOpen] = useState(false)
  const [newFolderName, setNewFolderName] = useState('')
  const persist = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* in-memory only */ } }
  const [newName, setNewName] = useState('')
  const [newCategory, setNewCategory] = useState<FormCategory>('General')
  const [newDescription, setNewDescription] = useState('')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return forms.filter((f) => {
      if (category !== 'All' && f.category !== category) return false
      if (status !== 'All' && f.status !== status) return false
      if (q && !f.name.toLowerCase().includes(q)) return false
      if (folder === 'Unfiled' && folderOf[f.id]) return false
      if (folder !== 'All' && folder !== 'Unfiled' && folderOf[f.id] !== folder) return false
      return true
    })
  }, [forms, search, category, status, folder, folderOf])

  const active = forms.filter((f) => f.status === 'Active').length
  const draft = forms.filter((f) => f.status === 'Draft').length
  const totalResponses = forms.reduce((sum, f) => sum + f.responses, 0)

  function addFolder() {
    const name = newFolderName.trim()
    if (!name || folders.some((f) => f.toLowerCase() === name.toLowerCase())) return
    const next = [...folders, name]
    setFolders(next)
    persist('typeb-hr.form-folders.v1', next)
    setFolder(name)
    setNewFolderOpen(false)
    setNewFolderName('')
  }

  function moveToFolder(id: string, name: string) {
    const next = { ...folderOf }
    if (name) next[id] = name
    else delete next[id]
    setFolderOf(next)
    persist('typeb-hr.form-folder-map.v1', next)
  }

  function updateStatus(id: string, next: FormStatus) {
    updateHrFormStatus(id, next)
    setViewing((v) => (v && v.id === id ? { ...v, status: next } : v))
  }

  function createForm() {
    if (!newName.trim()) return
    addHrForm({ name: newName.trim(), category: newCategory, ownerId: CURRENT_USER_ID, description: newDescription.trim() || undefined })
    setCreating(false)
    setNewName('')
    setNewCategory('General')
    setNewDescription('')
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="forms" />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Forms</span>
        <div style={{ display: 'flex', gap: 10 }}>
        <button className="btn-outline" onClick={() => setNewFolderOpen(true)}>New folder</button>
        <button className="btn-dark" onClick={() => setCreating(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> New Form
        </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Forms" value={String(forms.length)} hint="All categories" />
        <Stat label="Active" value={String(active)} hint="Visible to employees" />
        <Stat label="Draft" value={String(draft)} hint="Not yet published" />
        <Stat label="Total Responses" value={String(totalResponses)} hint="Across all forms" />
      </div>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        {['All', 'Unfiled', ...folders].map((f) => {
          const count = f === 'All' ? forms.length : f === 'Unfiled' ? forms.filter((x) => !folderOf[x.id]).length : forms.filter((x) => folderOf[x.id] === f).length
          return (
            <button key={f} onClick={() => setFolder(f)} style={{ padding: '6px 12px', borderRadius: 999, fontSize: 13, fontWeight: 600, border: '1px solid var(--color-border-default)', background: folder === f ? 'var(--color-text-primary)' : 'transparent', color: folder === f ? 'var(--color-text-inverse)' : 'var(--color-text-secondary)' }}>
              {f === 'All' ? 'All forms' : f === 'Unfiled' ? 'Unfiled forms' : f} <span style={{ opacity: 0.7 }}>{count}</span>
            </button>
          )
        })}
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Form name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ flex: '1 1 160px' }}>
          <div className="field-label">Category</div>
          <Select className="input" value={category} onChange={(e) => setCategory(e.target.value as FormCategory | 'All')}>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>{c === 'All' ? 'All Categories' : c}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Status</div>
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as FormStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {forms.length} forms
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Form Name</th>
              <th className="th2">Category</th>
              <th className="th2">Status</th>
              <th className="th2">Responses</th>
              <th className="th2">Last Updated</th>
              <th className="th2">Owner</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={7} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No forms match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((f) => (
                <tr key={f.id}>
                  <td className="td2" data-actions>
                    <button className="row-action-btn" onClick={() => setViewing(f)} aria-label="View" title="View">
                      <EyeIcon size={14} color="var(--color-text-secondary)" />
                    </button>
                  </td>
                  <td className="td2" data-primary>{f.name}</td>
                  <td className="td2" data-meta data-label="Category">{f.category}</td>
                  <td className="td2" data-status><span className={`badge ${statusBadge[f.status]}`}>{f.status}</span></td>
                  <td className="td2 mono" data-meta data-label="Responses">{f.responses}</td>
                  <td className="td2" data-meta data-label="Last Updated">{fmtDate(f.lastUpdated)}</td>
                  <td className="td2" data-meta data-label="Owner">{personById(f.ownerId)?.name ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{viewing.name}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {viewing.description && <ViewField label="Description" value={viewing.description} />}
              <ViewField label="Category" value={viewing.category} />
              <ViewField label="Responses" value={String(viewing.responses)} />
              <ViewField label="Owner" value={personById(viewing.ownerId)?.name ?? '—'} />
              <ViewField label="Last Updated" value={fmtDate(viewing.lastUpdated)} />
              <div>
                <div className="field-label">Folder</div>
                <Select className="input" value={folderOf[viewing.id] ?? ''} onChange={(e) => moveToFolder(viewing.id, e.target.value)}>
                  <option value="">Unfiled</option>
                  {folders.map((f) => <option key={f} value={f}>{f}</option>)}
                </Select>
              </div>
              <div>
                <div className="field-label">Status</div>
                <Select className="input" value={viewing.status} onChange={(e) => updateStatus(viewing.id, e.target.value as FormStatus)}>
                  {(['Draft', 'Active', 'Archived'] as FormStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </div>
      )}

      {newFolderOpen && (
        <div className="modal-backdrop" onClick={() => setNewFolderOpen(false)}>
          <div className="modal" style={{ width: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New folder</div>
            <input className="input" value={newFolderName} onChange={(e) => setNewFolderName(e.target.value)} placeholder="e.g. Milestones" autoFocus />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button className="btn-outline" onClick={() => setNewFolderOpen(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newFolderName.trim()} onClick={addFolder}>Create folder</button>
            </div>
          </div>
        </div>
      )}

      {creating && (
        <div className="modal-backdrop" onClick={() => setCreating(false)}>
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New form</div>
              <button onClick={() => setCreating(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div>
              <div className="field-label">Name</div>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Annual Benefits Survey" />
            </div>
            <div>
              <div className="field-label">Category</div>
              <Select className="input" value={newCategory} onChange={(e) => setNewCategory(e.target.value as FormCategory)}>
                {(['Onboarding', 'Offboarding', 'Leave', 'Performance', 'General'] as FormCategory[]).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </Select>
            </div>
            <div>
              <div className="field-label">Description (optional)</div>
              <textarea
                className="input"
                rows={2}
                style={{ resize: 'vertical' }}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="What is this form for?"
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newName.trim()} onClick={createForm}>Create form</button>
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
