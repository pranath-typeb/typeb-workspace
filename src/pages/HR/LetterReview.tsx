import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import AppShell from '../../components/AppShell'
import HrSidebar from '../../components/HrSidebar'
import Breadcrumb from '../../components/Breadcrumb'
import LetterPaper from '../../components/LetterPaper'
import { Select } from '../../components/SearchableSelect'
import { IdBadgeIcon, CloseIcon } from '../../components/icons'
import { useLetterTypes, updateLetter, useLetterRequests, type LetterType } from '../../data/letters'
import { useLetterTemplates } from '../../data/letterTemplates'
import { EditIcon } from '../../components/icons'
import SignaturePad, { SignatureImage } from '../../components/SignaturePad'
import { CURRENT_USER_ID, personById, usePeople } from '../../data/people'
import { newId, requestSignatures, saveSignatureRequest, useSignatureRequests, useSignatures } from '../../data/letterAssets'
import { showToast } from '../../data/toast'

function fmtDate(iso?: string): string {
  if (!iso) return '—'
  return new Date(iso + 'T00:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}

export default function LetterReview() {
  const letterTypes = useLetterTypes()
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const letter = useLetterRequests().find((r) => r.id === id)
  const people = usePeople()
  const person = letter ? personById(letter.requestedBy) : undefined
  const [template, setTemplate] = useState<LetterType>(letter?.draftTemplate ?? letter?.type ?? 'Service Letter')
  const [extraOn, setExtraOn] = useState((letter?.extraSignatories?.length ?? 0) > 0)
  const [extra, setExtra] = useState<string[]>(letter?.extraSignatories ?? [])
  const templates = useLetterTemplates()
  const mine = useSignatures().filter((s) => s.ownerId === CURRENT_USER_ID)
  const requests = useSignatureRequests()
  const [signId, setSignId] = useState('')
  const [addingSig, setAddingSig] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [reason, setReason] = useState('')

  const shell = (children: React.ReactNode) => (
    <AppShell appIcon={<IdBadgeIcon size={16} color="var(--color-text-secondary)" />} appLabel="HR" appHref="/hr/leave" sidebar={<HrSidebar active="letter-desk" />}>
      {children}
    </AppShell>
  )

  if (!letter || !person) {
    return shell(
      <>
        <div className="page-title">Letter Desk</div>
        <div className="card">
          <div style={{ fontWeight: 600, marginBottom: 8 }}>We couldn't find that request.</div>
          <Link to="/hr/letter-desk" className="btn-outline">Back to Letter Desk</Link>
        </div>
      </>,
    )
  }

  const decided = letter.status !== 'Pending'
  const draftLetter = { ...letter, type: template }
  const mySigChosen = mine.find((s) => s.id === (signId || mine[0]?.id))
  const myPerson = personById(CURRENT_USER_ID)
  const letterRequests = requests.filter((r) => r.letterId === letter.id)
  const signed = [
    ...(decided ? [] : mySigChosen && myPerson ? [{ signature: mySigChosen, name: myPerson.name, title: myPerson.title }] : []),
    ...letterRequests.filter((r) => r.status === 'Signed' && r.signature).map((r) => ({ signature: r.signature!, name: personById(r.signerId)?.name ?? '', title: personById(r.signerId)?.title })),
  ]
  const fields: Array<[string, string]> = [
    ['Full name', person.name],
    ['Employee ID', person.employeeId ?? '—'],
    ['Job title', person.title],
    ['Department', person.department ?? '—'],
    ['Email', person.email],
    ['Phone', person.phone ?? '—'],
    ['Start date', fmtDate(person.startDate)],
    ['Employment type', person.employmentType ? person.employmentType.replace('_', '-') : '—'],
    ['Timezone', person.timezone ?? '—'],
    ['City', person.city ?? '—'],
    ['Country', person.jurisdiction ?? '—'],
    ['Employment status', 'Active'],
    ['End date', '—'],
    ...Object.entries(letter.details ?? {}).map(([k, v]) => [k.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()), /^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDate(v) : v] as [string, string]),
    ['NIC / Passport', letter.idNumber ?? '—'],
    ['Purpose', letter.purpose ?? '—'],
    ['Required by', fmtDate(letter.requiredBy)],
  ]

  function patch() {
    return { draftTemplate: template, extraSignatories: extraOn ? extra : [] }
  }

  function saveDraft() {
    updateLetter(letter!.id, patch())
    showToast('Draft saved', 'success')
  }

  function issue() {
    const mySig = mine.find((s) => s.id === (signId || mine[0]?.id))
    updateLetter(letter!.id, { ...patch(), type: template, status: 'Issued', rejectReason: undefined })
    if (mySig) {
      saveSignatureRequest({ id: newId('sr'), letterId: letter!.id, signerId: CURRENT_USER_ID, status: 'Signed', signatureId: mySig.id, signature: mySig, requestedAt: new Date().toISOString().slice(0, 10), signedAt: new Date().toISOString().slice(0, 10) })
    }
    requestSignatures(letter!.id, extraOn ? extra : [])
    showToast(`${template} issued to ${person!.name}`, 'success')
    navigate('/hr/letter-desk')
  }

  function reject() {
    updateLetter(letter!.id, { status: 'Rejected', rejectReason: reason.trim() })
    showToast('Request rejected', 'info')
    navigate('/hr/letter-desk')
  }

  const label = { fontSize: 10, fontWeight: 600, letterSpacing: '0.6px', textTransform: 'uppercase' as const, color: 'var(--color-text-secondary)' }

  return shell(
    <>
      <div className="page-title">Letter Desk</div>
      <Breadcrumb items={[{ label: 'Letter Desk', to: '/hr/letter-desk' }, { label: person.name }]} />

      <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 340px', display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Employee details</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '14px 16px' }}>
              {fields.map(([k, v]) => (
                <div key={k} style={{ minWidth: 0 }}>
                  <div style={label}>{k}</div>
                  <div style={{ fontSize: 14, marginTop: 2, overflowWrap: 'anywhere' }}>{v}</div>
                </div>
              ))}
            </div>
            {(letter.notes || letter.includeSalary || letter.includeContract) && (
              <div style={{ borderTop: '1px solid var(--color-border-default)', paddingTop: 12, fontSize: 13, color: 'var(--color-text-secondary)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                {letter.includeSalary && <div>Employee asked to include salary details.</div>}
                {letter.includeContract && <div>Employee asked to include contract type.</div>}
                {letter.notes && <div>Notes: {letter.notes}</div>}
              </div>
            )}
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
              <input type="checkbox" checked={extraOn} disabled={decided} onChange={(e) => setExtraOn(e.target.checked)} />
              Additional signatories
            </label>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>Add any additional people required to sign the letter.</div>
            {extraOn && (
              <>
                <Select className="input" value="" disabled={decided} onChange={(e) => e.target.value && !extra.includes(e.target.value) && setExtra([...extra, e.target.value])}>
                  <option value="">Add a signatory…</option>
                  {people.filter((p) => p.id !== person.id && !extra.includes(p.id)).map((p) => (
                    <option key={p.id} value={p.id}>{p.name} — {p.title}</option>
                  ))}
                </Select>
                {letterRequests.filter((r) => r.status === 'Pending').map((r) => (
                  <div key={r.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 10, background: 'rgba(255,120,80,0.18)', color: 'var(--danger-fg)', fontSize: 13 }}>
                    <b>Waiting for signature</b> · {personById(r.signerId)?.name}
                  </div>
                ))}
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {extra.map((pid) => (
                    <span key={pid} className={`badge ${letterRequests.find((r) => r.signerId === pid)?.status === 'Signed' ? 'b-pine' : 'b-ember'}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      {personById(pid)?.name}{letterRequests.find((r) => r.signerId === pid) ? ` · ${letterRequests.find((r) => r.signerId === pid)!.status}` : ''}
                      {!decided && (
                        <button aria-label="Remove" onClick={() => setExtra(extra.filter((x) => x !== pid))} style={{ display: 'flex' }}>
                          <CloseIcon size={10} color="currentColor" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div className="card" style={{ flex: '1.4 1 440px', display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Preview</div>
          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div style={{ width: 320, maxWidth: '100%' }}>
              <div className="field-label">Choose template <span style={{ color: 'var(--danger-fg)' }}>*</span></div>
              <Select className="input" value={template} disabled={decided} onChange={(e) => setTemplate(e.target.value as LetterType)}>
                {letterTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </Select>
            </div>
            {(() => {
              const tp = templates.find((t) => t.letterType === template && t.status === 'Active')
              return tp ? (
                <Link to={`/hr/templates/${tp.id}`} className="btn-outline" aria-label="Edit template" title="Edit this template" style={{ padding: '8px 10px' }}>
                  <EditIcon size={14} color="var(--color-text-secondary)" />
                </Link>
              ) : null
            })()}
          </div>
          <div style={{ background: 'var(--color-background-subtle)', padding: 16, borderRadius: 12 }}>
            <LetterPaper letter={draftLetter} person={person} signatories={signed} />
          </div>

          {!decided && (
            <div>
              <div className="field-label">Sign with</div>
              <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
                {mine.map((sg) => (
                  <button key={sg.id} onClick={() => setSignId(sg.id)} style={{ padding: 8, borderRadius: 10, background: '#fff', border: `1px solid ${mySigChosen?.id === sg.id ? 'var(--color-text-primary)' : 'var(--color-border-default)'}` }}>
                    <SignatureImage signature={sg} height={28} />
                  </button>
                ))}
                <button className="btn-outline" onClick={() => setAddingSig(true)}>+ Add signature</button>
                {mine.length === 0 && <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>No saved signature — the letter will be issued unsigned.</span>}
              </div>
            </div>
          )}

          {decided ? (
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>
              This request was {letter.status.toLowerCase()}{letter.rejectReason ? ` — ${letter.rejectReason}` : ''}.
            </div>
          ) : (
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <button className="btn-outline" style={{ color: 'var(--danger-fg)' }} onClick={() => setRejecting(true)}>Reject</button>
              <div style={{ display: 'flex', gap: 12 }}>
                <button className="btn-outline" onClick={saveDraft}>Save as draft</button>
                <button className="btn-dark" onClick={issue}>Approve &amp; issue</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {addingSig && <SignaturePad ownerId={CURRENT_USER_ID} onClose={() => setAddingSig(false)} onSaved={(sg) => setSignId(sg.id)} />}

      {rejecting && (
        <div className="modal-backdrop" onClick={() => setRejecting(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>Reject request</div>
            <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>{person.name} will see this reason on My Letters.</div>
            <textarea className="input" rows={3} style={{ resize: 'vertical' }} placeholder="Reason for rejecting" value={reason} onChange={(e) => setReason(e.target.value)} />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button className="btn-outline" onClick={() => setRejecting(false)}>Cancel</button>
              <button className="btn-dark" disabled={reason.trim().length === 0} onClick={reject}>Reject request</button>
            </div>
          </div>
        </div>
      )}
    </>,
  )
}
