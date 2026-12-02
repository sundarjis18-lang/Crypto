import React, { useState } from 'react';
import { Menu, ShieldCheck } from 'lucide-react';
import { logoutAdmin } from '../../utils/adminApi';
import { AdminChallenges } from './AdminChallenges';
import { AdminEventControls } from './AdminEventControls';
import { AdminLeaderboard } from './AdminLeaderboard';
import { AdminOverview } from './AdminOverview';
import { AdminParticipants } from './AdminParticipants';
import { AdminSettings } from './AdminSettings';
import { AdminSidebar } from './AdminSidebar';
import { AdminSubmissions } from './AdminSubmissions';

export function AdminShell({ admin, onSignedOut }) {
  const [activeNav, setActiveNav] = useState('overview');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutAdmin();
      onSignedOut();
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="dash-layout">
      <AdminSidebar
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="dash-main">
        <header className="dash-topbar">
          <div className="dash-topbar__left">
            <button
              type="button"
              className="dash-topbar__menu-btn"
              onClick={() => setIsSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={19} />
            </button>

            <div className="dash-topbar__welcome">
              <span className="dash-topbar__greeting">
                COLD CIPHER — Admin Control Center
              </span>
              <div className="dash-topbar__identity">
                <span className="dash-topbar__name">
                  {admin?.fullName || 'Administrator'}
                </span>
                <span className="dash-topbar__reg mono-detail">
                  {admin?.username || 'CYBERCLUB'}
                </span>
              </div>
            </div>
          </div>

          <div className="dash-topbar__right">
            <span className="readonly-badge">
              <ShieldCheck size={13} aria-hidden="true" />
              <span>ADMIN CLEARANCE</span>
            </span>
          </div>
        </header>

        <main className="dash-content">
          {activeNav === 'participants' ? (
            <AdminParticipants />
          ) : activeNav === 'challenges' ? (
            <AdminChallenges />
          ) : activeNav === 'leaderboard' ? (
            <AdminLeaderboard />
          ) : activeNav === 'submissions' ? (
            <AdminSubmissions />
          ) : activeNav === 'controls' ? (
            <AdminEventControls />
          ) : activeNav === 'settings' ? (
            <AdminSettings />
          ) : (
            <AdminOverview onNavigate={setActiveNav} />
          )}
        </main>
      </div>
    </div>
  );
}
