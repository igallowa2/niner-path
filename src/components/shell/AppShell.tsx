import { useState, type ReactNode } from 'react'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import './shell.css'

/** The sidebar and top bar around every page (except onboarding). */
export function AppShell({ route, children }: { route: string; children: ReactNode }) {
  // On phones the sidebar is a menu that slides in.
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <div className="app-shell">
      <Sidebar route={route} open={menuOpen} onNavigate={() => setMenuOpen(false)} />
      {menuOpen && <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />}
      <div className="shell-main">
        <TopBar menuOpen={menuOpen} onToggleMenu={() => setMenuOpen((o) => !o)} />
        <main className="shell-content">{children}</main>
      </div>
    </div>
  )
}
