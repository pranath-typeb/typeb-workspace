import type { ReactNode } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { LockIcon } from './icons'
import { useCan, type Cap } from '../data/access'
import { ROLE_META, SESSION_ROLE } from '../data/session'

// Wraps a route: shows the page only when the signed-in role has the capability, otherwise a calm
// "you don't have access" screen with a way out (never a blank page or a silent redirect).
export default function Guard({ cap, children, redirect }: { cap: Cap; children: ReactNode; redirect?: string }) {
  const allowed = useCan(cap)
  if (allowed) return <>{children}</>
  if (redirect) return <Navigate to={redirect} replace />
  return (
    <section className="stage" style={{ alignItems: 'center', background: 'var(--color-background-subtle)' }}>
      <div className="access-denied">
        <div className="access-denied-icon"><LockIcon size={22} color="var(--color-text-secondary)" /></div>
        <div className="serif" style={{ fontSize: 24, letterSpacing: '-0.8px' }}>You don't have access to this page</div>
        <div style={{ fontSize: 13, color: 'var(--color-text-secondary)', lineHeight: 1.6 }}>
          You're signed in as <b>{ROLE_META[SESSION_ROLE].label}</b>. This area is for roles with extra permissions. If you need it, ask an admin to grant access.
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
          <Link to="/" className="btn-dark">Back to dashboard</Link>
          <Link to="/login" className="btn-outline">Switch role</Link>
        </div>
      </div>
    </section>
  )
}

// Inline version: render children only when the role has the capability (buttons, nav items, columns).
export function Can({ cap, children }: { cap: Cap; children: ReactNode }) {
  const allowed = useCan(cap)
  return allowed ? <>{children}</> : null
}
