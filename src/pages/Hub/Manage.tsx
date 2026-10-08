import { useState } from 'react'
import HubShell from '../../components/HubShell'
import EmptyState from '../../components/EmptyState'
import Segmented from '../../components/Segmented'
import SearchableSelect from '../../components/SearchableSelect'
import { Field, Sheet, ViewField, fmtDate } from '../../components/HrParts'
import { PlusIcon, EditIcon, TrashIcon } from '../../components/icons'
import { personById } from '../../data/people'
import { useUrlParam } from '../../lib/useUrlState'
import { showToast } from '../../data/toast'
import {
  DOC_TYPES, HUB_DEPARTMENTS, decideAccess, removeKnowledge, saveDoc, saveTool, setDocStatus, setToolStatus, useHub,
  type DocStatus, type DocType, type HubDepartment, type HubDoc, type SharedTool,
} from '../../data/hub'

const STATUSES: DocStatus[] = ['Published', 'Draft', 'Archived']
const ta = { height: 'auto', padding: '10px 12px', resize: 'vertical' as const }

function PageHead({ title, sub, action }: { title: string; sub: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
      <div>
        <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>{title}</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 620 }}>{sub}</div>
      </div>
      {action}
    </div>
  )
}

// ---------------- Documents ----------------
export function ManageDocuments() {
  const { docs } = useHub()
  const [status, setStatus] = useUrlParam<DocStatus>('status', 'Published')
  const [editing, setEditing] = useState<HubDoc | 'new' | null>(null)
  const list = docs.filter((d) => d.status === status)
  return (
    <HubShell active="manage-documents">
      <PageHead title="Documents" sub="Write, publish and archive the documents in the Library." action={<button className="btn-dark" onClick={() => setEditing('new')}><PlusIcon size={14} color="currentColor" /> New document</button>} />
      <Segmented ariaLabel="Document state" value={status} onChange={(v) => setStatus(v as DocStatus)} options={STATUSES.map((s) => ({ value: s, label: s === 'Draft' ? 'Drafts' : s, count: docs.filter((d) => d.status === s).length }))} />
      {list.length === 0 ? (
        <EmptyState title="Nothing in this state yet" />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="rt">
            <thead><tr><th className="th2">Title</th><th className="th2">Department</th><th className="th2">Type</th><th className="th2">Owner</th><th className="th2">Updated</th><th className="th2" /></tr></thead>
            <tbody>
              {list.map((d) => (
                <tr key={d.id}>
                  <td className="td2" data-primary>{d.title} <span className="mono" style={{ color: 'var(--color-text-tertiary)', fontSize: 11 }}>v{d.version}</span></td>
                  <td className="td2" data-meta data-label="Department">{d.department}</td>
                  <td className="td2" data-meta data-label="Type">{d.type}</td>
                  <td className="td2" data-meta data-label="Owner">{personById(d.ownerId)?.name ?? '—'}</td>
                  <td className="td2" data-meta data-label="Updated">{fmtDate(d.updated)}</td>
                  <td className="td2" data-actions>
                    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                      <button className="row-action-btn" aria-label={`Edit ${d.title}`} onClick={() => setEditing(d)}><EditIcon size={14} color="var(--color-text-secondary)" /></button>
                      {d.status !== 'Published' && <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => { setDocStatus(d.id, 'Published'); showToast('Published', 'success') }}>Publish</button>}
                      {d.status === 'Published' && <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => setDocStatus(d.id, 'Archived')}>Archive</button>}
                      {d.status === 'Published' && <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => setDocStatus(d.id, 'Draft')}>Unpublish</button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <DocSheet doc={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </HubShell>
  )
}

function DocSheet({ doc, onClose }: { doc: HubDoc | null; onClose: () => void }) {
  const [title, setTitle] = useState(doc?.title ?? '')
  const [summary, setSummary] = useState(doc?.summary ?? '')
  const [department, setDepartment] = useState<HubDepartment>(doc?.department ?? 'Common')
  const [type, setType] = useState<DocType>(doc?.type ?? 'Guide')
  const [tags, setTags] = useState(doc?.tags.join(', ') ?? '')
  // Sections are edited as plain text: a heading line, then the body; bullets start with "- ".
  const [text, setText] = useState(() => (doc?.sections ?? []).map((s) => `## ${s.heading}\n${s.body ?? ''}${(s.bullets ?? []).map((b) => `\n- ${b}`).join('')}`).join('\n\n'))
  const [publish, setPublish] = useState(doc ? doc.status === 'Published' : false)
  const valid = title.trim().length > 2 && summary.trim().length > 4

  function parse() {
    return text.split(/^## /m).map((b) => b.trim()).filter(Boolean).map((b) => {
      const [head, ...rest] = b.split('\n')
      const lines = rest.map((l) => l.trim()).filter(Boolean)
      const bullets = lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2))
      const body = lines.filter((l) => !l.startsWith('- ')).join(' ')
      return { heading: head.trim(), ...(body ? { body } : {}), ...(bullets.length ? { bullets } : {}) }
    })
  }

  return (
    <Sheet
      title={doc ? 'Edit document' : 'New document'}
      width={560}
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button
            className="btn-dark"
            disabled={!valid}
            onClick={() => {
              saveDoc({ id: doc?.id, title: title.trim(), summary: summary.trim(), department, type, tags: tags.split(',').map((t) => t.trim()).filter(Boolean), status: publish ? 'Published' : 'Draft', sections: parse() })
              showToast(publish ? 'Saved and published' : 'Saved as draft', 'success')
              onClose()
            }}
          >
            {publish ? 'Save & publish' : 'Save draft'}
          </button>
        </>
      }
    >
      <Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
      <Field label="Summary"><textarea className="input" rows={2} style={ta} value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><Field label="Department"><SearchableSelect value={department} onChange={(v) => setDepartment(v as HubDepartment)} options={HUB_DEPARTMENTS.map((d) => ({ value: d, label: d }))} ariaLabel="Department" /></Field></div>
        <div style={{ flex: 1 }}><Field label="Type"><SearchableSelect value={type} onChange={(v) => setType(v as DocType)} options={DOC_TYPES.map((t) => ({ value: t, label: t }))} ariaLabel="Type" /></Field></div>
      </div>
      <Field label="Tags" hint="Comma separated"><input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Delivery, Clients" /></Field>
      <Field label="Content" hint={'Start each section with “## Heading”. Lines starting with “- ” become bullets.'}>
        <textarea className="input" rows={8} style={{ ...ta, fontFamily: 'var(--mono, monospace)', fontSize: 13 }} value={text} onChange={(e) => setText(e.target.value)} placeholder={'## Before the call\n- Confirm the sponsor\n- Share the agenda'} />
      </Field>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish to the Library
      </label>
    </Sheet>
  )
}

