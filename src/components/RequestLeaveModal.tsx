import { useState } from 'react'
import DatePicker from './DatePicker'
import { addLeaveRequest, updateLeaveRequest, countWorkingDays, leaveEndDate, parseLeaveDate, useLeaveRequests, PTO_TOTAL_ACCRUED, PTO_TOTAL_USED, type LeaveRequest, type LeaveType, type LeaveUnit } from '../data/leave'
import { CloseIcon } from './icons'
import { Select } from './SearchableSelect'

interface RequestLeaveModalProps {
  onClose: () => void
  requestedBy: string
  defaultType?: LeaveType
  editing?: LeaveRequest
}

const leaveTypes: LeaveType[] = ['PTO', 'Sick Leave', 'Unpaid Time Off', 'Accrued Public Holiday', 'LIEU']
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
  const editEnd = editing && editing.days > 1 ? parseLeaveDate(leaveEndDate(editing)) : null
  const [type, setType] = useState<LeaveType>(editing?.type ?? defaultType)
  const [mode, setMode] = useState<DayMode>(editing ? (editing.unit && editing.unit !== 'Full Day' ? 'half' : editing.days > 1 ? 'multiple' : 'full') : 'full')
  const [halfUnit, setHalfUnit] = useState<LeaveUnit>(editing?.unit && editing.unit !== 'Full Day' ? editing.unit : 'Half Day (AM)')
  const [date, setDate] = useState(editing ? toInputDate(editing.date) : '')
  const [endDate, setEndDate] = useState(editEnd ? editEnd.toLocaleDateString('en-CA') : '')
  const [description, setDescription] = useState(editing?.description ?? '')

  const days = mode === 'half' ? 0.5 : mode === 'full' ? 1 : date && endDate ? countWorkingDays(date, endDate) : 0
  const unit: LeaveUnit = mode === 'half' ? halfUnit : 'Full Day'
  const rangeInvalid = mode === 'multiple' && date.length > 0 && endDate.length > 0 && endDate < date
  const canSubmit = date.length > 0 && days > 0 && !rangeInvalid

  // Balance mirrors My Leave: accrued − used − other pending, excluding the request being edited.
  const pendingOthers = all
    .filter((r) => r.requestedBy === requestedBy && r.status === 'Pending' && r.id !== editing?.id)
    .reduce((sum, r) => sum + r.days, 0)
  const available = Math.max(PTO_TOTAL_ACCRUED - PTO_TOTAL_USED - pendingOthers, 0)
  const balanceAfter = available - days
  const showBalance = type === 'PTO'

  function submit() {
    if (!canSubmit) return
    const trimmedDescription = description.trim() || undefined
    if (editing) {
      updateLeaveRequest(editing.id, { type, date: formatDate(date), days, unit, description: trimmedDescription })
    } else {
      addLeaveRequest({ type, date: formatDate(date), requestedBy, days, unit, description: trimmedDescription })
    }
    onClose()
  }

  const modes: Array<{ id: DayMode; label: string }> = [
    { id: 'full', label: 'Single Full Day' },
    { id: 'half', label: 'Single Half Day' },
    { id: 'multiple', label: 'Multiple Days' },
  ]
  const stat = { fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase' as const, color: 'var(--color-text-secondary)' }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
          <div>
            <div className="serif" style={{ fontSize: 20, letterSpacing: '-0.6px' }}>{editing ? 'Edit leave request' : 'Request leave'}</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', marginTop: 2 }}>
              {editing ? 'Update your request while it is still pending' : 'Submit a new leave request'}
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <CloseIcon color="var(--color-text-secondary)" />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 24, padding: '12px 16px', borderRadius: 12, background: 'var(--color-surface-muted, rgba(0,0,0,0.04))' }}>
          <div>
            <div style={stat}>Days requested</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{days}</div>
          </div>
          <div>
            <div style={stat}>Available PTO</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2 }}>{showBalance ? available : '—'}</div>
          </div>
          <div>
            <div style={stat}>Balance after</div>
            <div style={{ fontSize: 15, fontWeight: 600, marginTop: 2, color: showBalance && balanceAfter < 0 ? 'var(--color-status-danger)' : 'var(--color-status-success, #1f7a5c)' }}>
              {showBalance ? balanceAfter : '—'}
            </div>
          </div>
        </div>

        <div>
          <div className="field-label">Leave type</div>
          <Select className="input" value={type} onChange={(e) => setType(e.target.value as LeaveType)}>
            {leaveTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </Select>
        </div>

        <div>
          <div className="field-label">Day unit</div>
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
            <div className="field-label">{mode === 'multiple' ? 'Start date' : 'Date'}</div>
            <DatePicker value={date} onChange={setDate} />
          </div>
          {mode === 'multiple' && (
            <div style={{ flex: 1 }}>
              <div className="field-label">End date</div>
              <DatePicker value={endDate} onChange={setEndDate} />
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
        {rangeInvalid && <div style={{ fontSize: 12, color: 'var(--color-status-danger)' }}>End date must be on or after the start date.</div>}
        {mode === 'multiple' && days > 0 && <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{days} working days (weekends excluded)</div>}

        <div>
          <div className="field-label">Reason / note</div>
          <textarea
            className="input"
            rows={2}
            style={{ resize: 'vertical' }}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Anything your reviewer should know"
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, marginTop: 4 }}>
          <button className="btn-outline" onClick={onClose}>Cancel</button>
          <button className="btn-dark" disabled={!canSubmit} onClick={submit}>{editing ? 'Save changes' : 'Submit request'}</button>
        </div>
      </div>
    </div>
  )
}
