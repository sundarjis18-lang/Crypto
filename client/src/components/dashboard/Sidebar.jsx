import React from 'react';
import {
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Shield,
  Trophy,
  UserCircle2,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'challenges', label: 'Challenges', icon: LockKeyhole },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'profile', label: 'My Profile', icon: UserCircle2 },
];

export function Sidebar({
  activeNav,
  onSelectNav,
  onLogout,
  isLoggingOut,
  isOpen,
  onClose,
}) {
  return (
    <>
      {isOpen ? (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={`dash-sidebar ${isOpen ? 'is-open' : ''}`}
        aria-label="Dashboard navigation"
      >
        <div className="dash-sidebar__brand">
          <div className="wordmark">
            <span className="wordmark__emblem" aria-hidden="true">
              <Shield size={17} strokeWidth={1.9} />
            </span>
            <div className="wordmark__text">
              <span className="wordmark__name">COLD CIPHER</span>
              <span className="wordmark__tagline">SRCAS CYBER CLUB</span>
            </div>
          </div>

          <button
            type="button"
            className="dash-sidebar__close"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <X size={18} />
          </button>
        </div>

        <nav className="dash-nav" aria-label="Primary">
          <span className="dash-nav__section mono-detail">OPERATIONS</span>
          <ul className="dash-nav__list">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`dash-nav__item ${isActive ? 'is-active' : ''}`}
                    onClick={() => {
                      onSelectNav(item.id);
                      onClose();
                    }}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon size={17} aria-hidden="true" />
                    <span>{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="dash-sidebar__footer">
          <button
            type="button"
            className="dash-nav__item dash-nav__item--logout"
            onClick={onLogout}
            disabled={isLoggingOut}
          >
            <LogOut size={17} aria-hidden="true" />
            <span>{isLoggingOut ? 'Signing Out...' : 'Logout'}</span>
          </button>
        </div>
      </aside>
    </>
  );
}
