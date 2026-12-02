import React from 'react';
import {
  Activity,
  LayoutDashboard,
  LockKeyhole,
  LogOut,
  Radio,
  Settings,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';

const ADMIN_NAV = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'participants', label: 'Participants', icon: Users },
  { id: 'challenges', label: 'Challenge Management', icon: LockKeyhole },
  { id: 'leaderboard', label: 'Live Leaderboard', icon: Trophy },
  { id: 'submissions', label: 'Submissions', icon: Activity },
  { id: 'controls', label: 'Event Controls', icon: Radio },
  { id: 'settings', label: 'Admin Settings', icon: Settings },
];

export function AdminSidebar({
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
        aria-label="Admin navigation"
      >
        <div className="dash-sidebar__brand">
          <div className="wordmark">
            <span className="wordmark__emblem" aria-hidden="true">
              <Shield size={17} strokeWidth={1.9} />
            </span>
            <div className="wordmark__text">
              <span className="wordmark__name">COLD CIPHER</span>
              <span className="wordmark__tagline">ADMIN CONTROL CENTER</span>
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

        <nav className="dash-nav" aria-label="Admin sections">
          <span className="dash-nav__section mono-detail">CONTROL PLANE</span>
          <ul className="dash-nav__list">
            {ADMIN_NAV.map((item) => {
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
