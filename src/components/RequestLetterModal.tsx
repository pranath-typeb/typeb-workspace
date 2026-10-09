import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DatePicker from './DatePicker'
import { addLetterRequest, LETTER_TYPES, type LetterType } from '../data/letters'
import { usePayrollPeriods } from '../data/payroll'
import { showToast } from '../data/toast'
import { personById } from '../data/people'
import { CloseIcon } from './icons'
import { Select } from './SearchableSelect'

interface RequestLetterModalProps {
  onClose: () => void
  requestedBy: string // personId
  defaultType?: LetterType
}

const PURPOSES = ['Bank Loan', 'Visa Application', 'Apartment Lease', 'Embassy / Consulate', 'Mortgage', 'Other']

export default function RequestLetterModal({ onClose, requestedBy, defaultType = 'Service Letter' }: RequestLetterModalProps) {
  const navigate = useNavigate()
  const periods = usePayrollPeriods()
  const me = personById(requestedBy)
  const [type, setType] = useState<LetterType>(defaultType)
  const [purposeChoice, setPurposeChoice] = useState('')
  const [otherPurpose, setOtherPurpose] = useState('')
  const [addressedTo, setAddressedTo] = useState(me?.name ?? '')
  const [includeSalary, setIncludeSalary] = useState(false)
  const [includeContract, setIncludeContract] = useState(false)
  const [notes, setNotes] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [requiredBy, setRequiredBy] = useState('')

  const isPayslip = type === 'Pay-slip Letter'
  const purpose = purposeChoice === 'Other' ? otherPurpose.trim() : purposeChoice
  const canSubmit = isPayslip || (purpose.length > 0 && addressedTo.trim().length > 0 && idNumber.trim().length > 0 && requiredBy.length > 0)

  function submit() {
    if (!canSubmit) return

    if (isPayslip) {
      const latest = periods
        .filter((p) => p.personId === requestedBy && p.payDate)
        .sort((a, b) => (b.payDate ?? '').localeCompare(a.payDate ?? ''))[0]
      onClose()
      if (latest) navigate(`/payroll/payslip/${latest.id}`)
      else showToast("No payslip is available yet", 'info')
      return
    }

    addLetterRequest({
      type,
      requestedBy,
      purpose,
      addressedTo: addressedTo.trim(),
      includeSalary,
      includeContract,
      notes: notes.trim() || undefined,
      idNumber: idNumber.trim(),
      requiredBy,
    })
    showToast('Request submitted — People Operations will review it', 'success')
    onClose()
  }

  const toggle = (label: string, on: boolean, set: (v: boolean) => void) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
      <input type="checkbox" role="switch" checked={on} onChange={(e) => set(e.target.checked)} />
      {label}
    </label>
  )

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New request</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>

        <div>
          <div className="field-label">Letter type</div>
          <Select className="input" value={type} onChange={(e) => setType(e.target.value as LetterType)}>
            {LETTER_TYPES.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </div>

        {isPayslip ? (
          <div style={{ fontSize: 13, color: 'var(--color-text-secondary)' }}>This opens your most recent payslip, ready to download as a PDF.</div>
        ) : (
          <>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                <div className="field-label">Purpose</div>
                <Select className="input" value={purposeChoice} onChange={(e) => setPurposeChoice(e.target.value)}>
                  <option value="">Select a purpose</option>
                  {PURPOSES.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </Select>
              </div>
              <div style={{ flex: '1 1 200px' }}>
                <div className="field-label">Addressed to</div>
                <input className="input" placeholder="Name or organisation" value={addressedTo} onChange={(e) => setAddressedTo(e.target.value)} />
              </div>
            </div>
            {purposeChoice === 'Other' && (
              <input className="input" placeholder="Describe the purpose" value={otherPurpose} onChange={(e) => setOtherPurpose(e.target.value)} />
            )}

            <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
              {toggle('Include salary details', includeSalary, setIncludeSalary)}
              {toggle('Include contract type', includeContract, setIncludeContract)}
            </div>

            <div>
              <div className="field-label">Additional notes (optional)</div>
              <textarea className="input" rows={2} style={{ resize: 'vertical' }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Should be on official letterhead" />
            </div>

            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                <div className="field-label">NIC / Passport no.</div>
                <input className="input" value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
              </div>
              <div style={{ flex: '1 1 200px' }}>
                <div className="field-label">Required by</div>
                <DatePicker value={requiredBy} onChange={setRequiredBy} />
              </div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!canSubmit} onClick={submit}>{isPayslip ? 'Open payslip' : 'Submit request'}</button>
        </div>
      </div>
    </div>
  )
}
