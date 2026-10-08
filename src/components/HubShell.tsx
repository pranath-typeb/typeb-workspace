import type { ReactNode } from 'react'
import AppShell from './AppShell'
import { NavItem, NavGroupLabel, NavSep } from './NavItem'
import { BookIcon, KeyIcon, RecordsIcon, TrendingUpIcon } from './icons'
import { useCan } from '../data/access'

export type HubSection = 'library' | 'knowledge' | 'access' | 'manage-documents' | 'manage-knowledge' | 'manage-access'

// Shell for every Hub page: Library / Knowledge / Shared access for everyone, plus a Manage group for people who publish.
export default function HubShell({ active, children }: { active: HubSection; children: ReactNode }) {
  const manage = useCan('hub.manage')
  const c = (k: HubSection) => (active === k ? 'var(--color-text-inverse)' : undefined)
  return (
    <AppShell
      appIcon={<BookIcon size={16} color="var(--color-text-secondary)" />}
      appLabel="Hub"
      appHref="/hub"
      sidebar={
        <>
          <NavItem to="/hub" icon={<RecordsIcon color={c('library')} />} label="Library" active={active === 'library'} />
          <NavItem to="/hub/knowledge" icon={<TrendingUpIcon color={c('knowledge')} />} label="Knowledge" active={active === 'knowledge'} />
          <NavItem to="/hub/access" icon={<KeyIcon color={c('access')} />} label="Shared access" active={active === 'access'} />
          {manage && (
            <>
              <NavSep />
              <NavGroupLabel label="Manage" />
              <NavItem to="/hub/manage/documents" icon={<RecordsIcon color={c('manage-documents')} />} label="Documents" active={active === 'manage-documents'} />
              <NavItem to="/hub/manage/knowledge" icon={<TrendingUpIcon color={c('manage-knowledge')} />} label="Knowledge" active={active === 'manage-knowledge'} />
              <NavItem to="/hub/manage/access" icon={<KeyIcon color={c('manage-access')} />} label="Shared access" active={active === 'manage-access'} />
            </>
          )}
        </>
      }
    >
      {children}
    </AppShell>
  )
}
