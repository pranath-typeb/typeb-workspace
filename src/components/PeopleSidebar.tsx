import { useCan } from '../data/access'
import { NavItem, NavGroupLabel, NavSep } from './NavItem'
import { GridIcon, OrgChartIcon, PeopleIcon, InsightsIcon, RecordsIcon } from './icons'

export type PeopleSection = 'directory' | 'org-chart' | 'my-team' | 'insights' | 'records'

export default function PeopleSidebar({ active }: { active: PeopleSection }) {
  const insights = useCan('people.insights')
  const records = useCan('people.records')
  return (
    <>
      <NavItem to="/people" icon={<GridIcon color={active === 'directory' ? 'var(--color-text-inverse)' : undefined} />} label="Directory" active={active === 'directory'} />
      <NavItem to="/people/org-chart" icon={<OrgChartIcon color={active === 'org-chart' ? 'var(--color-text-inverse)' : undefined} />} label="Org chart" active={active === 'org-chart'} />
      <NavItem to="/people/my-team" icon={<PeopleIcon color={active === 'my-team' ? 'var(--color-text-inverse)' : undefined} />} label="My team" active={active === 'my-team'} />
      {insights && <NavItem to="/people/insights" icon={<InsightsIcon color={active === 'insights' ? 'var(--color-text-inverse)' : undefined} />} label="Insights" active={active === 'insights'} />}
      {records && (
        <>
          <NavSep />
          <NavGroupLabel label="Manage" />
          <NavItem to="/people/records" icon={<RecordsIcon color={active === 'records' ? 'var(--color-text-inverse)' : undefined} />} label="Employee records" active={active === 'records'} />
        </>
      )}
    </>
  )
}
