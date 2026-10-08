import { useMemo, useState } from 'react'
import AppShell from '../../components/AppShell'
import PayrollSidebar from '../../components/PayrollSidebar'
import FilterBar from '../../components/FilterBar'
import EmptyState from '../../components/EmptyState'
import Toggle from '../../components/Toggle'
import { avatarContent } from '../../components/Avatar'
import { WalletIcon } from '../../components/icons'
import { updatePerson, usePeople } from '../../data/people'
import { flagsFor, useAccounts } from '../../data/accounts'
import { showToast } from '../../data/toast'

// Who is paid through payroll. Everyone is included by default; turn someone off if they shouldn't be paid here
// (an external contractor invoicing separately, for example). Utility accounts are held out automatically.
export default function PayrollSettings() {
  const people = usePeople()
  useAccounts()
  const [search, setSearch] = useState('')
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase()
    return people.filter((p) => !q || p.name.toLowerCase().includes(q) || p.email.toLowerCase().includes(q)).sort((a, b) => a.name.localeCompare(b.name))
  }, [people, search])
  const enabled = people.filter((p) => !p.payrollExcluded && !flagsFor(p.id).utility).length

  return (
    <AppShell appIcon={<WalletIcon size={16} color="var(--color-text-secondary)" />} appLabel="Payroll" appHref="/payroll" sidebar={<PayrollSidebar active="settings" />}>
      <div>
        <div className="page-title" style={{ border: 'none', paddingBottom: 0 }}>Payroll settings</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: 2, maxWidth: 640 }}>
          Everyone is included in payroll runs by default. Turn off anyone who shouldn't be paid through payroll — an external contractor invoicing separately, for example. Service and automation accounts are handled once in Settings → Accounts and appear here already excluded.
        </div>
      </div>

      <FilterBar search={{ value: search, onChange: setSearch, placeholder: 'Search by name or email' }} count={`${enabled} of ${people.length} in payroll`} />

      {rows.length === 0 ? (
        <EmptyState title="No one matches that search" />
      ) : (
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <table className="rt">
            <thead><tr><th className="th2">Name</th><th className="th2">Email</th><th className="th2">Payroll enabled</th></tr></thead>
            <tbody>
              {rows.map((p) => {
                const utility = flagsFor(p.id).utility
                const on = !p.payrollExcluded && !utility
                return (
                  <tr key={p.id}>
                    <td className="td2" data-primary>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="avatar" style={{ width: 26, height: 26, fontSize: 10 }}>{avatarContent(p)}</span>
                        {p.name}
                        {utility && <span className="badge b-neutral" style={{ fontSize: 9 }}>UTILITY</span>}
                      </span>
                    </td>
                    <td className="td2" data-meta data-label="Email">{p.email}</td>
                    <td className="td2" data-meta data-label="Payroll enabled">
                      <Toggle
                        checked={on}
                        label={`Payroll for ${p.name}`}
                        onChange={(v) => {
                          if (utility) return showToast('This is a utility account — change it in Settings → Accounts', 'info')
                          updatePerson(p.id, { payrollExcluded: !v })
                          showToast(`${p.name} ${v ? 'is now in' : 'is now out of'} payroll`, 'success')
                        }}
                      />
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  )
}
