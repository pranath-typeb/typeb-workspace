import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import { IdBadgeIcon, EyeIcon, EditIcon, TrashIcon, CloseIcon } from '../../components/icons'
import RequestLeaveModal from '../../components/RequestLeaveModal'
import ConfirmDialog from '../../components/ConfirmDialog'
import { avatarContent } from '../../components/Avatar'
import {
  useLeaveRequests,
  deleteLeaveRequest,
  leaveCycleFor,
  leaveEndDate,
  PTO_TOTAL_ACCRUED,
  PTO_TOTAL_USED,
  LIEU_GRANTED,
  type LeaveRequest,
  type LeaveStatus,
  type TrackStatus,
} from '../../data/leave'
import { CURRENT_USER_ID, personById } from '../../data/people'

const statusBadge: Record<LeaveStatus, string> = {
  Approved: 'b-pine',
  Pending: 'b-ember',
  Rejected: 'b-danger',
}

const trackBadge: Record<TrackStatus, string> = {
  Approved: 'b-pine',
  Pending: 'b-ember',
  Rejected: 'b-danger',
  'N/A': 'b-neutral',
}

type Tab = 'Leave Requests' | 'LIEU Requests'

function TrackBadge({ status, name }: { status?: TrackStatus; name?: string }) {
  const s = status ?? 'Pending'
  if (s === 'N/A') return <span className="badge b-neutral">N/A</span>
  return <span className={`badge ${trackBadge[s]}`}>{s}{name ? ` · ${name}` : ''}</span>
}

