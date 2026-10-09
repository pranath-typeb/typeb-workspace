import { useState } from 'react'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import LetterPaper from '../../components/LetterPaper'
import SignaturePad, { SignatureImage } from '../../components/SignaturePad'
import { avatarContent } from '../../components/Avatar'
import { IdBadgeIcon, EyeIcon, CloseIcon } from '../../components/icons'
import { signRequest, useSignatureRequests, useSignatures, type SignatureRequest } from '../../data/letterAssets'
import { useLetterRequests } from '../../data/letters'
import { CURRENT_USER_ID, personById } from '../../data/people'
import { showToast } from '../../data/toast'

function fmtDate(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function SignatureRequests() {
  const requests = useSignatureRequests().filter((r) => r.signerId === CURRENT_USER_ID)
  const letters = useLetterRequests()
  const [open, setOpen] = useState<SignatureRequest | null>(null)
  const pending = requests.filter((r) => r.status === 'Pending').length

  return (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="signature-requests" />}>
      <div className="page-title">Signature Requests</div>
      <div className="card" style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
        Letters that need your signature before they're issued. {pending > 0 ? `${pending} waiting for you.` : 'Nothing waiting right now.'}
      </div>
      <div className="card" style={{ padding: 0, overflow: 'auto' }}>
        <table className="rt">
          <thead>
            <tr>
              <th className="th2"></th>
              <th className="th2">Employee</th>
              <th className="th2">Letter</th>
              <th className="th2">Requested</th>
              <th className="th2">Status</th>
            </tr>
          </thead>
          <tbody>
            {requests.length === 0 && (
              <tr><td className="td2" colSpan={5} style={{ textAlign: 'center', color: 'var(--color-text-tertiary)', padding: '32px 0' }}>No signature requests.</td></tr>
            )}
            {requests.map((r) => {
              const letter = letters.find((l) => l.id === r.letterId)
              const person = letter ? personById(letter.requestedBy) : undefined
              return (
                <tr key={r.id}>
                  <td className="td2" data-actions>
                    <div className="row-actions">
                      <button className="row-action-btn" onClick={() => setOpen(r)} aria-label={r.status === 'Pending' ? 'Review & sign' : 'View'} title={r.status === 'Pending' ? 'Review & sign' : 'View'}>
                        <EyeIcon size={14} color="var(--color-text-secondary)" />
                      </button>
                    </div>
                  </td>
                  <td className="td2" data-primary>
                    {person && (
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="avatar" style={{ width: 24, height: 24, fontSize: 10 }}>{avatarContent(person)}</div>
                        {person.name}
                      </span>
                    )}
                  </td>
                  <td className="td2" data-meta data-label="Letter">{letter?.type ?? '—'}</td>
                  <td className="td2" data-meta data-label="Requested">{fmtDate(r.requestedAt)}</td>
                  <td className="td2" data-status><span className={`badge ${r.status === 'Signed' ? 'b-pine' : 'b-ember'}`}>{r.status}</span></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {open && <SignModal request={open} onClose={() => setOpen(null)} />}
    </AppShell>
  )
}

function SignModal({ request, onClose }: { request: SignatureRequest; onClose: () => void }) {
  const letter = useLetterRequests().find((l) => l.id === request.letterId)
  const person = letter ? personById(letter.requestedBy) : undefined
  const me = personById(CURRENT_USER_ID)
  const mine = useSignatures().filter((s) => s.ownerId === CURRENT_USER_ID)
  const [chosenId, setChosenId] = useState(mine[0]?.id ?? '')
  const [adding, setAdding] = useState(false)
  const chosen = request.signature ?? mine.find((s) => s.id === chosenId)
  if (!letter || !person) return null

  function sign() {
    if (!chosen) return
    signRequest(request.id, chosen)
    showToast('Letter signed', 'success')
    onClose()
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ width: 720, maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{letter.type} — {person.name}</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>
        <div style={{ background: 'var(--color-background-subtle)', padding: 12, borderRadius: 12 }}>
          <LetterPaper letter={letter} person={person} signatories={chosen && me ? [{ signature: chosen, name: me.name, title: me.title }] : []} />
        </div>
        {request.status === 'Pending' ? (
          <>
            <div className="field-label">Sign with</div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {mine.map((s) => (
                <button key={s.id} onClick={() => setChosenId(s.id)} style={{ padding: 10, borderRadius: 10, background: '#fff', border: `1px solid ${chosenId === s.id ? 'var(--color-text-primary)' : 'var(--color-border-default)'}` }}>
                  <SignatureImage signature={s} height={34} />
                </button>
              ))}
              <button className="btn-outline" onClick={() => setAdding(true)}>+ Add signature</button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button className="btn-outline" onClick={onClose}>Cancel</button>
              <button className="btn-dark" disabled={!chosen} onClick={sign}>Sign letter</button>
            </div>
          </>
        ) : (
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Signed on {fmtDate(request.signedAt)}.</div>
        )}
        {adding && <SignaturePad ownerId={CURRENT_USER_ID} onClose={() => setAdding(false)} onSaved={(s) => setChosenId(s.id)} />}
      </div>
    </div>
  )
}
