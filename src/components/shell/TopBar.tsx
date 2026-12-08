import { useEffect, useRef, useState } from 'react'
import bellIcon from '../../assets/icons/bell.svg'
import chevronIcon from '../../assets/icons/chevron-down.svg'
import searchIcon from '../../assets/icons/search.svg'
import { profileInitials, profileSummary } from '../../lib/profile'
import { useStore } from '../../store/hooks'

interface Props {
  menuOpen: boolean
  onToggleMenu: () => void
}

/** "Welcome back, <name>", search, notifications, and the account menu. Shown above every page. */
export function TopBar({ menuOpen, onToggleMenu }: Props) {
  const { profile } = useStore().state
  const [accountOpen, setAccountOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  // ⌘K (or Ctrl+K) jumps to the search box.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        searchRef.current?.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(' ')

  return (
    <header className="topbar">
      <button
        type="button"
        className="menu-button"
        aria-label="Menu"
        aria-expanded={menuOpen}
        aria-controls="app-sidebar"
        onClick={onToggleMenu}
      >
        <span /><span /><span />
      </button>
      <h2>Welcome back{profile.preferredName ? `, ${profile.preferredName}` : ''}</h2>
      <div className="top-actions">
        {/* TODO(team): search isn't connected to anything yet. */}
        <label className="global-search">
          <img className="search-icon" src={searchIcon} alt="" />
          <input ref={searchRef} type="search" placeholder="Search Niner Path" aria-label="Search Niner Path" />
          <kbd>⌘ K</kbd>
        </label>
        <button className="icon-button" type="button" aria-label="Notifications (unread)">
          <img src={bellIcon} alt="" />
        </button>
        <button
          className="avatar-button"
          type="button"
          aria-label="Account menu"
          aria-expanded={accountOpen}
          aria-controls="account-menu"
          onClick={() => setAccountOpen((o) => !o)}
          onKeyDown={(e) => { if (e.key === 'Escape') setAccountOpen(false) }}
        >
          <span className="avatar avatar-fallback" aria-hidden="true">{profileInitials(profile)}</span>
          <img className="chevron" src={chevronIcon} alt="" />
        </button>
        {accountOpen && (
          <div className="account-menu" id="account-menu">
            <div>
              <span className="avatar avatar-fallback menu-avatar" aria-hidden="true">{profileInitials(profile)}</span>
              <span>
                <strong>{fullName}</strong>
                <small>{profileSummary(profile)}</small>
              </span>
            </div>
            <a href="#/profile" onClick={() => setAccountOpen(false)}>My Profile</a>
            <a href="#/onboarding" onClick={() => setAccountOpen(false)}>Edit my profile</a>
            <a href="#/settings" onClick={() => setAccountOpen(false)}>Settings</a>
          </div>
        )}
      </div>
    </header>
  )
}
