import { useCan, type Cap } from '../data/access'
import { NavItem, NavGroupLabel, NavSep } from './NavItem'
import {
  GridIcon,
  ClockIcon,
  LetterIcon,
  PolicyIcon,
  BenefitsIcon,
  DollarIcon,
  WalletIcon,
  StaffingIcon,
  FlagIcon,
  RecordsIcon,
  CalendarIcon,
  PeopleIcon,
  TrendingUpIcon,
  LogOutIcon,
  CheckCircleIcon,
  ClipboardIcon,
} from './icons'

// Every item the live reference's HR sidebar has, so navigation always matches it even
// before a page is built for real — unbuilt ones just land on the shared ComingSoon screen.
const MY_HR_ITEMS = [
  { key: 'leave', to: '/hr/leave', label: 'My Leave', icon: ClockIcon },
  { key: 'letters', to: '/hr/letters', label: 'My Letters', icon: LetterIcon },
  { key: 'policies', to: '/hr/policies', label: 'Policies', icon: PolicyIcon },
  { key: 'signature-requests', to: '/hr/signature-requests', label: 'Signature Requests', icon: ClipboardIcon },
  { key: 'benefits', to: '/hr/benefits', label: 'Benefits', icon: BenefitsIcon },
  { key: 'expenses', to: '/hr/expenses', label: 'Expenses', icon: DollarIcon },
  { key: 'financial-support', to: '/hr/financial-support', label: 'Financial Support', icon: WalletIcon },
  { key: 'my-referrals', to: '/hr/my-referrals', label: 'My Referrals', icon: StaffingIcon },
  { key: 'my-milestones', to: '/hr/my-milestones', label: 'My Milestones', icon: FlagIcon },
]

const MANAGE_ITEMS = [
  { key: 'manage-leave', to: '/hr/leave-approvals', label: 'Leave', icon: PeopleIcon, cap: 'leave.approve' as Cap },
  { key: 'letter-desk', to: '/hr/letter-desk', label: 'Letter Desk', icon: LetterIcon, cap: 'hr.manage' as Cap },
  { key: 'templates', to: '/hr/templates', label: 'Templates', icon: RecordsIcon, cap: 'hr.manage' as Cap },
  { key: 'holidays', to: '/hr/holidays', label: 'Holidays', icon: CalendarIcon, cap: 'hr.manage' as Cap },
  { key: 'pre-onboarding', to: '/hr/pre-onboarding', label: 'Pre-Onboarding', icon: PeopleIcon, cap: 'hr.lifecycle' as Cap },
  { key: 'onboarding', to: '/hr/onboarding', label: 'Onboarding', icon: TrendingUpIcon, cap: 'hr.lifecycle' as Cap },
  { key: 'offboarding', to: '/hr/offboarding', label: 'Offboarding', icon: LogOutIcon, cap: 'hr.lifecycle' as Cap },
  { key: 'manage-policies', to: '/hr/policies-admin', label: 'Policies', icon: PolicyIcon, cap: 'hr.policies' as Cap },
  { key: 'check-ins', to: '/hr/check-ins', label: 'Check-ins', icon: CheckCircleIcon, cap: 'people.insights' as Cap },
  { key: 'team-milestones', to: '/hr/team-milestones', label: 'Team Milestones', icon: FlagIcon, cap: 'people.insights' as Cap },
  { key: 'forms', to: '/hr/forms', label: 'Forms', icon: ClipboardIcon, cap: 'hr.manage' as Cap },
  { key: 'compensation', to: '/hr/compensation', label: 'Compensation', icon: WalletIcon, cap: 'hr.compensation' as Cap },
  { key: 'finance-support', to: '/hr/finance-support', label: 'Finance Support', icon: DollarIcon, cap: 'hr.finance' as Cap },
  { key: 'referrals', to: '/hr/referrals', label: 'Referrals', icon: StaffingIcon, cap: 'hr.manage' as Cap },
]

function useVisible<T extends { cap?: Cap }>(items: T[]): T[] {
  // One hook call per cap keeps the hook order stable; the lists are short and static.
  const flags = [...new Set(items.map((i) => i.cap).filter(Boolean))] as Cap[]
  const allowed: Record<string, boolean> = {}
  for (const c of flags) allowed[c] = useCan(c) // eslint-disable-line react-hooks/rules-of-hooks
  return items.filter((i) => !i.cap || allowed[i.cap])
}

export default function HrSidebar({ active, badges = {} }: { active: string; badges?: Record<string, number> }) {
  const manage = useVisible(MANAGE_ITEMS as Array<(typeof MANAGE_ITEMS)[number] & { cap?: Cap }>)
  const showOverview = useCan('people.insights')
  return (
    <>
      {showOverview && (
        <>
          <NavItem to="/hr/overview" icon={<GridIcon color={active === 'overview' ? 'var(--color-text-inverse)' : undefined} />} label="Overview" active={active === 'overview'} />
          <NavSep />
        </>
      )}
      <NavGroupLabel label="My HR" />
      {MY_HR_ITEMS.map(({ key, to, label, icon: Icon }) => (
        <NavItem
          key={key}
          to={to}
          icon={<Icon color={active === key ? 'var(--color-text-inverse)' : undefined} />}
          label={label}
          active={active === key}
        />
      ))}
      {manage.length > 0 && (
        <>
          <NavSep />
          <NavGroupLabel label="Manage" />
        </>
      )}
      {manage.map(({ key, to, label, icon: Icon }) => (
        <NavItem
          key={key}
          to={to}
          icon={<Icon color={active === key ? 'var(--color-text-inverse)' : undefined} />}
          label={label}
          active={active === key}
          badge={badges[key]}
        />
      ))}
    </>
  )
}