// ---------------- Knowledge ----------------
export function ManageKnowledge() {
  const { items } = useHub()
  return (
    <HubShell active="manage-knowledge">
      <PageHead title="Knowledge" sub="Everything people have added to Knowledge. Remove anything out of date." />
      {items.length === 0 ? (
        <EmptyState title="Nothing added yet" />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="rt">
            <thead><tr><th className="th2">Title</th><th className="th2">Folder</th><th className="th2">Type</th><th className="th2">Source</th><th className="th2">Added by</th><th className="th2" /></tr></thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td className="td2" data-primary><a href={i.url} target="_blank" rel="noreferrer" style={{ color: 'inherit' }}>{i.title}</a></td>
                  <td className="td2" data-meta data-label="Folder">{i.folder}</td>
                  <td className="td2" data-meta data-label="Type">{i.type}</td>
                  <td className="td2" data-meta data-label="Source">{i.provider}</td>
                  <td className="td2" data-meta data-label="Added by">{personById(i.addedBy)?.name ?? '—'} · {fmtDate(i.added)}</td>
                  <td className="td2" data-actions>
                    <button className="row-action-btn" aria-label={`Remove ${i.title}`} onClick={() => { removeKnowledge(i.id); showToast('Removed', 'success') }}><TrashIcon size={14} color="var(--danger-fg)" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </HubShell>
  )
}

// ---------------- Shared access ----------------
export function ManageAccess() {
  const { tools, requests } = useHub()
  const [tab, setTab] = useUrlParam<'catalogue' | 'requests'>('tab', 'requests')
  const [status, setStatus] = useUrlParam<DocStatus>('status', 'Published')
  const [editing, setEditing] = useState<SharedTool | 'new' | null>(null)
  const pending = requests.filter((r) => r.status === 'Pending').length
  const list = tools.filter((t) => t.status === status)
  return (
    <HubShell active="manage-access">
      <PageHead
        title="Manage shared access"
        sub="Shared seats and logins, and the requests waiting on a decision. Hub only records where the credential lives — never the credential."
        action={<button className="btn-dark" onClick={() => setEditing('new')}><PlusIcon size={14} color="currentColor" /> New shared access</button>}
      />
      <Segmented ariaLabel="Manage view" value={tab} onChange={(v) => setTab(v as 'catalogue' | 'requests')} options={[{ value: 'requests', label: 'Requests', count: pending }, { value: 'catalogue', label: 'Catalogue', count: tools.length }]} />

      {tab === 'requests' ? (
        requests.length === 0 ? (
          <EmptyState title="No requests" />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {requests.map((r) => {
              const tool = tools.find((t) => t.id === r.toolId)
              const who = personById(r.personId)
              return (
                <div key={r.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 14, fontWeight: 650 }}>{who?.name ?? 'Someone'} → {tool?.name ?? 'Removed tool'}</span>
                    <span className={`badge ${r.status === 'Pending' ? 'b-ember' : r.status === 'Approved' ? 'b-pine' : 'b-danger'}`}>{r.status}</span>
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{r.reason}</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>Requested {fmtDate(r.raised)}</div>
                  {r.status === 'Pending' && (
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button className="btn-outline" onClick={() => decideAccess(r.id, 'Rejected', 'Not approved for this request.')}>Reject</button>
                      <button className="btn-dark" onClick={() => { decideAccess(r.id, 'Approved'); showToast(`Approved — ${who?.name ?? 'they'} will see how to get in`, 'success') }}>Approve</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )
      ) : (
        <>
          <Segmented ariaLabel="Catalogue state" value={status} onChange={(v) => setStatus(v as DocStatus)} options={STATUSES.map((s) => ({ value: s, label: s === 'Draft' ? 'Drafts' : s, count: tools.filter((t) => t.status === s).length }))} />
          {list.length === 0 ? (
            <EmptyState title="Nothing in this state yet" />
          ) : (
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
              <table className="rt">
                <thead><tr><th className="th2">Entry</th><th className="th2">Department</th><th className="th2">Seats</th><th className="th2">Credential lives</th><th className="th2">Approvers</th><th className="th2" /></tr></thead>
                <tbody>
                  {list.map((t) => (
                    <tr key={t.id}>
                      <td className="td2" data-primary>{t.name}</td>
                      <td className="td2" data-meta data-label="Department">{t.department}</td>
                      <td className="td2 mono" data-meta data-label="Seats">{t.seatsUsed}/{t.seats}</td>
                      <td className="td2" data-meta data-label="Credential lives">{t.howToGetIn}</td>
                      <td className="td2" data-meta data-label="Approvers">{t.approvers.map((a) => personById(a)?.name).filter(Boolean).join(', ') || '—'}</td>
                      <td className="td2" data-actions>
                        <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
                          <button className="row-action-btn" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t)}><EditIcon size={14} color="var(--color-text-secondary)" /></button>
                          {t.status !== 'Published' && <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => setToolStatus(t.id, 'Published')}>Publish</button>}
                          {t.status === 'Published' && <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => setToolStatus(t.id, 'Archived')}>Archive</button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
      {editing && <ToolSheet tool={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />}
    </HubShell>
  )
}

function ToolSheet({ tool, onClose }: { tool: SharedTool | null; onClose: () => void }) {
  const [name, setName] = useState(tool?.name ?? '')
  const [summary, setSummary] = useState(tool?.summary ?? '')
  const [department, setDepartment] = useState<HubDepartment>(tool?.department ?? 'Common')
  const [seats, setSeats] = useState(String(tool?.seats ?? 10))
  const [how, setHow] = useState(tool?.howToGetIn ?? '')
  const [publish, setPublish] = useState(tool ? tool.status === 'Published' : true)
  const valid = name.trim().length > 1 && how.trim().length > 4 && Number(seats) > 0
  return (
    <Sheet
      title={tool ? 'Edit shared access' : 'New shared access'}
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!valid} onClick={() => { saveTool({ id: tool?.id, name: name.trim(), summary: summary.trim(), department, seats: Number(seats), howToGetIn: how.trim(), approvers: tool?.approvers ?? [], status: publish ? 'Published' : 'Draft' }); showToast('Saved', 'success'); onClose() }}>Save</button>
        </>
      }
    >
      <Field label="Tool or seat"><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Figma (Full seat)" /></Field>
      <Field label="What it is"><input className="input" value={summary} onChange={(e) => setSummary(e.target.value)} /></Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><Field label="Department"><SearchableSelect value={department} onChange={(v) => setDepartment(v as HubDepartment)} options={HUB_DEPARTMENTS.map((d) => ({ value: d, label: d }))} ariaLabel="Department" /></Field></div>
        <div style={{ flex: 1 }}><Field label="Seats"><input className="input" inputMode="numeric" value={seats} onChange={(e) => setSeats(e.target.value.replace(/\D/g, ''))} /></Field></div>
      </div>
      <Field label="Where the credential lives" hint="Point at the vault entry or IT process — never paste a password here.">
        <input className="input" value={how} onChange={(e) => setHow(e.target.value)} placeholder="e.g. Vault entry “Design / Figma”, granted by the owner" />
      </Field>
      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
        <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Show in the catalogue
      </label>
    </Sheet>
  )
}
