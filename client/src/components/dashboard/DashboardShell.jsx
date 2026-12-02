import React, { useEffect, useState } from 'react';
import { fetchDashboardOverview, logoutSession } from '../../utils/api';
import { AlertBanner } from '../AlertBanner';
import { ChallengeGrid } from './ChallengeGrid';
import { ChallengeView } from './ChallengeView';
import { LeaderboardView } from './LeaderboardView';
import { ProfileView } from './ProfileView';
import { Sidebar } from './Sidebar';
import { StatsGrid } from './StatsGrid';
import { TopNav } from './TopNav';

export function DashboardShell({ initialBanner = '', onSignedOut }) {
  const [activeNav, setActiveNav] = useState('overview');
  const [selectedChallengeId, setSelectedChallengeId] = useState(null);
  const [overview, setOverview] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  async function loadOverview(silent = false) {
    if (!silent) {
      setIsLoading(true);
    }
    setError('');
    try {
      const data = await fetchDashboardOverview();
      setOverview(data);
    } catch (err) {
      if (err.status === 401) {
        onSignedOut();
        return;
      }
      if (!silent) {
        setError(err.message || 'Unable to load dashboard telemetry.');
      }
    } finally {
      if (!silent) {
        setIsLoading(false);
      }
    }
  }

  useEffect(() => {
    loadOverview(false);
    const timer = setInterval(() => loadOverview(true), 3500);
    return () => clearInterval(timer);
  }, []);

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await logoutSession();
      onSignedOut();
    } catch (err) {
      setError(err.message || 'Unable to sign out right now.');
    } finally {
      setIsLoggingOut(false);
    }
  }

  function handleSelectNav(navId) {
    setSelectedChallengeId(null);
    setActiveNav(navId);
  }

  function handleOpenChallenge(challengeId) {
    setSelectedChallengeId(challengeId);
    setActiveNav('challenges');
  }

  function handleProgressUpdated(nextStats, nextChallenges) {
    setOverview((prev) =>
      prev
        ? {
            ...prev,
            stats: nextStats,
            challenges: nextChallenges,
          }
        : prev
    );
  }

  const sidebarHighlight = selectedChallengeId ? 'challenges' : activeNav;

  return (
    <div className="dash-layout">
      <Sidebar
        activeNav={sidebarHighlight}
        onSelectNav={handleSelectNav}
        onLogout={handleLogout}
        isLoggingOut={isLoggingOut}
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
      />

      <div className="dash-main">
        <TopNav
          agent={overview?.agent}
          totalPoints={overview?.stats?.totalPoints ?? 0}
          eventState={overview?.eventState}
          missionStatus={overview?.missionStatus}
          onOpenSidebar={() => setIsSidebarOpen(true)}
          onOpenProfile={() => handleSelectNav('profile')}
        />

        <main className="dash-content">
          {error ? <AlertBanner tone="error" message={error} /> : null}

          {isLoading && !overview ? (
            <div className="detail-card">
              <div className="session-skeleton">
                <div className="skeleton-line skeleton-line--title" />
                <div className="skeleton-line skeleton-line--sub" />
                <div className="skeleton-line skeleton-line--field" />
                <div className="skeleton-line skeleton-line--field" />
              </div>
            </div>
          ) : selectedChallengeId ? (
            <ChallengeView
              challengeId={selectedChallengeId}
              onBack={() => setSelectedChallengeId(null)}
              onOpenNext={(nextId) => setSelectedChallengeId(nextId)}
              onProgressUpdated={handleProgressUpdated}
            />
          ) : activeNav === 'challenges' ? (
            <ChallengeGrid
              challenges={overview?.challenges || []}
              onOpenChallenge={handleOpenChallenge}
              showFilters
            />
          ) : activeNav === 'leaderboard' ? (
            <LeaderboardView />
          ) : activeNav === 'profile' ? (
            <ProfileView overview={overview} />
          ) : (
            <div className="overview-stack">
              {initialBanner ? (
                <AlertBanner tone="success" message={initialBanner} />
              ) : null}

              <section className="mission-hero" aria-label="Mission Overview">
                <div className="mission-hero__top">
                  <div className="mission-status-pill">
                    <span className="status-dot" aria-hidden="true" />
                    <span className="mono-detail">
                      MISSION STATUS: {overview?.missionStatus || 'ACTIVE'}
                    </span>
                  </div>
                </div>

                <h1 className="mission-hero__title">YOUR MISSION STARTS HERE.</h1>
                <p className="mission-hero__subtitle">
                  Decode intercepted messages, solve cryptographic puzzles and uncover the hidden truth.
                </p>
              </section>

              <StatsGrid stats={overview?.stats} />

              <ChallengeGrid
                challenges={overview?.challenges || []}
                onOpenChallenge={handleOpenChallenge}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
