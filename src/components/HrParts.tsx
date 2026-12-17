import type { ReactNode } from 'react'
import { CheckIcon, CloseIcon } from './icons'

export const fmtUsd = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`

export function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

// The row of headline numbers at the top of a page (swipes sideways on phones — see .stat-strip).
export function StatStrip({ items }: { items: Array<{ label: string; value: string | number; sub: string }> }) {
  return (
    <div className="stat-strip" style={{ display: 'flex', border: '1px solid var(--color-border-default)', borderRadius: 14, overflow: 'hidden' }}>
      {items.map((s, i, arr) => (
        <div key={s.label} style={{ flex: 1, padding: '16px 20px', borderRight: i < arr.length - 1 ? '1px solid var(--color-border-subtle)' : 'none' }}>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.8px', textTransform: 'uppercase', color: 'var(--muted-label)' }}>{s.label}</div>
          <div style={{ fontSize: 24, fontWeight: 500, letterSpacing: '-0.48px', marginTop: 8 }}>{s.value}</div>
          <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted-label)' }}>{s.sub}</div>
        </div>
      ))}
    </div>
  )
}

// A bottom-sheet on phones, a centred card on desktop (the shared .modal handles both).
export function Sheet({ title, onClose, children, footer, width = 460 }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; width?: number }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal hp-sheet" style={{ width }} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{title}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>
        {children}
        {footer && <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>{footer}</div>}
      </div>
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <div>
      <div className="field-label">{label}</div>
      {children}
      {hint && <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', marginTop: 6 }}>{hint}</div>}
    </div>
  )
}

export function ViewField({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <div className="field-label">{label}</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>{value}</div>
    </div>
  )
}

// A progress track: done steps ticked, the current one highlighted, the rest muted.
export function Steps({ steps, current, failed }: { steps: string[]; current: number; failed?: boolean }) {
  return (
    <ol className="hp-steps">
      {steps.map((s, i) => {
        const done = !failed && i < current
        const now = i === current
        return (
          <li key={s} className={`${done ? 'done' : ''}${now ? (failed ? ' fail' : ' now') : ''}`}>
            <span className="hp-step-dot">{done ? <CheckIcon size={11} color="currentColor" /> : failed && now ? <CloseIcon size={11} color="currentColor" /> : i + 1}</span>
            <span className="hp-step-label">{s}</span>
          </li>
        )
      })}
    </ol>
  )
}
