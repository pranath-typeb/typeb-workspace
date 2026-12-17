import { useState } from 'react'
import DatePicker from './DatePicker'
import { addLeaveRequest, updateLeaveRequest, countWorkingDays, leaveEndDate, parseLeaveDate, useLeaveRequests, isParentalLeave, REQUESTABLE_LEAVE_TYPES, PTO_TOTAL_ACCRUED, PTO_TOTAL_USED, type LeaveRequest, type LeaveType, type LeaveUnit } from '../data/leave'
import { CloseIcon } from './icons'
import { Select } from './SearchableSelect'
import { useCalendarEvents } from '../data/calendarEvents'

interface RequestLeaveModalProps {
  onClose: () => void
  requestedBy: string
  defaultType?: LeaveType
  editing?: LeaveRequest
}

type DayMode = 'full' | 'half' | 'multiple'

function formatDate(iso: string): string {
  const d = new Date(iso + 'T00:00:00')
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-')
}

// Reverses formatDate's "14-Sep-2026" back into an <input type="date"> value, so editing
// an existing request pre-fills the date picker instead of leaving it empty.
function toInputDate(display: string): string {
  const d = new Date(display.replace(/-/g, ' '))
  if (Number.isNaN(d.getTime())) return ''
  return d.toISOString().slice(0, 10)
}

