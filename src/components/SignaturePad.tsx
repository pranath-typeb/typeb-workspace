import { useEffect, useRef, useState } from 'react'
import { CloseIcon } from './icons'
import { SIGNATURE_FONTS, newId, saveSignature, type Signature, type SignatureKind } from '../data/letterAssets'
import { showToast } from '../data/toast'

interface Props {
  ownerId: string
  editing?: Signature
  onClose: () => void
  onSaved?: (s: Signature) => void
}

const W = 460
const H = 160

export default function SignaturePad({ ownerId, editing, onClose, onSaved }: Props) {
  const [kind, setKind] = useState<SignatureKind>(editing?.kind ?? 'draw')
  const [name, setName] = useState(editing?.name ?? '')
  const [typed, setTyped] = useState(editing?.kind === 'type' ? editing.value : '')
  const [font, setFont] = useState(editing?.font ?? SIGNATURE_FONTS[0])
  const [upload, setUpload] = useState(editing?.kind === 'upload' ? editing.value : '')
  const [drawn, setDrawn] = useState(editing?.kind === 'draw' ? editing.value : '')
  const canvas = useRef<HTMLCanvasElement>(null)
  const drawing = useRef(false)

  useEffect(() => {
    if (kind !== 'draw') return
    const c = canvas.current
    if (!c) return
    const ctx = c.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, W, H)
    if (drawn) {
      const img = new Image()
      img.onload = () => ctx.drawImage(img, 0, 0, W, H)
      img.src = drawn
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind])

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const r = e.currentTarget.getBoundingClientRect()
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }
  }
  function down(e: React.PointerEvent<HTMLCanvasElement>) {
    const ctx = e.currentTarget.getContext('2d')
    if (!ctx) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const { x, y } = pos(e)
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.strokeStyle = '#111'
    ctx.beginPath()
    ctx.moveTo(x, y)
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    const ctx = e.currentTarget.getContext('2d')
    if (!ctx) return
    const { x, y } = pos(e)
    ctx.lineTo(x, y)
    ctx.stroke()
  }
  function up(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing.current) return
    drawing.current = false
    setDrawn(e.currentTarget.toDataURL('image/png'))
  }
  function clear() {
    canvas.current?.getContext('2d')?.clearRect(0, 0, W, H)
    setDrawn('')
  }

  function pickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0]
    if (!f) return
    if (!f.type.startsWith('image/')) return showToast('Please choose an image file', 'danger')
    if (f.size > 1_000_000) return showToast('Image must be under 1 MB', 'danger')
    const reader = new FileReader()
    reader.onload = () => setUpload(String(reader.result))
    reader.readAsDataURL(f)
  }

  const value = kind === 'draw' ? drawn : kind === 'type' ? typed.trim() : upload
  const canSave = name.trim().length > 0 && value.length > 0

  function save() {
    if (!canSave) return
    const s: Signature = {
      id: editing?.id ?? newId('sg'),
      ownerId,
      name: name.trim(),
      kind,
      value,
      font: kind === 'type' ? font : undefined,
      createdAt: editing?.createdAt ?? new Date().toISOString().slice(0, 10),
    }
    saveSignature(s)
    showToast(editing ? 'Signature updated' : 'Signature saved', 'success')
    onSaved?.(s)
    onClose()
  }

  const tabs: Array<{ id: SignatureKind; label: string }> = [
    { id: 'draw', label: 'Draw' },
    { id: 'type', label: 'Type' },
    { id: 'upload', label: 'Upload' },
  ]

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ width: 520 }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{editing ? 'Edit signature' : 'Add signature'}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>

        <div>
          <div className="field-label">Name</div>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. My formal signature" />
        </div>

        <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setKind(t.id)}
              style={{
                padding: '8px 14px', fontSize: 13, fontWeight: 600,
                borderBottom: kind === t.id ? '2px solid var(--color-text-primary)' : '2px solid transparent',
                color: kind === t.id ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {kind === 'draw' && (
          <div>
            <canvas
              ref={canvas}
              width={W}
              height={H}
              onPointerDown={down}
              onPointerMove={move}
              onPointerUp={up}
              style={{ width: '100%', aspectRatio: `${W}/${H}`, border: '1px dashed var(--color-border-default)', borderRadius: 10, background: '#fff', touchAction: 'none', cursor: 'crosshair' }}
            />
            <button className="btn-outline" style={{ marginTop: 8 }} onClick={clear}>Clear</button>
          </div>
        )}

        {kind === 'type' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input className="input" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder="Type your name" />
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {SIGNATURE_FONTS.map((f) => (
                <button
                  key={f}
                  onClick={() => setFont(f)}
                  style={{ padding: '8px 14px', borderRadius: 10, border: `1px solid ${font === f ? 'var(--color-text-primary)' : 'var(--color-border-default)'}`, fontFamily: `'${f}', cursive`, fontSize: 22, background: '#fff', color: '#111' }}
                >
                  {typed.trim() || 'Signature'}
                </button>
              ))}
            </div>
          </div>
        )}

        {kind === 'upload' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input type="file" accept="image/*" onChange={pickFile} />
            {upload && <img src={upload} alt="Uploaded signature" style={{ maxHeight: 120, maxWidth: '100%', objectFit: 'contain', background: '#fff', borderRadius: 10, border: '1px solid var(--color-border-default)', padding: 8 }} />}
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>PNG or JPG with a plain background, under 1 MB.</div>
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!canSave} onClick={save}>{editing ? 'Save changes' : 'Save & add'}</button>
        </div>
      </div>
    </div>
  )
}

export function SignatureImage({ signature, height = 40 }: { signature: Signature; height?: number }) {
  if (signature.kind === 'type') {
    return <span style={{ fontFamily: `'${signature.font ?? 'Caveat'}', cursive`, fontSize: height * 0.8, lineHeight: 1, color: '#111' }}>{signature.value}</span>
  }
  return <img src={signature.value} alt={signature.name} style={{ height, maxWidth: 220, objectFit: 'contain' }} />
}
