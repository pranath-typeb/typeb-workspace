import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { IdBadgeIcon, EyeIcon, TrashIcon, DownloadIcon } from '../../components/icons'
import RequestLetterModal from '../../components/RequestLetterModal'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useLetterRequests, deleteLetterRequest, requestNumber, isDraftLetter, type LetterRequest } from '../../data/letters'
import { CURRENT_USER_ID } from '../../data/people'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function MyLetters() {
  const [requesting, setRequesting] = useState(false)
  const [deleting, setDeleting] = useState<LetterRequest | null>(null)
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState(1)
  const all = useLetterRequests().filter((r) => r.requestedBy === CURRENT_USER_ID)
  const pages = Math.max(1, Math.ceil(all.length / pageSize))
  const current = Math.min(page, pages)
  const requests = all.slice((current - 1) * pageSize, current * pageSize)

  const disabledIcon = (children: React.ReactNode, title: string) => (
    <span className="row-action-btn" aria-disabled="true" title={title} style={{ opacity: 0.35, cursor: 'not-allowed' }}>{children}</span>
  )

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="letters" />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>My Letters</span>
        <button className="btn-dark" onClick={() => setRequesting(true)}>New Request</button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Actions</th>
              <th className="th2">Request ID</th>
              <th className="th2">Type</th>
              <th className="th2">Status</th>
              <th className="th2">Required by</th>
              <th className="th2">Approver note</th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => {
              const issued = r.status === 'Issued'
              const draft = isDraftLetter(r)
              return (
                <tr key={r.id}>
                  <td className="td2" data-actions>
                    <div className="row-actions">
                      {issued ? (
                        <>
                          <Link to={`/hr/letters/${r.id}`} className="row-action-btn" aria-label="View" title="View">
                            <EyeIcon size={14} color="var(--color-text-secondary)" />
                          </Link>
                          <Link to={`/hr/letters/${r.id}?download=1`} className="row-action-btn" aria-label="Download" title="Download PDF">
                            <DownloadIcon size={14} color="var(--color-text-secondary)" />
                          </Link>
                        </>
                      ) : (
                        <>
                          {disabledIcon(<EyeIcon size={14} color="var(--color-text-secondary)" />, 'Available once issued')}
                          {disabledIcon(<DownloadIcon size={14} color="var(--color-text-secondary)" />, 'Available once issued')}
                        </>
                      )}
                      {r.status === 'Pending' && (
                        <button className="row-action-btn" onClick={() => setDeleting(r)} aria-label="Cancel request" title="Cancel request">
                          <TrashIcon size={14} color="var(--danger-fg)" />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="td2 mono" data-primary>{requestNumber(r.id)}</td>
                  <td className="td2" data-meta data-label="Type">{r.type}</td>
                  <td className="td2" data-status>
                    <span className={`badge ${issued ? 'b-pine' : r.status === 'Rejected' ? 'b-danger' : 'b-ember'}`}>{r.status === 'Pending' && draft ? 'In review' : r.status}</span>
                  </td>
                  <td className="td2" data-meta data-label="Required by">{r.requiredBy ? fmtDate(r.requiredBy) : '—'}</td>
                  <td className="td2 wrap" data-meta data-label="Approver note">{r.rejectReason ?? '—'}</td>
                </tr>
              )
            })}
            {requests.length === 0 && (
              <tr>
                <td className="td2" colSpan={6} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>No data available.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {all.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12, fontSize: 13, color: 'var(--color-text-secondary)' }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            Per page
            <select className="input" style={{ width: 80 }} value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1) }}>
              {[10, 20, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button className="btn-outline" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
            Page {current} of {pages}
            <button className="btn-outline" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
          </span>
        </div>
      )}

      {requesting && <RequestLetterModal requestedBy={CURRENT_USER_ID} onClose={() => setRequesting(false)} />}

      {deleting && (
        <ConfirmDialog
          title="Cancel this request?"
          message={`${requestNumber(deleting.id)} (${deleting.type}) will be withdrawn before People Operations reviews it.`}
          confirmLabel="Cancel request"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteLetterRequest(deleting.id)
            setDeleting(null)
          }}
        />
      )}
    </AppShell>
  )
}
