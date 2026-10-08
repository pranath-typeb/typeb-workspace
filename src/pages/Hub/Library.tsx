import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import HubShell from '../../components/HubShell'
import FilterBar from '../../components/FilterBar'
import EmptyState from '../../components/EmptyState'
import { StarIcon } from '../../components/icons'
import { fmtDate } from '../../components/HrParts'
import { useUrlParam, useUrlFlag } from '../../lib/useUrlState'
import { DOC_TYPES, HUB_DEPARTMENTS, toggleFavourite, useHub, type HubDoc } from '../../data/hub'

function matches(d: HubDoc, q: string): boolean {
  if (!q) return true
  // Search reads the text inside a document, not just its title.
  const text = [d.title, d.summary, d.tags.join(' '), d.sections.map((s) => `${s.heading} ${s.body ?? ''} ${(s.bullets ?? []).join(' ')}`).join(' ')].join(' ').toLowerCase()
  return text.includes(q)
}

export default function Library() {
  const { docs, favourites } = useHub()
  const published = useMemo(() => docs.filter((d) => d.status === 'Published'), [docs])
  const [dept, setDept] = useUrlParam('dept', 'All')
  const [type, setType] = useUrlParam('type', 'All')
  const [favsOnly, setFavsOnly] = useUrlFlag('favourites')
  const [search, setSearch] = useState('')

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    for (const d of published) c[d.department] = (c[d.department] ?? 0) + 1
    return c
  }, [published])

  const list = useMemo(() => {
    const q = search.trim().toLowerCase()
    return published
      .filter((d) => (dept === 'All' || d.department === dept) && (type === 'All' || d.type === type) && (!favsOnly || favourites.includes(d.id)) && matches(d, q))
      .sort((a, b) => b.updated.localeCompare(a.updated))
  }, [published, dept, type, favsOnly, favourites, search])

  return (
    <HubShell active="library">
      <div>
        <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Hub</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 620 }}>Everything the company has written down — SOPs, guides and policies, filed by the team that owns them. Search matches the text inside a document, not just its title.</div>
      </div>

      <div>
        <div className="pol-h" style={{ marginBottom: 8 }}>Departments</div>
        <div className="hub-depts">
          <button className={`hub-dept${dept === 'All' ? ' on' : ''}`} onClick={() => setDept('All')}>All <span className="mono">{published.length}</span></button>
          {HUB_DEPARTMENTS.map((d) => (
            <button key={d} className={`hub-dept${dept === d ? ' on' : ''}`} onClick={() => setDept(d)}>
              {d} <span className="mono">{counts[d] ?? 0}</span>
            </button>
          ))}
        </div>
      </div>

      <FilterBar
        search={{ value: search, onChange: setSearch, placeholder: 'Search the library' }}
        filters={[{ key: 'type', label: 'Type', options: [{ value: 'All', label: 'All types' }, ...DOC_TYPES.map((t) => ({ value: t, label: t }))], value: type, defaultValue: 'All', onChange: setType }]}
        toggles={[{ key: 'favourites', label: 'Favourites', value: favsOnly, onChange: setFavsOnly }]}
        count={`${list.length} ${list.length === 1 ? 'document' : 'documents'}`}
      />

      {list.length === 0 ? (
        <EmptyState title={favsOnly ? 'No favourites yet' : 'No documents match'} body={favsOnly ? 'Star a document to keep it handy here.' : 'Try a different search, department or type.'} />
      ) : (
        <div className="hub-grid">
          {list.map((d) => {
            const fav = favourites.includes(d.id)
            return (
              <Link key={d.id} to={`/hub/library/${d.id}`} className="hub-card">
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
                  <div className="hub-card-title">{d.title}</div>
                  <button
                    className="hub-star"
                    aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
                    aria-pressed={fav}
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      toggleFavourite(d.id)
                    }}
                  >
                    <StarIcon size={16} color={fav ? '#d97706' : 'currentColor'} filled={fav} />
                  </button>
                </div>
                <div className="hub-card-sum">{d.summary}</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span className="badge b-neutral">{d.department}</span>
                  <span className="badge b-neutral">{d.type}</span>
                </div>
                <div className="hub-card-meta">Updated {fmtDate(d.updated)} · v{d.version}</div>
              </Link>
            )
          })}
        </div>
      )}
    </HubShell>
  )
}
