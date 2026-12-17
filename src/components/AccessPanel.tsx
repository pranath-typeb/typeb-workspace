import { useMemo } from 'react'
import Toggle from './Toggle'
import { avatarContent } from './Avatar'
import { CheckIcon } from './icons'
import { CAPS, HR_GRANTABLE, HR_TEAM_IDS, ROLE_CAPS, hrGrantFor, hrOverrideCount, resetHrGrants, setHrGrant, useCan, type Cap } from '../data/access'
import { ROLES, ROLE_META, type Role } from '../data/session'
import { personById } from '../data/people'
import { showToast } from '../data/toast'

// Admin-only: what each role can do, and per-person fine-tuning for HR.
export default function AccessPanel() {
  useCan('access.manage') // re-render when grants change
  const groups = useMemo(() => {
    const g: Record<string, typeof CAPS> = {}
    for (const c of CAPS) (g[c.group] ??= []).push(c)
    return Object.entries(g)
  }, [])
  const hrPeople = HR_TEAM_IDS.map((id) => personById(id)).filter((p): p is NonNullable<typeof p> => Boolean(p))

  const cell = (role: Role, cap: Cap) => {
    const has = ROLE_CAPS[role].includes(cap)
    if (role === 'hr' && HR_GRANTABLE.includes(cap)) return <span className="acc-partial" title="Set per person below">{has ? 'Default on' : 'Grantable'}</span>
    return has ? <span className="acc-yes" aria-label="Yes"><CheckIcon size={13} color="currentColor" /></span> : <span className="acc-no" aria-label="No">—</span>
  }

  return (
    <>
      <div className="page-title">Access</div>
      <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', marginTop: -10, maxWidth: 620 }}>
        Four roles control what people see. Line Managers act on their own team, HR can see everyone, and Admins can do everything. You can switch individual HR users' sensitive permissions on or off below.
      </div>

      <div className="acc-roles">
        {ROLES.map((r) => (
          <div key={r} className="card acc-role">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{ROLE_META[r].label}</span>
              <span className="role-chip">{ROLE_CAPS[r].length} of {CAPS.length}</span>
            </div>
            <div style={{ fontSize: 12, color: 'var(--color-text-secondary)', lineHeight: 1.5 }}>{ROLE_META[r].sees}</div>
          </div>
        ))}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="acc-head">
          <div className="acc-cap-col">What they can do</div>
          {ROLES.slice().reverse().map((r) => (
            <div key={r} className="acc-col">{ROLE_META[r].short}</div>
          ))}
        </div>
        {groups.map(([group, caps]) => (
          <div key={group}>
            <div className="acc-group">{group}</div>
            {caps.map((c) => (
              <div key={c.cap} className="acc-row">
                <div className="acc-cap-col">
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{c.label}</div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{c.desc}</div>
                </div>
                {ROLES.slice().reverse().map((r) => (
                  <div key={r} className="acc-col">{cell(r, c.cap)}</div>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div>
        <div className="pol-h" style={{ marginBottom: 10 }}>HR access, person by person</div>
        <div className="acc-people">
          {hrPeople.map((p) => {
            const changed = hrOverrideCount(p.id)
            return (
              <div key={p.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div className="avatar" style={{ width: 32, height: 32, fontSize: 11 }}>{avatarContent(p)}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{p.name}</div>
                    <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{p.title}</div>
                  </div>
                  {changed > 0 && (
                    <button className="btn-outline" style={{ fontSize: 12, padding: '4px 10px' }} onClick={() => { resetHrGrants(p.id); showToast(`${p.name} reset to HR defaults`, 'success') }}>
                      Reset
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  {HR_GRANTABLE.map((cap) => {
                    const def = CAPS.find((c) => c.cap === cap)!
                    const on = hrGrantFor(p.id, cap)
                    return (
                      <div key={cap} className="acc-toggle-row">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>{def.label}</div>
                          <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>{def.desc}</div>
                        </div>
                        <Toggle checked={on} label={`${def.label} for ${p.name}`} onChange={(v) => setHrGrant(p.id, cap, v)} />
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </>
  )
}
