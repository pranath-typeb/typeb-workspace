import { useState } from 'react'
import AuthLayout from '../../components/AuthLayout'
import { IdBadgeIcon, PeopleIcon, PolicyIcon, TargetIcon, CheckIcon } from '../../components/icons'
import { ROLES, ROLE_META, SESSION_ROLE, signInAs, type Role } from '../../data/session'
import { personById } from '../../data/people'
import { avatarContent } from '../../components/Avatar'

const ROLE_ICON: Record<Role, (c: string) => JSX.Element> = {
  admin: (c) => <PolicyIcon size={18} color={c} />,
  hr: (c) => <IdBadgeIcon size={18} color={c} />,
  manager: (c) => <PeopleIcon size={18} color={c} />,
  member: (c) => <TargetIcon size={18} color={c} />,
}

// Demo sign-in: pick who you're signing in as. Each role is a real person in the directory, so the whole
// app (time, leave, pay, approvals) shows what that person would actually see.
export default function SignIn() {
  const [role, setRole] = useState<Role>(SESSION_ROLE)
  return (
    <AuthLayout title="Sign in to Type B OS" subtitle="Choose how you want to sign in. What you see depends on your role.">
      <div role="radiogroup" aria-label="Sign in as" className="role-list">
        {ROLES.map((r) => {
          const meta = ROLE_META[r]
          const person = personById(meta.personId)
          const on = role === r
          return (
            <button key={r} type="button" role="radio" aria-checked={on} className={`role-card${on ? ' on' : ''}`} onClick={() => setRole(r)}>
              <span className="role-card-icon">{ROLE_ICON[r]('currentColor')}</span>
              <span className="role-card-main">
                <span className="role-card-title">{meta.label}</span>
                <span className="role-card-sub">{meta.sees}</span>
                {person && (
                  <span className="role-card-who">
                    <span className="avatar" style={{ width: 18, height: 18, fontSize: 8 }}>{avatarContent(person)}</span>
                    {person.name}
                  </span>
                )}
              </span>
              <span className="role-card-check">{on && <CheckIcon size={14} color="currentColor" />}</span>
            </button>
          )
        })}
      </div>
      <button className="btn-dark" style={{ justifyContent: 'center', width: '100%', height: 44 }} onClick={() => signInAs(role)}>
        Continue as {ROLE_META[role].label}
      </button>
      <div style={{ textAlign: 'center', fontSize: 11, color: 'var(--color-text-tertiary)' }}>
        Demo sign-in — you can switch role any time from your account menu.
      </div>
    </AuthLayout>
  )
}
