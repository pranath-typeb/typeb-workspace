import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDownIcon, CloseIcon, PlusIcon } from './icons'
import { setSidebarCollapsed, useSidebarCollapsed } from '../data/sidebar'

interface AppShellProps {
  appIcon: ReactNode
  appLabel: string
  appHref: string
  sidebar: ReactNode
  children: ReactNode
}

// Sidebar starts collapsed to an icon rail on phones/small tablets so it doesn't
// eat most of the screen on first render. On wider screens the collapsed/expanded choice is shared by
// every page (see data/sidebar.ts), so it stays however you left it.
function isNarrowViewport(): boolean {
  return typeof window !== 'undefined' && window.innerWidth < 768
}

export default function AppShell({ appIcon, appLabel, appHref, sidebar, children }: AppShellProps) {
  const narrow = isNarrowViewport()
  const [localCollapsed, setLocalCollapsed] = useState(true)
  const sharedCollapsed = useSidebarCollapsed()
  const collapsed = narrow ? localCollapsed : sharedCollapsed
  const setCollapsed = (update: boolean | ((current: boolean) => boolean)) => {
    const next = typeof update === 'function' ? update(collapsed) : update
    if (narrow) setLocalCollapsed(next)
    else setSidebarCollapsed(next)
  }
  const sidebarRef = useRef<HTMLDivElement>(null)

  // On phones the sidebar is a horizontal chip strip — bring the active section into view.
  useEffect(() => {
    if (!window.matchMedia('(max-width: 640px)').matches) return
    const strip = sidebarRef.current?.querySelector<HTMLElement>('.sidebar-inner')
    const active = strip?.querySelector<HTMLElement>('.navitem')
    if (strip && active) strip.scrollLeft = Math.max(0, active.offsetLeft - strip.clientWidth / 2 + active.offsetWidth / 2)
  }, [])

  // A collapsed rail taller than the viewport scrolls inside its box (see .sidebar-long in index.css).
  const [longRail, setLongRail] = useState(false)
  const [railEdge, setRailEdge] = useState<'top' | 'middle' | 'end'>('top')
  useEffect(() => {
    const measure = () => {
      const inner = sidebarRef.current?.querySelector<HTMLElement>('.sidebar-inner')
      if (!inner) return
      const cap = window.innerHeight - 160
      const long = collapsed && !window.matchMedia('(max-width: 640px)').matches && inner.scrollHeight > cap
      setLongRail(long)
      inner.querySelectorAll<HTMLElement>('[data-tooltip]').forEach((el) => {
        if (long) el.title = el.dataset.tooltip ?? ''
        else el.removeAttribute('title')
      })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  })

  // Which edge the long rail is scrolled to — drives the fade + "more below" chevron.
  useEffect(() => {
    const inner = sidebarRef.current?.querySelector<HTMLElement>('.sidebar-inner')
    if (!inner || !longRail) return
    const update = () => setRailEdge(inner.scrollTop < 4 ? 'top' : inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 4 ? 'end' : 'middle')
    update()
    inner.addEventListener('scroll', update, { passive: true })
    return () => inner.removeEventListener('scroll', update)
  }, [longRail])

  return (
    <section className="stage">
      <div className="canvas">
        <div className="topbar">
          <Link to={appHref} className="topbar-app">
            {appIcon}
            <span className="topbar-app-label">{appLabel}</span>
          </Link>
          <Link
            to="/"
            style={{ width: 28, height: 28, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            aria-label="Close"
          >
            <CloseIcon color="var(--color-text-secondary)" />
          </Link>
        </div>

        <div className="body-row">
          {!collapsed && <div className="sidebar-backdrop" onClick={() => setCollapsed(true)} />}
          <div ref={sidebarRef} className={`sidebar${collapsed ? ' sidebar-collapsed' : ''}${longRail ? ` sidebar-long edge-${railEdge}` : ''}`} style={{ alignSelf: 'flex-start' }}>
            <div className="sidebar-inner">{sidebar}</div>
            {longRail && railEdge !== 'end' && (
              <button
                className="rail-more"
                aria-label="Scroll for more"
                onClick={() => sidebarRef.current?.querySelector<HTMLElement>('.sidebar-inner')?.scrollBy({ top: 220, behavior: 'smooth' })}
              >
                <ChevronDownIcon size={12} color="currentColor" />
              </button>
            )}
            <button
              className="sidebar-fab"
              aria-label={collapsed ? 'Open sidebar' : 'Close sidebar'}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed((v) => !v)}
            >
              <PlusIcon color="#fff" />
            </button>
          </div>

          <div className="content">{children}</div>
        </div>
      </div>
    </section>
  )
}
