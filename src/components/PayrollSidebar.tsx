import { NavItem, NavGroupLabel } from './NavItem'
import { ApprovalIcon, GridIcon, SettingsGearIcon, WalletIcon } from './icons'
import { useCan } from '../data/access'
import { usePayrollPeriods } from '../data/payroll'

export type PayrollSection = 'dashboard' | 'reviews' | 'my-payroll' | 'settings'

export default function PayrollSidebar({ active }: { active: PayrollSection }) {
  const periods = usePayrollPeriods()
  const manage = useCan('payroll.manage')
  const needsAttention = periods.filter((p) => p.status === 'Under review' || p.status === 'Update needed').length

  return (
    <>
      <NavGroupLabel label="General" />
      {manage && <NavItem to="/payroll" icon={<GridIcon color={active === 'dashboard' ? 'var(--color-text-inverse)' : undefined} />} label="Dashboard" active={active === 'dashboard'} />}
      {manage && <NavItem to="/payroll/reviews" icon={<ApprovalIcon color={active === 'reviews' ? 'var(--color-text-inverse)' : undefined} />} label="Reviews" active={active === 'reviews'} badge={needsAttention} />}
      <NavItem to="/payroll/my" icon={<WalletIcon color={active === 'my-payroll' ? 'var(--color-text-inverse)' : undefined} />} label="My Payroll" active={active === 'my-payroll'} />
      {manage && <NavItem to="/payroll/settings" icon={<SettingsGearIcon color={active === 'settings' ? 'var(--color-text-inverse)' : undefined} />} label="Payroll settings" active={active === 'settings'} />}
    </>
  )
}
