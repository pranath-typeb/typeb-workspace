import { ROLES, ROLE_META, SESSION_ROLE, signInAs } from '../data/session'

// Demo helper in the account menu: jump between the four roles without going back through sign-in.
export default function RoleSwitcher({ onDark, variant }: { onDark?: boolean; variant?: 'menu' }) {
  const go = (r: (typeof ROLES)[number]) => r !== SESSION_ROLE && signInAs(r, window.location.pathname.replace(/^\/app/, '') || '/')
  if (variant === 'menu') {
    // Same look as the Theme row in the phone menu.
    return (
      <div className="mn-theme mn-theme-2" role="radiogroup" aria-label="Switch role">
        {ROLES.map((r) => (
          <button key={r} role="radio" aria-checked={r === SESSION_ROLE} className={`mn-theme-btn${r === SESSION_ROLE ? ' active' : ''}`} onClick={() => go(r)}>
            {ROLE_META[r].short}
          </button>
        ))}
      </div>
    )
  }
  return (
    <div className={`role-switch${onDark ? ' on-dark' : ''}`}>
      <div className="role-switch-title">Viewing as</div>
      <div className="role-switch-row" role="radiogroup" aria-label="Switch role">
        {ROLES.map((r) => (
          <button key={r} role="radio" aria-checked={r === SESSION_ROLE} className={`role-switch-pill${r === SESSION_ROLE ? ' on' : ''}`} onClick={() => r !== SESSION_ROLE && signInAs(r, window.location.pathname.replace(/^\/app/, '') || '/')}>
            {ROLE_META[r].short}
          </button>
        ))}
      </div>
    </div>
  )
}
