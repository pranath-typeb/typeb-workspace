import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import Breadcrumb from '../../components/Breadcrumb'
import { Select } from '../../components/SearchableSelect'
import { IdBadgeIcon } from '../../components/icons'
import { blockStyle } from '../../components/LetterBlocksPanel'
import { useLetterTemplates } from '../../data/letterTemplates'
import {
  DEFAULT_TEMPLATE_HTML, PLACEHOLDERS, saveTemplateContent, templateContentById, useLetterBlocks, type LetterBlock,
} from '../../data/letterAssets'
import { showToast } from '../../data/toast'

// HR-authored markup only, but strip anything executable before it's stored and re-rendered.
function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, style, iframe, object, embed, link, meta').forEach((n) => n.remove())
  doc.body.querySelectorAll('*').forEach((el) => {
    for (const attr of [...el.attributes]) {
      if (/^on/i.test(attr.name) || (/^(href|src)$/i.test(attr.name) && /^\s*javascript:/i.test(attr.value))) el.removeAttribute(attr.name)
    }
  })
  return doc.body.innerHTML
}

const FONTS = ['DM Sans', 'Manrope', 'Georgia', 'Times New Roman', 'Courier New']
const SIZES = [10, 11, 12, 14, 16, 18, 24]

export default function TemplateEditor() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const template = useLetterTemplates().find((t) => t.id === id)
  const blocks = useLetterBlocks()
  const stored = id ? templateContentById(id) : undefined
  const editor = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<'Home' | 'Insert' | 'Page'>('Home')
  const [headerId, setHeaderId] = useState(stored?.headerId ?? 'hdr-default')
  const [footerId, setFooterId] = useState(stored?.footerId ?? 'ftr-default')
  const [margin, setMargin] = useState(stored?.marginPx ?? 44)
  const [size, setSize] = useState(12)
  const [font, setFont] = useState('DM Sans')
  const [color, setColor] = useState('#111111')
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    if (editor.current && template) {
      editor.current.innerHTML = stored?.html ?? DEFAULT_TEMPLATE_HTML[template.letterType] ?? '<p></p>'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template?.id])

  const shell = (children: React.ReactNode) => (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="templates" />}>
      {children}
    </AppShell>
  )

  if (!template) {
    return shell(
      <>
        <div className="page-title">Templates</div>
        <div className="card"><div style={{ fontWeight: 600, marginBottom: 8 }}>We couldn't find that template.</div><Link to="/hr/templates" className="btn-outline">Back to Templates</Link></div>
      </>,
    )
  }

  function cmd(name: string, value?: string) {
    editor.current?.focus()
    document.execCommand('styleWithCSS', false, 'true')
    document.execCommand(name, false, value)
    setDirty(true)
  }
  function insertHtml(html: string) {
    editor.current?.focus()
    document.execCommand('insertHTML', false, html)
    setDirty(true)
  }
  function save() {
    saveTemplateContent({ id: template!.id, html: sanitize(editor.current?.innerHTML ?? ''), headerId, footerId, marginPx: margin })
    setDirty(false)
    showToast('Template saved', 'success')
    navigate('/hr/templates')
  }

  const tb = (label: string, title: string, onClick: () => void, style?: React.CSSProperties) => (
    <button key={title} title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={onClick} style={{ minWidth: 30, height: 30, borderRadius: 6, fontSize: 13, ...style }} className="btn-outline">{label}</button>
  )
  const headers = blocks.filter((b) => b.kind === 'header')
  const footers = blocks.filter((b) => b.kind === 'footer')

  return shell(
    <>
      <div className="page-title">Templates</div>
      <Breadcrumb items={[{ label: 'Templates', to: '/hr/templates' }, { label: template.name }]} />

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', fontSize: 16, fontWeight: 600 }}>Edit template</div>
        <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)', padding: '0 12px' }}>
          {(['Home', 'Insert', 'Page'] as const).map((t) => (
            <button key={t} onClick={() => setTab(t)} style={{ padding: '10px 14px', fontSize: 13, fontWeight: 600, borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent', color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)' }}>{t}</button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid var(--color-border-default)' }}>
          {tab === 'Home' && (
            <>
              <Select className="input" style={{ width: 130 }} value={font} onChange={(e) => { setFont(e.target.value); cmd('fontName', e.target.value) }}>
                {FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
              </Select>
              <Select className="input" style={{ width: 80 }} value={String(size)} onChange={(e) => { const n = Number(e.target.value); setSize(n); cmd('fontSize', String(n <= 10 ? 1 : n <= 12 ? 2 : n <= 14 ? 3 : n <= 16 ? 4 : n <= 18 ? 5 : 6)) }}>
                {SIZES.map((s) => <option key={s} value={s}>{s}</option>)}
              </Select>
              {tb('B', 'Bold', () => cmd('bold'), { fontWeight: 700 })}
              {tb('I', 'Italic', () => cmd('italic'), { fontStyle: 'italic' })}
              {tb('U', 'Underline', () => cmd('underline'), { textDecoration: 'underline' })}
              {tb('S', 'Strikethrough', () => cmd('strikeThrough'), { textDecoration: 'line-through' })}
              {tb('x₂', 'Subscript', () => cmd('subscript'))}
              {tb('x²', 'Superscript', () => cmd('superscript'))}
              {tb('🔗', 'Link', () => { const u = window.prompt('Link URL (https://…)'); if (u && /^(https?:|mailto:)/i.test(u)) cmd('createLink', u) })}
              <input type="color" aria-label="Text colour" value={color} onChange={(e) => { setColor(e.target.value); cmd('foreColor', e.target.value) }} style={{ width: 30, height: 30, padding: 2, border: 'none', background: 'none' }} />
              <span style={{ width: 1, height: 22, background: 'var(--color-border-default)' }} />
              {tb('• List', 'Bulleted list', () => cmd('insertUnorderedList'))}
              {tb('1. List', 'Numbered list', () => cmd('insertOrderedList'))}
              {tb('⇤', 'Outdent', () => cmd('outdent'))}
              {tb('⇥', 'Indent', () => cmd('indent'))}
              {tb('Left', 'Align left', () => cmd('justifyLeft'))}
              {tb('Centre', 'Align centre', () => cmd('justifyCenter'))}
              {tb('Right', 'Align right', () => cmd('justifyRight'))}
              {tb('Justify', 'Justify', () => cmd('justifyFull'))}
              <span style={{ flex: 1 }} />
              {tb('↶', 'Undo', () => cmd('undo'))}
              {tb('↷', 'Redo', () => cmd('redo'))}
            </>
          )}
          {tab === 'Insert' && (
            <>
              <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>Placeholders fill in from the employee and request:</div>
              {PLACEHOLDERS.map((p) => (
                <button key={p} className="btn-outline" style={{ height: 30, fontSize: 12 }} onMouseDown={(e) => e.preventDefault()} onClick={() => insertHtml(p)}>{p}</button>
              ))}
              <span style={{ width: 1, height: 22, background: 'var(--color-border-default)' }} />
              {tb('― Line', 'Horizontal line', () => insertHtml('<hr>'))}
            </>
          )}
          {tab === 'Page' && (
            <>
              <div>
                <div className="field-label">Header</div>
                <Select className="input" style={{ width: 220 }} value={headerId} onChange={(e) => { setHeaderId(e.target.value); setDirty(true) }}>
                  <option value="">No header</option>
                  {headers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </div>
              <div>
                <div className="field-label">Footer</div>
                <Select className="input" style={{ width: 220 }} value={footerId} onChange={(e) => { setFooterId(e.target.value); setDirty(true) }}>
                  <option value="">No footer</option>
                  {footers.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </Select>
              </div>
              <div>
                <div className="field-label">Side margin (px)</div>
                <input className="input" type="number" min={16} max={96} style={{ width: 110 }} value={margin} onChange={(e) => { setMargin(Number(e.target.value) || 44); setDirty(true) }} />
              </div>
            </>
          )}
        </div>

        <div style={{ background: 'var(--color-background-subtle)', padding: 24 }}>
          <div style={{ maxWidth: 680, margin: '0 auto', background: '#fff', color: '#111', borderRadius: 10, border: '1px solid #ececee', padding: `24px ${margin}px`, display: 'flex', flexDirection: 'column', gap: 12 }}>
            {letterHeader(headers, headerId, 'header')}
            <div
              ref={editor}
              contentEditable
              suppressContentEditableWarning
              onInput={() => setDirty(true)}
              style={{ minHeight: 360, outline: 'none', fontSize: 13, lineHeight: 1.7 }}
            />
            {letterHeader(footers, footerId, 'footer')}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 20px', borderTop: '1px solid var(--color-border-default)' }}>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{dirty ? 'Unsaved changes' : 'All changes saved'}</div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button className="btn-outline" onClick={() => navigate('/hr/templates')}>Cancel</button>
            <button className="btn-dark" onClick={save}>Update &amp; save</button>
          </div>
        </div>
      </div>
    </>,
  )
}

function letterHeader(list: LetterBlock[], id: string, kind: 'header' | 'footer') {
  const b = list.find((x) => x.id === id)
  if (!b) return null
  return <div style={blockStyle(b, kind)} dangerouslySetInnerHTML={{ __html: b.html }} />
}
