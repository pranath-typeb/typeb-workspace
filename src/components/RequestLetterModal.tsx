import { useState } from 'react'
import DatePicker from './DatePicker'
import { addLetterRequest, useLetterTypes, LETTER_TYPES, type LetterType } from '../data/letters'
import { showToast } from '../data/toast'
import { personById } from '../data/people'
import { CloseIcon } from './icons'
import { Select } from './SearchableSelect'

interface RequestLetterModalProps {
  onClose: () => void
  requestedBy: string // personId
  defaultType?: LetterType
}

const PURPOSES = ['Bank loan', 'Visa application', 'Landlord', 'Other']
const COUNTRIES = ['Australia', 'Canada', 'Germany', 'Japan', 'Singapore', 'United Arab Emirates', 'United Kingdom', 'United States', 'Other']

export default function RequestLetterModal({ onClose, requestedBy, defaultType }: RequestLetterModalProps) {
  const letterTypes = useLetterTypes()
  const me = personById(requestedBy)
  const [type, setType] = useState<LetterType | ''>(defaultType ?? '')
  const [purposeChoice, setPurposeChoice] = useState('')
  const [otherPurpose, setOtherPurpose] = useState('')
  const [salaryPurpose, setSalaryPurpose] = useState('')
  const [country, setCountry] = useState('')
  const [visaType, setVisaType] = useState('')
  const [appointment, setAppointment] = useState('')
  const [periodFrom, setPeriodFrom] = useState('')
  const [periodTo, setPeriodTo] = useState('')
  const [addressedTo, setAddressedTo] = useState(me?.name ?? '')
  const [includeSalary, setIncludeSalary] = useState(false)
  const [includeContract, setIncludeContract] = useState(false)
  const [notes, setNotes] = useState('')
  const [idNumber, setIdNumber] = useState('')
  const [requiredBy, setRequiredBy] = useState('')
  const [attempted, setAttempted] = useState(false)

  const isService = type === 'Service Letter'
  const isVisa = type === 'Visa Officer Letter'
  const isCustom = type !== '' && !LETTER_TYPES.includes(type as never)
  const isSalary = type === 'Salary Confirmation Letter' || isCustom
  const isPayslip = type === 'Pay-slip Letter'

  const req = (v: string) => v.trim().length === 0
  const errors: Record<string, string> = {}
  if (type === '') errors.type = 'Letter type is required.'
  if (isService && (purposeChoice === '' || (purposeChoice === 'Other' && req(otherPurpose)))) errors.purpose = 'Purpose is required.'
  if (isSalary && req(salaryPurpose)) errors.purpose = 'Purpose is required.'
  if (isVisa && country === '') errors.country = 'Destination country is required.'
  if (isVisa && req(visaType)) errors.visaType = 'Visa type is required.'
  if (isVisa && appointment === '') errors.appointment = 'Appointment date is required.'
  if ((isService || isVisa || isSalary) && req(addressedTo)) errors.addressedTo = 'Addressed to is required.'
  if (isService && req(idNumber)) errors.idNumber = 'NIC / Passport number is required.'
  if (isPayslip && periodFrom === '') errors.from = 'From date is required.'
  if (isPayslip && periodTo === '') errors.to = 'To date is required.'
  if (isPayslip && periodFrom && periodTo && periodTo < periodFrom) errors.to = 'To date must be on or after the from date.'
  if (type !== '' && requiredBy === '') errors.requiredBy = 'Required by date is required.'
  const hasErrors = Object.keys(errors).length > 0

  const err = (k: string) => (attempted && errors[k] ? <div style={{ fontSize: 12, color: 'var(--danger-fg)', marginTop: 4 }}>{errors[k]}</div> : null)
  const bad = (k: string) => (attempted && errors[k] ? { borderColor: 'var(--danger-fg)' } : undefined)
  const label = (text: string, required = true) => (
    <div className="field-label">{text}{required && <span style={{ color: 'var(--danger-fg)' }}> *</span>}</div>
  )

  function submit() {
    setAttempted(true)
    if (hasErrors || type === '') return
    const purpose = isService ? (purposeChoice === 'Other' ? otherPurpose.trim() : purposeChoice) : isSalary ? salaryPurpose.trim() : isVisa ? 'Visa application' : 'Pay-slip request'
    const details: Record<string, string> = {}
    if (isVisa) Object.assign(details, { destinationCountry: country, visaType: visaType.trim(), appointmentDate: appointment })
    if (isPayslip) Object.assign(details, { periodFrom, periodTo })
    addLetterRequest({
      type,
      requestedBy,
      purpose,
      addressedTo: isPayslip ? undefined : addressedTo.trim(),
      includeSalary: isPayslip ? undefined : includeSalary,
      includeContract: isPayslip ? undefined : includeContract,
      notes: notes.trim() || undefined,
      idNumber: isService ? idNumber.trim() : undefined,
      requiredBy,
      details: Object.keys(details).length ? details : undefined,
    })
    showToast('Request submitted — People Operations will review it', 'success')
    onClose()
  }

  const toggles = (
    <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap' }}>
      {[
        ['Include salary details', includeSalary, setIncludeSalary],
        ['Include contract type', includeContract, setIncludeContract],
      ].map(([text, on, set]) => (
        <label key={text as string} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, cursor: 'pointer' }}>
          <input type="checkbox" role="switch" checked={on as boolean} onChange={(e) => (set as (v: boolean) => void)(e.target.checked)} />
          {text as string}
        </label>
      ))}
    </div>
  )

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" style={{ maxHeight: '90vh', overflow: 'auto' }} onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>New request</div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>

        <div>
          {label('Letter type')}
          <Select className="input" style={bad('type')} value={type} onChange={(e) => setType(e.target.value as LetterType)}>
            <option value="">Select</option>
            {letterTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
          {err('type')}
        </div>

        {isService && (
          <>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                {label('Purpose')}
                <Select className="input" style={bad('purpose')} value={purposeChoice} onChange={(e) => setPurposeChoice(e.target.value)}>
                  <option value="">Select purpose</option>
                  {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
                </Select>
                {purposeChoice === 'Other' && <input className="input" style={{ marginTop: 8, ...bad('purpose') }} placeholder="Describe the purpose" value={otherPurpose} onChange={(e) => setOtherPurpose(e.target.value)} />}
                {err('purpose')}
              </div>
              <div style={{ flex: '1 1 200px' }}>
                {label('Addressed to')}
                <input className="input" style={bad('addressedTo')} value={addressedTo} onChange={(e) => setAddressedTo(e.target.value)} />
                {err('addressedTo')}
              </div>
            </div>
            {toggles}
          </>
        )}

        {isVisa && (
          <>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                {label('Destination country')}
                <Select className="input" style={bad('country')} value={country} onChange={(e) => setCountry(e.target.value)}>
                  <option value="">Select country</option>
                  {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                {err('country')}
              </div>
              <div style={{ flex: '1 1 200px' }}>
                {label('Visa type')}
                <input className="input" style={bad('visaType')} placeholder="e.g. Student Visa" value={visaType} onChange={(e) => setVisaType(e.target.value)} />
                {err('visaType')}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                {label('Appointment date')}
                <DatePicker value={appointment} onChange={setAppointment} />
                {err('appointment')}
              </div>
              <div style={{ flex: '1 1 200px' }}>
                {label('Addressed to')}
                <input className="input" style={bad('addressedTo')} value={addressedTo} onChange={(e) => setAddressedTo(e.target.value)} />
                {err('addressedTo')}
              </div>
            </div>
            {toggles}
          </>
        )}

        {isSalary && (
          <>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <div style={{ flex: '1 1 200px' }}>
                {label('Purpose')}
                <input className="input" style={bad('purpose')} placeholder="e.g. Employment and salary verification" value={salaryPurpose} onChange={(e) => setSalaryPurpose(e.target.value)} />
                {err('purpose')}
              </div>
              <div style={{ flex: '1 1 200px' }}>
                {label('Addressed to')}
                <input className="input" style={bad('addressedTo')} value={addressedTo} onChange={(e) => setAddressedTo(e.target.value)} />
                {err('addressedTo')}
              </div>
            </div>
            {toggles}
          </>
        )}

        {isPayslip && (
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-start' }}>
            <div style={{ flex: '1 1 200px' }}>
              {label('From date')}
              <DatePicker value={periodFrom} onChange={setPeriodFrom} />
              {err('from')}
            </div>
            <div style={{ flex: '1 1 200px' }}>
              {label('To date')}
              <DatePicker value={periodTo} onChange={setPeriodTo} />
              {err('to')}
            </div>
          </div>
        )}

        {type !== '' && (
          <>
            <div>
              {label('Additional notes', false)}
              <textarea className="input" rows={2} style={{ resize: 'vertical' }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Insert any additional details to appear on the letter" />
            </div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              {isService && (
                <div style={{ flex: '1 1 200px' }}>
                  {label('NIC / Passport no.')}
                  <input className="input" style={bad('idNumber')} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} />
                  {err('idNumber')}
                </div>
              )}
              <div style={{ flex: '1 1 200px' }}>
                {label('Required by')}
                <DatePicker value={requiredBy} onChange={setRequiredBy} />
                {err('requiredBy')}
              </div>
            </div>
          </>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 4 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" onClick={submit}>Submit Request</button>
        </div>
      </div>
    </div>
  )
}
