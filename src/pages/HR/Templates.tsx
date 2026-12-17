import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { Select } from '../../components/SearchableSelect'
import { BlocksTab, SignaturesTab } from '../../components/LetterBlocksPanel'
import { CURRENT_USER_ID } from '../../data/people'
import { IdBadgeIcon, EyeIcon, EditIcon, SearchIcon, CloseIcon, PlusIcon } from '../../components/icons'
import { addLetterType, useLetterTypes, type LetterType } from '../../data/letters'
import { docxToHtml } from '../../lib/docxImport'
import { saveTemplateContent } from '../../data/letterAssets'
import { showToast } from '../../data/toast'
import { useLetterTemplates, addLetterTemplate, updateTemplateStatus, type LetterTemplate, type TemplateStatus } from '../../data/letterTemplates'

const statusBadge: Record<TemplateStatus, string> = {
  Active: 'b-pine',
  Draft: 'b-ember',
}

const statusOptions: Array<TemplateStatus | 'All'> = ['All', 'Active', 'Draft']

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function Templates() {
  const templates = useLetterTemplates()
  const navigate = useNavigate()
  const letterTypes = useLetterTypes()
  const typeOptions: Array<LetterType | 'All'> = ['All', ...letterTypes]
  const [newTypeOpen, setNewTypeOpen] = useState(false)
  const [newTypeName, setNewTypeName] = useState('')
  const [importing, setImporting] = useState(false)
  const [tab, setTab] = useState<'Templates' | 'Headers' | 'Footers' | 'Signatures'>('Templates')
  const [search, setSearch] = useState('')
  const [letterType, setLetterType] = useState<LetterType | 'All'>('All')
  const [status, setStatus] = useState<TemplateStatus | 'All'>('All')
  const [viewing, setViewing] = useState<LetterTemplate | null>(null)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState<LetterType>('Service Letter')
  const [newAppliesTo, setNewAppliesTo] = useState('All Roles')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return templates.filter((t) => {
      if (letterType !== 'All' && t.letterType !== letterType) return false
      if (status !== 'All' && t.status !== status) return false
      if (q && !t.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [templates, search, letterType, status])

  const active = templates.filter((t) => t.status === 'Active').length
  const draft = templates.filter((t) => t.status === 'Draft').length
  const mostUsed = templates.reduce((max, t) => (t.usageCount > max.usageCount ? t : max), templates[0])

  async function importDocument(file: File) {
    if (/\.pdf$/i.test(file.name)) {
      showToast('PDF import is not available yet — save it as a Word (.docx) file and import that.', 'info')
      return
    }
    if (!/\.docx$/i.test(file.name)) {
      showToast('Choose a Word (.docx) file', 'danger')
      return
    }
    setImporting(true)
    try {
      const html = await docxToHtml(file)
      if (!html.trim()) throw new Error('The document is empty.')
      const created = addLetterTemplate({ name: file.name.replace(/\.docx$/i, ''), letterType: 'Service Letter', appliesTo: 'All Roles' })
      saveTemplateContent({ id: created.id, html, headerId: 'hdr-default', footerId: 'ftr-default', marginPx: 44 })
      showToast('Document imported — review it, then save', 'success')
      navigate(`/hr/templates/${created.id}`)
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not import that document', 'danger')
    } finally {
      setImporting(false)
    }
  }

  function createType() {
    if (addLetterType(newTypeName)) {
      setNewType(newTypeName.trim())
      setNewTypeOpen(false)
      setNewTypeName('')
      showToast('Letter type added', 'success')
    } else {
      showToast('That type already exists', 'danger')
    }
  }

  function updateStatus(id: string, next: TemplateStatus) {
    updateTemplateStatus(id, next)
    setViewing((v) => (v && v.id === id ? { ...v, status: next } : v))
  }

  function createTemplate() {
    if (!newName.trim()) return
    const created = addLetterTemplate({ name: newName.trim(), letterType: newType, appliesTo: newAppliesTo.trim() || 'All Roles' })
    setCreating(false)
    navigate(`/hr/templates/${created.id}`)
    setNewName('')
    setNewType('Service Letter')
    setNewAppliesTo('All Roles')
  }

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="templates" />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>Templates</span>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn-outline" onClick={() => setNewTypeOpen(true)}>New Type</button>
          <label className="btn-outline" style={{ cursor: 'pointer' }} title="Upload a Word (.docx) file to create a template">
            {importing ? 'Importing…' : 'Import Document'}
            <input type="file" accept=".docx,.pdf" style={{ display: 'none' }} disabled={importing} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importDocument(f) }} />
          </label>
          <button className="btn-dark" onClick={() => setCreating(true)}>
            <PlusIcon size={14} color="var(--color-text-inverse)" /> New Template
          </button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
        {(['Templates', 'Headers', 'Footers', 'Signatures'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{ padding: '10px 16px', fontSize: 13, fontWeight: 600, borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent', color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === 'Headers' && <BlocksTab kind="header" />}
      {tab === 'Footers' && <BlocksTab kind="footer" />}
      {tab === 'Signatures' && <SignaturesTab ownerId={CURRENT_USER_ID} />}

      {tab === 'Templates' && (
        <>
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
        <Stat label="Total Templates" value={String(templates.length)} hint="Across all letter types" />
        <Stat label="Active" value={String(active)} hint="Available to use" />
        <Stat label="Draft" value={String(draft)} hint="Not yet published" />
        <Stat label="Most Used" value={mostUsed ? String(mostUsed.usageCount) : '0'} hint={mostUsed?.name ?? '—'} />
      </div>

      <div className="card" style={{ display: 'flex', alignItems: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '2 1 220px' }}>
          <div className="field-label">Search</div>
          <div style={{ position: 'relative' }}>
            <span style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}>
              <SearchIcon size={14} color="var(--color-text-tertiary)" />
            </span>
            <input className="input" style={{ paddingLeft: 30 }} placeholder="Template name" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>
        <div style={{ flex: '1 1 200px' }}>
          <div className="field-label">Letter Type</div>
          <Select className="input" value={letterType} onChange={(e) => setLetterType(e.target.value as LetterType | 'All')}>
            {typeOptions.map((t) => (
              <option key={t} value={t}>{t === 'All' ? 'All Types' : t}</option>
            ))}
          </Select>
        </div>
        <div style={{ flex: '1 1 140px' }}>
          <div className="field-label">Status</div>
          <Select className="input" value={status} onChange={(e) => setStatus(e.target.value as TemplateStatus | 'All')}>
            {statusOptions.map((s) => (
              <option key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</option>
            ))}
          </Select>
        </div>
        <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginBottom: 10 }}>
          {filtered.length} of {templates.length} templates
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Template Name</th>
              <th className="th2">Letter Type</th>
              <th className="th2">Applies To</th>
              <th className="th2">Status</th>
              <th className="th2">Used</th>
              <th className="th2">Last Updated</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length === 0 ? (
              <tr>
                <td className="td2" colSpan={7} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No templates match these filters.
                </td>
              </tr>
            ) : (
              filtered.map((t) => (
                <tr key={t.id}>
                  <td className="td2" data-actions>
                    <div className="row-actions">
                      <button className="row-action-btn" onClick={() => setViewing(t)} aria-label="View" title="View">
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                      <button className="row-action-btn" onClick={() => navigate(`/hr/templates/${t.id}`)} aria-label="Edit content" title="Edit content">
                        <EditIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                    </div>
                  </td>
                  <td className="td2" data-primary>{t.name}</td>
                  <td className="td2" data-meta data-label="Letter Type">{t.letterType}</td>
                  <td className="td2" data-meta data-label="Applies To">{t.appliesTo}</td>
                  <td className="td2" data-status><span className={`badge ${statusBadge[t.status]}`}>{t.status}</span></td>
                  <td className="td2 mono" data-meta data-label="Used">{t.usageCount}</td>
                  <td className="td2" data-meta data-label="Last Updated">{fmtDate(t.lastUpdated)}</td>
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
          <div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 19, letterSpacing: '-0.5px' }}>{viewing.name}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <ViewField label="Letter Type" value={viewing.letterType} />
              <ViewField label="Applies To" value={viewing.appliesTo} />
              <ViewField label="Used" value={`${viewing.usageCount} times`} />
              <ViewField label="Last Updated" value={fmtDate(viewing.lastUpdated)} />
              <div>
                <div className="field-label">Status</div>
                <Select className="input" value={viewing.status} onChange={(e) => updateStatus(viewing.id, e.target.value as TemplateStatus)}>
                  {(['Draft', 'Active'] as TemplateStatus[]).map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              </div>
            </div>
          </div>
        </div>
      )}

      {newTypeOpen && (
        <div className="modal-backdrop" onClick={() => setNewTypeOpen(false)}>
          <div className="modal" style={{ width: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New letter type</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Add a type of letter employees can request, e.g. “Employment Contract Copy”. Then create a template for it.</div>
            <div>
              <div className="field-label">Name</div>
              <input className="input" value={newTypeName} onChange={(e) => setNewTypeName(e.target.value)} placeholder="e.g. Reference Letter" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button className="btn-outline" onClick={() => setNewTypeOpen(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newTypeName.trim()} onClick={createType}>Add type</button>
            </div>
          </div>
        </div>
      )}

      {creating && (
        <div className="modal-backdrop" onClick={() => setCreating(false)}>
          <div className="modal" style={{ width: 420 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New template</div>
              <button onClick={() => setCreating(false)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div>
              <div className="field-label">Name</div>
              <input className="input" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g. Service Letter – Senior Engineer" />
            </div>
            <div>
              <div className="field-label">Letter Type</div>
              <Select className="input" value={newType} onChange={(e) => setNewType(e.target.value as LetterType)}>
                {letterTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </div>
            <div>
              <div className="field-label">Applies To</div>
              <input className="input" value={newAppliesTo} onChange={(e) => setNewAppliesTo(e.target.value)} placeholder="e.g. All Roles, or a specific title" />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
              <button className="btn-outline" onClick={() => setCreating(false)}>Cancel</button>
              <button className="btn-dark" disabled={!newName.trim()} onClick={createTemplate}>Create template</button>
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
