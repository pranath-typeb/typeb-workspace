import { useMemo, useState } from 'react'
import Toggle from './Toggle'
import EmptyState from './EmptyState'
import FilterBar from './FilterBar'
import { avatarContent } from './Avatar'
import { updatePerson, usePeople } from '../data/people'
import { flagsFor, setAccountFlag, useAccounts, type AccountFlags } from '../data/accounts'

const COLS: Array<{ key: keyof AccountFlags | 'payroll'; label: string }> = [
  { key: 'utility', label: 'Utility account' },
  { key: 'payroll', label: 'Payroll' },
  { key: 'directory', label: 'Directory & org chart' },
  { key: 'resources', label: 'Resource management' },
  { key: 'timeReports', label: 'Time reports' },
  { key: 'signInBlocked', label: 'Sign-in blocked' },
]

// Admin-only: hold an account out of a feature, or mark it a utility account to hold it out of all of them.
export default function AccountsPanel() {
  const people = usePeople()
  useAccounts()
  const [search, setSearch] = useState('')
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return people.filter((p) => !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name))
  }, [people, search])

  return (
    <>
      <div className="page-title">Accounts</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: -10, maxWidth: 680, lineHeight: 1.6 }}>
        Every account takes part in everything by default. Switch a feature off to hold this account out of it, or mark it a utility account to hold it out of all of them at once — the one to use for service and automation accounts that are not people. Sign-in is separate: a utility account can still sign in. Changes apply immediately and are not retroactive.
      </div>
      <FilterBar search={{ value: search, onChange: setSearch, placeholder: 'Search accounts' }} count={`${rows.length} account${rows.length === 1 ? '' : 's'}`} />
      {rows.length === 0 ? (
        <EmptyState title="No accounts match" />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="rt">
            <thead>
              <tr>
                <th className="th2">Account</th>
                {COLS.map((c) => <th key={c.key} className="th2">{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const f = flagsFor(p.id)
                const val = (k: (typeof COLS)[number]['key']) => (k === 'payroll' ? !p.payrollExcluded && !f.utility : k === 'utility' || k === 'signInBlocked' ? f[k] : f[k])
                return (
                  <tr key={p.id}>
                    <td className="td2" data-primary>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="avatar" style={{ width: 28, height: 28, fontSize: 10 }}>{avatarContent(p)}</span>
                        <span>
                          <div style={{ fontWeight: 600 }}>{p.name}</div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{p.email}</div>
                        </span>
                      </span>
                    </td>
                    {COLS.map((c) => (
                      <td key={c.key} className="td2" data-meta data-label={c.label}>
                        <Toggle
                          checked={val(c.key)}
                          label={`${c.label} for ${p.name}`}
                          onChange={(v) => {
                            if (c.key === 'payroll') updatePerson(p.id, { payrollExcluded: !v })
                            else setAccountFlag(p.id, c.key, v)
                          }}
                        />
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
