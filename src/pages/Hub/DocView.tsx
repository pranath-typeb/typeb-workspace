import { Link, useParams } from 'react-router-dom'
import HubShell from '../../components/HubShell'
import Breadcrumb from '../../components/Breadcrumb'
import EmptyState from '../../components/EmptyState'
import { StarIcon } from '../../components/icons'
import { fmtDate } from '../../components/HrParts'
import { personById } from '../../data/people'
import { toggleFavourite, useHub } from '../../data/hub'
import { useCan } from '../../data/access'

export default function DocView() {
  const { id } = useParams()
  const { docs, favourites } = useHub()
  const canManage = useCan('hub.manage')
  const doc = docs.find((d) => d.id === id)
  if (!doc || (doc.status !== 'Published' && !canManage)) {
    return (
      <HubShell active="library">
        <Breadcrumb items={[{ label: 'Hub', to: '/hub' }, { label: 'Not found' }]} />
        <EmptyState title="Document not available" body="It is not published, or the link is wrong. Ask whoever shared it to publish it or send a new link." />
      </HubShell>
    )
  }
  const owner = personById(doc.ownerId)
  const fav = favourites.includes(doc.id)
  const related = docs.filter((d) => d.status === 'Published' && d.id !== doc.id && (d.department === doc.department || d.tags.some((t) => doc.tags.includes(t)))).slice(0, 4)
  return (
    <HubShell active="library">
      <Breadcrumb items={[{ label: 'Hub', to: '/hub' }, { label: doc.title }]} />
      <div className="pol-layout">
        <article className="pol-doc">
          <header>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              <span className="badge b-neutral">{doc.department}</span>
              <span className="badge b-neutral">{doc.type}</span>
              <span className="badge b-neutral mono">v{doc.version}</span>
              {doc.status !== 'Published' && <span className="badge b-ember">{doc.status}</span>}
            </div>
            <h1 className="serif pol-doc-title">{doc.title}</h1>
            <div className="pol-doc-meta">Updated {fmtDate(doc.updated)}{owner ? ` · Owner: ${owner.name}` : ''}</div>
          </header>
          <div className="pol-doc-body pol-lead">{doc.summary}</div>
          {doc.sections.map((s) => (
            <section key={s.heading} className="pol-sec">
              <h2>{s.heading}</h2>
              {s.body && <p>{s.body}</p>}
              {s.bullets && (
                <ul>
                  {s.bullets.map((b) => (
                    <li key={b}>{b}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>
        <aside className="pol-rail">
          <section className="pol-rail-card">
            <button className="btn-outline" style={{ width: '100%', justifyContent: 'center', gap: 8 }} onClick={() => toggleFavourite(doc.id)} aria-pressed={fav}>
              <StarIcon size={14} color={fav ? '#d97706' : 'currentColor'} filled={fav} /> {fav ? 'In your favourites' : 'Add to favourites'}
            </button>
          </section>
          {doc.tags.length > 0 && (
            <section className="pol-rail-card">
              <div className="pol-rail-h">Tags</div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {doc.tags.map((t) => (
                  <span key={t} className="badge b-neutral">{t}</span>
                ))}
              </div>
            </section>
          )}
          {related.length > 0 && (
            <section className="pol-rail-card">
              <div className="pol-rail-h">Related</div>
              <div className="pol-rel">
                {related.map((r) => (
                  <Link key={r.id} to={`/hub/library/${r.id}`}>{r.title}</Link>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </HubShell>
  )
}