export default function RequestLeaveModal({ onClose, requestedBy, defaultType = 'PTO', editing }: RequestLeaveModalProps) {
  const all = useLeaveRequests()
  const events = useCalendarEvents()
  const isLieu = (editing?.type ?? defaultType) === 'LIEU'
  const editEnd = editing && editing.days > 1 ? parseLeaveDate(leaveEndDate(editing)) : null
  // Leave starts with no type chosen (the design shows "Select" and a required error); LIEU is fixed.
  const [type, setType] = useState<LeaveType | ''>(isLieu ? 'LIEU' : editing?.type ?? (defaultType === 'PTO' ? '' : defaultType))
  const [mode, setMode] = useState<DayMode>(editing ? (editing.unit && editing.unit !== 'Full Day' ? 'half' : editing.days > 1 ? 'multiple' : 'full') : 'full')
  const [halfUnit, setHalfUnit] = useState<LeaveUnit>(editing?.unit && editing.unit !== 'Full Day' ? editing.unit : 'Half Day (AM)')
  const [date, setDate] = useState(editing ? toInputDate(editing.date) : '')
  const [endDate, setEndDate] = useState(editEnd ? editEnd.toLocaleDateString('en-CA') : '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [attempted, setAttempted] = useState(false)

  const days = mode === 'half' ? 0.5 : mode === 'full' ? 1 : date && endDate ? countWorkingDays(date, endDate) : 0
  const unit: LeaveUnit = mode === 'half' ? halfUnit : 'Full Day'
  const rangeInvalid = mode === 'multiple' && date.length > 0 && endDate.length > 0 && endDate < date

  // LIEU only banks time for weekends and company holidays that were actually worked.
  const dateObj = date ? new Date(date + 'T00:00:00') : null
  const isWeekend = dateObj ? dateObj.getDay() === 0 || dateObj.getDay() === 6 : false
  const isHoliday = date ? events.some((e) => e.category === 'Public Holiday' && e.date === date) : false
  const lieuDateInvalid = isLieu && date.length > 0 && !isWeekend && !isHoliday

  const errors = {
    type: type === '' ? 'Leave type is required.' : '',
    date: date.length === 0 ? 'Date is required.' : lieuDateInvalid ? 'Regular working day. LIEU only applies to weekends and company holidays you worked.' : '',
    end: mode === 'multiple' && endDate.length === 0 ? 'End date is required.' : rangeInvalid ? 'End date must be on or after the start date.' : '',
  }
  const hasErrors = Boolean((!isLieu && errors.type) || errors.date || errors.end)
  const show = (msg: string, touched = attempted) => (touched && msg ? <div style={{ fontSize: 12, color: 'var(--danger-fg)', marginTop: 4 }}>{msg}</div> : null)

  // Balance mirrors My Leave: accrued − used − other pending, excluding the request being edited.
  const pendingOthers = all
    .filter((r) => r.requestedBy === requestedBy && r.status === 'Pending' && r.type === 'PTO' && r.id !== editing?.id)
    .reduce((sum, r) => sum + r.days, 0)
  const available = Math.max(PTO_TOTAL_ACCRUED - PTO_TOTAL_USED - pendingOthers, 0)
  const deducts = type === 'PTO'
  const after = isLieu ? available + days : deducts ? available - days : available

  function submit() {
    setAttempted(true)
    if (hasErrors || type === '' || days <= 0) return
    const trimmedDescription = description.trim() || undefined
    if (editing) {
      updateLeaveRequest(editing.id, { type, date: formatDate(date), days, unit, description: trimmedDescription })
    } else {
      addLeaveRequest({ type, date: formatDate(date), requestedBy, days, unit, description: trimmedDescription })
    }
    onClose()
  }

  const modes: Array<{ id: DayMode; label: string }> = isLieu
    ? [{ id: 'full', label: 'Single Full Day' }, { id: 'half', label: 'Single Half Day' }]
    : [{ id: 'full', label: 'Single Full Day' }, { id: 'half', label: 'Single Half Day' }, { id: 'multiple', label: 'Multiple Days' }]
  const stat = { fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' as const, color: 'var(--color-text-secondary)' }
  const num = { fontSize: 15, fontWeight: 600, marginTop: 2 } as const
  const invalidBorder = (bad: boolean) => (attempted && bad ? { borderColor: 'var(--danger-fg)' } : undefined)

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{isLieu ? 'Request LIEU' : 'Request Leave'}</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
              {isLieu ? "Log a weekend or holiday you worked, and we'll bank it as PTO." : editing ? 'Update your request while it is still pending' : 'Submit a new leave request'}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>

        <div style={{ padding: '12px 16px', borderRadius: 12, background: 'var(--color-background-subtle)' }}>
          <div style={{ display: 'flex', gap: 24 }}>
            <div>
              <div style={stat}>{isLieu ? 'PTO earned' : 'Days requested'}</div>
              <div style={num}>{isLieu ? (lieuDateInvalid ? 0 : days) : days}</div>
            </div>
            <div>
              <div style={stat}>Available PTO</div>
              <div style={num}>{available}</div>
            </div>
            <div>
              <div style={stat}>{isLieu ? 'Total after' : 'Balance after'}</div>
              <div style={{ ...num, color: after < 0 ? 'var(--danger-fg)' : 'var(--brand-mid)' }}>{isLieu && lieuDateInvalid ? available : after}</div>
            </div>
          </div>
          {!isLieu && type !== '' && isParentalLeave(type) && (
            <div style={{ marginTop: 10, padding: '8px 12px', borderRadius: 8, background: 'rgba(58,168,160,0.16)', fontSize: 13 }}>
              Parental leave carries its own statutory entitlement and does not come out of your PTO balance.
            </div>
          )}
        </div>

        {!isLieu && (
          <div>
            <div className="field-label">Leave type <span style={{ color: 'var(--danger-fg)' }}>*</span></div>
            <Select className="input" style={invalidBorder(!!errors.type)} value={type} onChange={(e) => setType(e.target.value as LeaveType)}>
              <option value="">Select</option>
              {REQUESTABLE_LEAVE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </Select>
            {show(errors.type)}
          </div>
        )}

        <div>
          <div className="field-label">Day unit <span style={{ color: 'var(--danger-fg)' }}>*</span></div>
          <div role="radiogroup" style={{ display: 'flex', gap: 20, flexWrap: 'wrap' }}>
            {modes.map((m) => (
              <label key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 14, cursor: 'pointer' }}>
                <input type="radio" name="leave-day-mode" checked={mode === m.id} onChange={() => setMode(m.id)} />
                {m.label}
              </label>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div className="field-label">{mode === 'multiple' ? 'Start date' : 'Date'} <span style={{ color: 'var(--danger-fg)' }}>*</span></div>
            <DatePicker value={date} onChange={setDate} />
            {show(errors.date, attempted || lieuDateInvalid)}
          </div>
          {mode === 'multiple' && (
            <div style={{ flex: 1 }}>
              <div className="field-label">End date <span style={{ color: 'var(--danger-fg)' }}>*</span></div>
              <DatePicker value={endDate} onChange={setEndDate} />
              {show(errors.end, attempted || rangeInvalid)}
            </div>
          )}
          {mode === 'half' && (
            <div style={{ width: 150 }}>
              <div className="field-label">Half</div>
              <Select className="input" value={halfUnit} onChange={(e) => setHalfUnit(e.target.value as LeaveUnit)}>
                <option value="Half Day (AM)">Morning</option>
                <option value="Half Day (PM)">Afternoon</option>
              </Select>
            </div>
          )}
        </div>
        {mode === 'multiple' && days > 0 && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{days} working days (weekends excluded)</div>}

        <div>
          <div className="field-label">Reason / note</div>
          <textarea
            className="input"
            rows={2}
            style={{ resize: 'vertical' }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Type your msg here..."
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, marginTop: 4 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" onClick={submit}>{editing ? 'Edit Request' : 'Submit Request'}</button>
        </div>
      </div>
    </div>
  )
}
