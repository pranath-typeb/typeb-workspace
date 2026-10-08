import { useEffect, useState } from 'react'
import SearchableSelect from './SearchableSelect'
import { ChevronDownIcon } from './icons'

// One control for every "pick a view / range / tab" choice, with one rule for phones:
//   2–3 options  → equal-width segments that fill the row
//   4+ options   → a compact selector that opens the bottom sheet (nothing scrolls off-screen)
// Desktop always shows the segmented pill group. Pass phone="fill" to force segments (short labels only).

export interface SegmentOption {
  value: string
  label: string
  count?: number
}

function useIsPhone(): boolean {
  const [phone, setPhone] = useState(() => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)')
    const on = () => setPhone(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return phone
}

export default function Segmented({
  value,
  options,
  onChange,
  ariaLabel,
  phone: phoneMode,
  className,
}: {
  value: string
  options: SegmentOption[]
  onChange: (value: string) => void
  ariaLabel: string
  phone?: 'fill' | 'select'
  className?: string
}) {
  const isPhone = useIsPhone()
  const mode = phoneMode ?? (options.length > 3 ? 'select' : 'fill')

  if (isPhone && mode === 'select') {
    const current = options.find((o) => o.value === value) ?? options[0]
    return (
      <SearchableSelect
        value={value}
        onChange={onChange}
        options={options.map((o) => ({ value: o.value, label: o.count !== undefined ? `${o.label} (${o.count})` : o.label }))}
        ariaLabel={ariaLabel}
        title={ariaLabel}
        className="seg-select"
        iconClassName="seg-select-btn"
        iconTrigger={
          <>
            <span className="seg-select-label">{current.label}</span>
            {current.count !== undefined && <span className="mono seg-count">{current.count}</span>}
            <ChevronDownIcon size={14} color="currentColor" />
          </>
        }
      />
    )
  }

  return (
    <div className={`seg${isPhone ? ' fill' : ''}${className ? ` ${className}` : ''}`} role="tablist" aria-label={ariaLabel}>
      {options.map((o) => (
        <button key={o.value} type="button" role="tab" aria-selected={o.value === value} className={`seg-btn${o.value === value ? ' on' : ''}`} onClick={() => onChange(o.value)}>
          <span className="seg-btn-label">{o.label}</span>
          {o.count !== undefined && <span className="mono seg-count">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}