export default function MyLeave() {
  const me = personById(CURRENT_USER_ID)!
  const [modalType, setModalType] = useState<'PTO' | 'LIEU' | null>(null)
  const [editing, setEditing] = useState<LeaveRequest | null>(null)
  const [viewing, setViewing] = useState<LeaveRequest | null>(null)
  const [deleting, setDeleting] = useState<LeaveRequest | null>(null)
  const [tab, setTab] = useState<Tab>('Leave Requests')
  const allRequests = useLeaveRequests()

  // My Leave shows only the signed-in person's own requests — not the whole team's.
  const myRequests = useMemo(() => allRequests.filter((r) => r.requestedBy === me.name), [allRequests, me.name])
  const leaveRequests = myRequests.filter((r) => r.type !== 'LIEU')
  const lieuRequests = myRequests.filter((r) => r.type === 'LIEU')
  const requests = tab === 'Leave Requests' ? leaveRequests : lieuRequests

  const pendingDays = myRequests.filter((r) => r.status === 'Pending').reduce((sum, r) => sum + r.days, 0)
  // Only pending PTO is held against the balance — pending LIEU, unpaid and parental requests don't draw on it.
  const pendingPtoDays = myRequests.filter((r) => r.status === 'Pending' && r.type === 'PTO').reduce((sum, r) => sum + r.days, 0)
  const availablePto = Math.max(PTO_TOTAL_ACCRUED - PTO_TOTAL_USED - pendingPtoDays, 0)

  const cycle = leaveCycleFor(me.startDate)

  return (
    <AppShell
      appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="HR"
      appHref="/hr/leave"
      sidebar={<HrSidebar active="leave" />}
    >
      <div className="page-title">My Leave</div>

      <div className="card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 16, fontWeight: 600 }}>{cycle.label}</span>
            <span className="badge b-pine">{cycle.monthsLeft} MONTHS LEFT</span>
          </div>
          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>Leave Cycle · Carry-over: up to 5 days</div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="btn-outline" onClick={() => setModalType('LIEU')}>Request LIEU</button>
          <button className="btn-dark" onClick={() => setModalType('PTO')}>Request Leave</button>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Stat label="Available PTO" value={`${availablePto.toFixed(1)}d`} hint="Ready to use" />
        <Stat label="Granted LIEU" value={`${LIEU_GRANTED}d`} hint="Earned from weekends & holidays worked" />
        <Stat label="Taken" value={`${PTO_TOTAL_USED}d`} hint="Used this Cycle" />
        <Stat label="Pending" value={`${pendingDays}d`} hint="Awaiting approval" />
      </div>

      <div style={{ display: 'flex', gap: 4, borderBottom: '1px solid var(--color-border-default)' }}>
        {(['Leave Requests', 'LIEU Requests'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: '10px 16px',
              fontSize: 13,
              fontWeight: 600,
              borderBottom: tab === t ? '2px solid var(--color-text-primary)' : '2px solid transparent',
              color: tab === t ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
            }}
          >
            {t} <span className="badge b-neutral" style={{ marginLeft: 6 }}>{t === 'Leave Requests' ? leaveRequests.length : lieuRequests.length}</span>
          </button>
        ))}
      </div>

      <div className="page-title" style={{ fontSize: 18, border: 'none', paddingBottom: 0 }}>{tab}</div>

      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Type</th>
              <th className="th2">Start Date</th>
              <th className="th2">End Date</th>
              <th className="th2">Unit</th>
              <th className="th2">Days</th>
              <th className="th2">Line Manager</th>
              <th className="th2">HR / Admin</th>
              <th className="th2">Description</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 ? (
              <tr>
                <td className="td2" colSpan={9} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>
                  No data available.
                </td>
              </tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id}>
                  <td className="td2" data-actions>
                    <div className="row-actions">
                      <button className="row-action-btn" onClick={() => setViewing(r)} aria-label="View" title="View">
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                      {r.status === 'Pending' && (
                        <>
                          <button className="row-action-btn" onClick={() => setEditing(r)} aria-label="Edit" title="Edit">
                            <EditIcon size={14} color="var(--color-text-secondary)" />
                          </button>
                          <button className="row-action-btn" onClick={() => setDeleting(r)} aria-label="Delete" title="Delete">
                            <TrashIcon size={14} color="var(--danger-fg)" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                  <td className="td2" data-primary>{r.type}</td>
                  <td className="td2" data-meta data-label="Start Date">{r.date}</td>
                  <td className="td2" data-meta data-label="End Date">{leaveEndDate(r)}</td>
                  <td className="td2" data-meta data-label="Unit">{r.unit ?? 'Full Day'}</td>
                  <td className="td2" data-meta data-label="Days">{r.days}d</td>
                  <td className="td2" data-status><TrackBadge status={r.lineManagerStatus} name={r.lineManagerName} /></td>
                  <td className="td2" data-status><TrackBadge status={r.hrStatus} name={r.hrName} /></td>
                  <td className="td2" data-meta data-label="Description">{r.description ?? '—'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalType && (
        <RequestLeaveModal
          requestedBy={me.name}
          defaultType={modalType}
          onClose={() => setModalType(null)}
        />
      )}

      {editing && (
        <RequestLeaveModal
          requestedBy={me.name}
          editing={editing}
          onClose={() => setEditing(null)}
        />
      )}

      {viewing && (
        <div className="modal-backdrop" onClick={() => setViewing(null)}>
          <div className="modal" style={{ width: 500 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ fontSize: 17, fontWeight: 600 }}>{viewing.type === 'LIEU' ? 'LIEU Request' : 'Leave Request'}</div>
              <button onClick={() => setViewing(null)} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <CloseIcon color="var(--color-text-secondary)" />
              </button>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
              <div className="avatar" style={{ width: 52, height: 52, fontSize: 16 }}>{avatarContent(me)}</div>
              <div style={{ minWidth: 0 }}>
                <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.4px', textTransform: 'uppercase' }}>{me.name}</div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{[me.email, me.title, me.department].filter(Boolean).join('  ·  ')}</div>
              </div>
            </div>
            <div style={{ border: '1px solid var(--color-border-default)', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, padding: 12, borderRadius: 10, background: 'var(--color-background-subtle)', flexWrap: 'wrap' }}>
                <div>
                  <div className="field-label">Line manager</div>
                  <TrackBadge status={viewing.lineManagerStatus} name={viewing.lineManagerName} />
                </div>
                <span aria-hidden style={{ flex: '0 0 28px', borderTop: '1.5px dashed var(--color-text-tertiary)', marginBottom: 12 }} />
                <div>
                  <div className="field-label">HR admin</div>
                  <TrackBadge status={viewing.hrStatus} name={viewing.hrName} />
                </div>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
                {viewing.type !== 'LIEU' && <ViewField label="Leave type" value={viewing.type === 'Unpaid Time Off' ? 'Unpaid Time-Off' : viewing.type} />}
                <ViewField label="Date unit" value={viewing.days > 1 ? 'Multiple Days' : viewing.unit && viewing.unit !== 'Full Day' ? 'Single Half Day' : 'Single Full Day'} />
                <ViewField label="Date" value={viewing.days > 1 ? `${viewing.date} – ${leaveEndDate(viewing)}` : viewing.date} />
                <ViewField label="Reason / note" value={viewing.description ?? '-'} />
                {viewing.type === 'LIEU' ? <ViewField label="PTO earned" value={`+${viewing.days} Day${viewing.days === 1 ? '' : 's'}`} /> : <ViewField label="Duration" value={`${viewing.days} day${viewing.days === 1 ? '' : 's'}`} />}
                {viewing.status === 'Rejected' && viewing.rejectReason && <ViewField label="Rejection reason" value={viewing.rejectReason} />}
              </div>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.type === 'Unpaid Time Off' ? 'Unpaid Time-Off' : deleting.type}?`}
          message="Held days return to your balance. To book those dates again, you'll need to submit a new request."
          confirmLabel="Delete"
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteLeaveRequest(deleting.id)
            setDeleting(null)
          }}
        />
      )}
    </AppShell>
  )
}

function ViewField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <div className="field-label">{label}</div>
      <div style={{ fontSize: 14, fontWeight: 500 }}>{value}</div>
    </div>
  )
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="stat" style={{ flex: '1 1 160px' }}>
      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.6px', textTransform: 'uppercase', color: 'var(--color-text-secondary)' }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600, letterSpacing: '-1px', marginTop: 6 }}>{value}</div>
      <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>{hint}</div>
    </div>
  )
}
