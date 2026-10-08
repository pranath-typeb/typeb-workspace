import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronRightIcon, CheckIcon, CloseIcon, LinkIcon, PlusIcon } from './icons'
import { Field, Sheet } from './HrParts'
import { categoryColor, useCalendarEvents } from '../data/calendarEvents'
import { LINK_CATALOG, addQuickLink, removeQuickLink, useQuickLinks } from '../data/quickLinks'

const card = { border: '1px solid var(--color-border-subtle)', borderRadius: 12, padding: 21, display: 'flex', flexDirection: 'column' as const, gap: 14 }
const label = { fontSize: 10, fontWeight: 600, color: 'var(--color-text-secondary)', letterSpacing: '0.08em', textTransform: 'uppercase' as const }
const linkStyle = { display: 'flex', alignItems: 'center', gap: 2, fontSize: 12, fontWeight: 600, color: 'inherit', background: 'none', textDecoration: 'none' }

function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function TodayCard({ order }: { order?: number }) {
  const events = useCalendarEvents()
  const today = ymd(new Date())
  const list = events.filter((e) => e.date === today && e.category !== 'Employee Leave')
  return (
    <div className="dash-card" style={{ ...card, order }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={label}>Today's meetings &amp; events</div>
        <a href="https://meet.google.com" target="_blank" rel="noreferrer" style={linkStyle}>
          Open Meet <ChevronRightIcon size={12} color="var(--color-text-primary)" />
        </a>
      </div>
      {list.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Nothing scheduled today.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {list.map((e) => (
            <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ width: 8, height: 8, borderRadius: '50%', background: categoryColor[e.category], flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{e.title}</div>
                <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{[e.category, e.detail].filter(Boolean).join(' · ')}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export function QuickLinksCard({ order }: { order?: number }) {
  const links = useQuickLinks()
  const [open, setOpen] = useState(false)
  return (
    <div className="dash-card" style={{ ...card, order }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={label}>Quick links</div>
        <button style={linkStyle} onClick={() => setOpen(true)}>
          View all <ChevronRightIcon size={12} color="var(--color-text-primary)" />
        </button>
      </div>
      {links.length === 0 ? (
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
          No shortcuts yet.{' '}
          <button style={{ fontWeight: 600, textDecoration: 'underline' }} onClick={() => setOpen(true)}>Add some</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {links.map((l) =>
            /^https?:/.test(l.to) ? (
              <a key={l.id} href={l.to} target="_blank" rel="noreferrer" className="hp-chip">{l.label}</a>
            ) : (
              <Link key={l.id} to={l.to} className="hp-chip">{l.label}</Link>
            ),
          )}
        </div>
      )}
      {open && <LinksSheet onClose={() => setOpen(false)} />}
    </div>
  )
}

function LinksSheet({ onClose }: { onClose: () => void }) {
  const links = useQuickLinks()
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const validUrl = /^https?:\/\/.+\..+/.test(url)
  return (
    <Sheet title="Quick links" onClose={onClose} footer={<button className="btn-dark" onClick={onClose}>Done</button>}>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Pin the pages you open most. They show on your dashboard.</div>
      <div className="hp-chips">
        {LINK_CATALOG.map((c) => {
          const on = links.some((l) => l.to === c.to)
          return (
            <button key={c.id} type="button" className={`hp-chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => (on ? removeQuickLink(c.to) : addQuickLink({ label: c.label, to: c.to }))} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              {on ? <CheckIcon size={12} color="currentColor" /> : <PlusIcon size={12} color="currentColor" />} {c.label}
            </button>
          )
        })}
      </div>
      {links.filter((l) => /^https?:/.test(l.to)).length > 0 && (
        <Field label="Your own links">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {links.filter((l) => /^https?:/.test(l.to)).map((l) => (
              <div key={l.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: 13 }}>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{l.label} <span style={{ color: 'var(--color-text-tertiary)' }}>· {l.to}</span></span>
                <button aria-label={`Remove ${l.label}`} onClick={() => removeQuickLink(l.to)}><CloseIcon size={14} color="var(--color-text-secondary)" /></button>
              </div>
            ))}
          </div>
        </Field>
      )}
      <Field label="Add your own">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input className="input" style={{ flex: '1 1 120px' }} placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
          <input className="input" style={{ flex: '2 1 180px' }} placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn-outline" disabled={!name.trim() || !validUrl} onClick={() => { addQuickLink({ label: name.trim(), to: url.trim() }); setName(''); setUrl('') }}>
            <LinkIcon size={14} color="currentColor" /> Add
          </button>
        </div>
      </Field>
    </Sheet>
  )
}
