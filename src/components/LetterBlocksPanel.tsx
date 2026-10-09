import { useState } from 'react'
import { CloseIcon, EditIcon, TrashIcon, PlusIcon } from './icons'
import ConfirmDialog from './ConfirmDialog'
import { Select } from './SearchableSelect'
import SignaturePad, { SignatureImage } from './SignaturePad'
import {
  deleteLetterBlock, deleteSignature, newId, saveLetterBlock, useLetterBlocks, useSignatures,
  type BlockKind, type LetterBlock, type Signature,
} from '../data/letterAssets'
import { showToast } from '../data/toast'
import { personById } from '../data/people'

export function blockStyle(b: Pick<LetterBlock, 'align' | 'fontSize' | 'dividerStyle' | 'dividerColor'>, kind: BlockKind) {
  const line = b.dividerStyle === 'none' ? undefined : `1px ${b.dividerStyle} ${b.dividerColor}`
  return {
    textAlign: b.align,
    fontSize: b.fontSize,
    lineHeight: 1.5,
    padding: '10px 0',
    ...(kind === 'header' ? { borderBottom: line } : { borderTop: line }),
  } as const
}

function BlockModal({ kind, editing, onClose }: { kind: BlockKind; editing?: LetterBlock; onClose: () => void }) {
  const [name, setName] = useState(editing?.name ?? '')
  const [html, setHtml] = useState(editing?.html ?? '')
  const [align, setAlign] = useState<LetterBlock['align']>(editing?.align ?? 'left')
  const [fontSize, setFontSize] = useState(editing?.fontSize ?? 12)
  const [dividerStyle, setDividerStyle] = useState<LetterBlock['dividerStyle']>(editing?.dividerStyle ?? 'solid')
  const [dividerColor, setDividerColor] = useState(editing?.dividerColor ?? '#d8d8dc')
  const [tab, setTab] = useState<'Content' | 'Layout & style' | 'Divider'>('Content')
  const label = kind === 'header' ? 'header' : 'footer'

  function save() {
    if (!name.trim() || !html.trim()) return
    saveLetterBlock({
      id: editing?.id ?? newId(kind === 'header' ? 'hd' : 'ft'),
      kind, name: name.trim(), html, align, fontSize, dividerStyle, dividerColor,
      createdAt: editing?.createdAt ?? new Date().toISOString().slice(0, 10),
    })
    showToast(editing ? `Saved ${label}` : `Added ${label}`, 'success')
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ width: 560 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{editing ? `Edit ${label}` : `Add ${label}`}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>
        <div>
          <div className="field-label">Name</div>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={`e.g. Standard ${label}`} />
        </div>
        <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
          {(['Content', 'Layout & style', 'Divider'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{ padding: '8px 14px', fontSize: 13, fontWeight: 600, borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent', color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>{t}</button>
          ))}
        </div>
        {tab === 'Content' && (
          <textarea className="input" rows={5} style={{ resize: 'vertical', fontFamily: 'inherit' }} value={html.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '')} onChange={(e) => setHtml(e.target.value.split('\n').map((l) => l.replace(/[<>]/g, '')).join('<br>'))} placeholder="Company name, address, contact details…" />
        )}
        {tab === 'Layout & style' && (
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div className="field-label">Alignment</div>
              <Select className="input" value={align} onChange={(e) => setAlign(e.target.value as LetterBlock['align'])}>
                <option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option>
              </Select>
            </div>
            <div style={{ flex: 1 }}>
              <div className="field-label">Font size (px)</div>
              <input className="input" type="number" min={8} max={24} value={fontSize} onChange={(e) => setFontSize(Number(e.target.value) || 12)} />
            </div>
          </div>
        )}
        {tab === 'Divider' && (
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1 }}>
              <div className="field-label">Line style</div>
              <Select className="input" value={dividerStyle} onChange={(e) => setDividerStyle(e.target.value as LetterBlock['dividerStyle'])}>
                <option value="none">None</option><option value="solid">Solid</option><option value="dashed">Dashed</option>
              </Select>
            </div>
            <div style={{ flex: 1 }}>
              <div className="field-label">Colour</div>
              <input className="input" type="color" value={dividerColor} onChange={(e) => setDividerColor(e.target.value)} style={{ padding: 4, height: 40 }} />
            </div>
          </div>
        )}
        <div>
          <div className="field-label">Preview</div>
          <div style={{ background: '#fff', color: '#111', borderRadius: 10, border: '1px solid var(--color-border-default)', padding: '4px 16px', minHeight: 48 }}>
            <div style={blockStyle({ align, fontSize, dividerStyle, dividerColor }, kind)} dangerouslySetInnerHTML={{ __html: html || `<span style="opacity:.4">Your ${label} appears here</span>` }} />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!name.trim() || !html.trim()} onClick={save}>{editing ? 'Save changes' : 'Save & add'}</button>
        </div>
      </div>
    </div>
  )
}

