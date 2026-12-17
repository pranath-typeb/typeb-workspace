import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import HubShell from '../../components/HubShell'
import FilterBar from '../../components/FilterBar'
import EmptyState from '../../components/EmptyState'
import SearchableSelect from '../../components/SearchableSelect'
import { Field, Sheet } from '../../components/HrParts'
import { LinkIcon, PlusIcon, CheckIcon } from '../../components/icons'
import { personById } from '../../data/people'
import { useUrlParam } from '../../lib/useUrlState'
import { showToast } from '../../data/toast'
import { HUB_DEPARTMENTS, KNOWLEDGE_TYPES, addKnowledge, setProgress, useHub, type KnowledgeItem, type KnowledgeType, type HubDepartment } from '../../data/hub'

const dur = (m?: number) => (!m ? '' : m >= 60 ? `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}` : `${m}m`)

export default function Knowledge() {
  const { items, progress } = useHub()
  const [folder, setFolder] = useUrlParam('folder', 'All')
  const [type, setType] = useUrlParam('type', 'All')
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)

  const byFolder = useMemo(() => {
    const c: Record<string, number> = {}
    for (const i of items) c[i.folder] = (c[i.folder] ?? 0) + 1
    return c
  }, [items])

  const forYou = items.filter((i) => progress[i.id] === 'Started')
  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return items.filter((i) => (folder === 'All' || i.folder === folder) && (type === 'All' || i.type === type) && (!q || `${i.title} ${i.provider}`.toLowerCase().includes(q)))
  }, [items, folder, type, search])
  const browsing = folder !== 'All' || type !== 'All' || search.trim() !== ''

  return (
    <HubShell active="knowledge">
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Knowledge</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 620 }}>Playlists, courses and write-ups, organised by the folder they belong to. What you have started is kept where you left it.</div>
        </div>
        <button className="btn-dark" onClick={() => setAdding(true)}><LinkIcon size={14} color="currentColor" /> Add from a link</button>
      </div>

      <FilterBar
        search={{ value: search, onChange: setSearch, placeholder: 'Search knowledge' }}
        filters={[
          { key: 'folder', label: 'Folder', options: [{ value: 'All', label: 'All folders' }, ...HUB_DEPARTMENTS.map((d) => ({ value: d, label: d }))], value: folder, defaultValue: 'All', onChange: setFolder },
          { key: 'type', label: 'Type', options: [{ value: 'All', label: 'All types' }, ...KNOWLEDGE_TYPES.map((t) => ({ value: t, label: t }))], value: type, defaultValue: 'All', onChange: setType },
        ]}
        count={`${list.length} item${list.length === 1 ? '' : 's'}`}
      />

      {!browsing && forYou.length > 0 && (
        <section>
          <div className="pol-h" style={{ marginBottom: 10 }}>For you · keep going</div>
          <div className="hub-grid">{forYou.map((i) => <ItemCard key={i.id} item={i} state={progress[i.id]} />)}</div>
        </section>
      )}

      {!browsing && (
        <section>
          <div className="pol-h" style={{ marginBottom: 10 }}>Your folders</div>
          <div className="hub-folders">
            {HUB_DEPARTMENTS.map((d) => (
              <button key={d} className="hub-folder" onClick={() => setFolder(d)}>
                <span style={{ fontSize: 14, fontWeight: 650 }}>{d}</span>
                <span style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>{byFolder[d] ?? 0} item{(byFolder[d] ?? 0) === 1 ? '' : 's'}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {browsing && (list.length === 0 ? <EmptyState title="Nothing here yet" body="Add a course, playlist or write-up with “Add from a link”." /> : <div className="hub-grid">{list.map((i) => <ItemCard key={i.id} item={i} state={progress[i.id]} />)}</div>)}

      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 650 }}>Need a seat on Coursera or Udemy?</div>
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>The company holds team plans. Ask through Shared access — logins are never posted here.</div>
        </div>
        <Link to="/hub/access" className="btn-outline">Shared access</Link>
      </div>

      {adding && <AddSheet onClose={() => setAdding(false)} defaultFolder={folder !== 'All' ? (folder as HubDepartment) : 'Common'} />}
    </HubShell>
  )
}

function ItemCard({ item, state }: { item: KnowledgeItem; state?: 'Started' | 'Done' }) {
  const by = personById(item.addedBy)
  return (
    <div className="hub-card">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        <span className="badge b-neutral">{item.type}</span>
        <span className="badge b-neutral">{item.folder}</span>
        {state === 'Done' && <span className="badge b-pine">Done</span>}
        {state === 'Started' && <span className="badge b-ember">In progress</span>}
      </div>
      <a href={item.url} target="_blank" rel="noreferrer" className="hub-card-title" style={{ color: 'inherit' }} onClick={() => !state && setProgress(item.id, 'Started')}>{item.title}</a>
      <div className="hub-card-sum" style={{ flex: 1 }}>{item.provider}{item.minutes ? ` · ${dur(item.minutes)}` : ''}{by ? ` · added by ${by.name}` : ''}</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <a href={item.url} target="_blank" rel="noreferrer" className="btn-outline" style={{ flex: 1, justifyContent: 'center', fontSize: 12, padding: '6px 10px' }} onClick={() => !state && setProgress(item.id, 'Started')}>Open</a>
        {state === 'Done' ? (
          <button className="btn-outline" style={{ fontSize: 12, padding: '6px 10px' }} onClick={() => setProgress(item.id, null)}>Reset</button>
        ) : (
          <button className="btn-outline" style={{ fontSize: 12, padding: '6px 10px', gap: 6 }} onClick={() => setProgress(item.id, 'Done')}><CheckIcon size={12} color="currentColor" /> Mark done</button>
        )}
      </div>
    </div>
  )
}

function AddSheet({ onClose, defaultFolder }: { onClose: () => void; defaultFolder: HubDepartment }) {
  const [url, setUrl] = useState('')
  const [title, setTitle] = useState('')
  const [type, setType] = useState<KnowledgeType>('Write-up')
  const [folder, setFolder] = useState<HubDepartment>(defaultFolder)
  let host = ''
  try {
    host = new URL(url).hostname.replace(/^www\./, '')
  } catch {
    host = ''
  }
  const valid = !!host && title.trim().length > 2
  return (
    <Sheet
      title="Add from a link"
      onClose={onClose}
      footer={
        <>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!valid} onClick={() => { addKnowledge({ title: title.trim(), url, type, folder, provider: host }); showToast('Added to Knowledge', 'success'); onClose() }}>
            <PlusIcon size={13} color="currentColor" /> Add
          </button>
        </>
      }
    >
      <Field label="Link" hint={host ? `From ${host}` : 'Paste the address of a course, video or article'}>
        <input className="input" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} />
      </Field>
      <Field label="Title"><input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What should people call it?" /></Field>
      <div style={{ display: 'flex', gap: 12 }}>
        <div style={{ flex: 1 }}><Field label="Type"><SearchableSelect value={type} onChange={(v) => setType(v as KnowledgeType)} options={KNOWLEDGE_TYPES.map((t) => ({ value: t, label: t }))} ariaLabel="Type" /></Field></div>
        <div style={{ flex: 1 }}><Field label="Folder"><SearchableSelect value={folder} onChange={(v) => setFolder(v as HubDepartment)} options={HUB_DEPARTMENTS.map((d) => ({ value: d, label: d }))} ariaLabel="Folder" /></Field></div>
      </div>
    </Sheet>
  )
}
