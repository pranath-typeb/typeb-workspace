import { useState } from 'react'
import { Link } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { IdBadgeIcon, EyeIcon, TrashIcon, PlusIcon } from '../../components/icons'
import RequestLetterModal from '../../components/RequestLetterModal'
import ConfirmDialog from '../../components/ConfirmDialog'
import { useLetterRequests, deleteLetterRequest, type LetterRequest } from '../../data/letters'
import { CURRENT_USER_ID } from '../../data/people'

function fmtDate(iso: string): string {
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function MyLetters() {
  const [requesting, setRequesting] = useState(false)
  const [deleting, setDeleting] = useState<LetterRequest | null>(null)
  const requests = useLetterRequests().filter((r) => r.requestedBy === CURRENT_USER_ID)

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="letters" />}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }} className="page-title">
        <span>My Letters</span>
      </div>

      <div className="card" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
        Request an official letter — People Operations reviews it, and once it's issued you can view and download it as a PDF.
      </div>

      <div>
        <button className="btn-dark" onClick={() => setRequesting(true)}>
          <PlusIcon size={14} color="var(--color-text-inverse)" /> Request a letter
        </button>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2">Type</th>
              <th className="th2">Requested</th>
              <th className="th2">Purpose</th>
              <th className="th2">Required by</th>
              <th className="th2">Status</th>
              <th className="th2"></th>
            </tr>
          </thead>
          <tbody>
            {requests.map((r) => (
              <tr key={r.id}>
                <td className="td2" data-primary>{r.type}</td>
                <td className="td2" data-meta data-label="Requested">{fmtDate(r.requestedAt)}</td>
                <td className="td2 wrap" data-meta data-label="Purpose">{r.purpose ?? '—'}</td>
                <td className="td2" data-meta data-label="Required by">{r.requiredBy ? fmtDate(r.requiredBy) : '—'}</td>
                <td className="td2" data-status>
                  <span className={`badge ${r.status === 'Issued' ? 'b-pine' : r.status === 'Rejected' ? 'b-danger' : 'b-ember'}`}>{r.status}</span>
                  {r.status === 'Rejected' && r.rejectReason && <div style={{ fontSize: 11, color: 'var(--color-text-secondary)', marginTop: 4 }}>{r.rejectReason}</div>}
                </td>
                <td className="td2" data-actions>
                  <div className="row-actions">
                    {r.status === 'Issued' ? (
                      <Link to={`/hr/letters/${r.id}`} className="row-action-btn" aria-label="View" title="View & download">
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </Link>
                    ) : (
                      <span className="row-action-btn" aria-label="Not issued yet" title="Available once issued" style={{ opacity: 0.35, cursor: 'not-allowed' }}>
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </span>
                    )}
                    <button className="row-action-btn" onClick={() => setDeleting(r)} aria-label="Delete" title="Delete">
                      <TrashIcon size={14} color="var(--color-status-danger)" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {requests.length === 0 && (
              <tr>
                <td className="td2" colSpan={6} style={{ color: 'var(--color-text-secondary)' }}>No letters requested yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {requesting && (
        <RequestLetterModal requestedBy={CURRENT_USER_ID} onClose={() => setRequesting(false)} />
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete this letter?"
          message={`This will remove the ${deleting.type} requested on ${fmtDate(deleting.requestedAt)}.`}
          confirmLabel="Delete"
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