export function BlocksTab({ kind }: { kind: BlockKind }) {
  const all = useLetterBlocks().filter((b) => b.kind === kind)
  const [editing, setEditing] = useState<LetterBlock | null | 'new'>(null)
  const [deleting, setDeleting] = useState<LetterBlock | null>(null)
  const label = kind === 'header' ? 'header' : 'footer'
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Saved {label}s can be attached to any letter template from its Page tab.</div>
        <button className="btn-dark" onClick={() => setEditing('new')}><PlusIcon size={14} color="var(--color-text-inverse)" /> Add {label}</button>
      </div>
      {all.length === 0 && <div className="card" style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>No {label}s saved yet.</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 14 }}>
        {all.map((b) => (
          <div key={b.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontWeight: 600, fontSize: 14 }}>{b.name}</div>
              <div className="row-actions">
                <button className="row-action-btn" aria-label="Edit" title="Edit" onClick={() => setEditing(b)}><EditIcon size={14} color="var(--color-text-secondary)" /></button>
                <button className="row-action-btn" aria-label="Delete" title="Delete" onClick={() => setDeleting(b)}><TrashIcon size={14} color="var(--color-status-danger)" /></button>
              </div>
            </div>
            <div style={{ background: '#fff', color: '#111', borderRadius: 10, border: '1px solid var(--color-border-default)', padding: '4px 16px' }}>
              <div style={blockStyle(b, kind)} dangerouslySetInnerHTML={{ __html: b.html }} />
            </div>
          </div>
        ))}
      </div>
      {editing && <BlockModal kind={kind} editing={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title={`Delete this ${label}?`}
          message={`"${deleting.name}" will be removed. Templates using it fall back to no ${label}.`}
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={() => { deleteLetterBlock(deleting.id); setDeleting(null) }}
        />
      )}
    </>
  )
}

export function SignaturesTab({ ownerId }: { ownerId: string }) {
  const mine = useSignatures().filter((s) => s.ownerId === ownerId)
  const [editing, setEditing] = useState<Signature | null | 'new'>(null)
  const [deleting, setDeleting] = useState<Signature | null>(null)
  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Signatures saved for {personById(ownerId)?.name ?? 'you'}. Use them when issuing or co-signing letters.</div>
        <button className="btn-dark" onClick={() => setEditing('new')}><PlusIcon size={14} color="var(--color-text-inverse)" /> Add signature</button>
      </div>
      {mine.length === 0 && <div className="card" style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>No saved signatures yet. Draw, type or upload one.</div>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
        {mine.map((s) => (
          <div key={s.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div><div style={{ fontWeight: 600, fontSize: 14 }}>{s.name}</div><div style={{ fontSize: 11, color: 'var(--color-text-secondary)', textTransform: 'capitalize' }}>{s.kind}</div></div>
              <div className="row-actions">
                <button className="row-action-btn" aria-label="Edit" title="Edit" onClick={() => setEditing(s)}><EditIcon size={14} color="var(--color-text-secondary)" /></button>
                <button className="row-action-btn" aria-label="Delete" title="Delete" onClick={() => setDeleting(s)}><TrashIcon size={14} color="var(--color-status-danger)" /></button>
              </div>
            </div>
            <div style={{ background: '#fff', borderRadius: 10, border: '1px solid var(--color-border-default)', padding: 12, minHeight: 70, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <SignatureImage signature={s} height={50} />
            </div>
          </div>
        ))}
      </div>
      {editing && <SignaturePad ownerId={ownerId} editing={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          title="Delete this signature?"
          message={`"${deleting.name}" will be removed. Letters already signed with it keep their signature.`}
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={() => { deleteSignature(deleting.id); setDeleting(null) }}
        />
      )}
    </>
  )
}
