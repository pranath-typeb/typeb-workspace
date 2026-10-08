// Who is signed in, and as what. The role picker on the login page writes this and reloads, so every
// module (data stores, pages) sees one stable identity for the whole page life — no store needs to
// react to a mid-session identity change. Kept free of other data imports so people.ts can use it.

export type Role = 'admin' | 'hr' | 'manager' | 'member'

export const ROLES: Role[] = ['admin', 'hr', 'manager', 'member']

export const ROLE_META: Record<Role, { label: string; short: string; tagline: string; sees: string; personId: string }> = {
  admin: {
    label: 'Admin',
    short: 'Admin',
    tagline: 'Runs the workspace',
    sees: 'Everything, plus access control and payroll',
    personId: 'pranath-b',
  },
  hr: {
    label: 'HR',
    short: 'HR',
    tagline: 'People operations',
    sees: 'Every person and every HR workflow',
    personId: 'amina-diallo',
  },
  manager: {
    label: 'Line Manager',
    short: 'Manager',
    tagline: 'Leads a small team',
    sees: 'Their team: approvals, timesheets, leave',
    personId: 'hashan-wijesinghe',
  },
  member: {
    label: 'Team member',
    short: 'Member',
    tagline: 'Everyday user',
    sees: 'Only their own time, leave, pay and profile',
    personId: 'ajith-pathmanathan',
  },
}

const KEY = 'typeb-hr.session.v1'

function read(): Role {
  try {
    const v = localStorage.getItem(KEY)
    if (v && (ROLES as string[]).includes(v)) return v as Role
  } catch {
    // storage blocked — fall back to admin so the app stays usable
  }
  return 'admin'
}

export const SESSION_ROLE: Role = read()
export const SESSION_PERSON_ID: string = ROLE_META[SESSION_ROLE].personId

export function signInAs(role: Role, to = '/') {
  try {
    localStorage.setItem(KEY, role)
  } catch {
    // ignore
  }
  // Full navigation (not router push) so all module-level state re-initialises for the new identity.
  window.location.assign(to)
}
