import React, { useEffect, useState } from 'react';
import {
  Activity,
  Award,
  CheckCircle2,
  Clock,
  Radio,
  RefreshCw,
  Send,
  Users,
} from 'lucide-react';
import { fetchAdminOverview } from '../../utils/adminApi';
import { useLiveEventTimer } from '../../utils/useEventTimer';
import { AlertBanner } from '../AlertBanner';

export function AdminOverview({ onNavigate }) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const timer = useLiveEventTimer(data?.eventState);

  async function loadOverview() {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetchAdminOverview();
      setData(res);
    } catch (err) {
      setError(err.message || 'Unable to load command center metrics.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadOverview();
    const timer = setInterval(loadOverview, 10000);
    return () => clearInterval(timer);
  }, []);

  const stats = data?.stats || {};
  const totalSubs = stats.totalSubmissions || 0;
  const correctSubs = stats.correctSubmissions || 0;
  const incorrectSubs = stats.incorrectSubmissions || 0;
  const correctPct = totalSubs > 0 ? Math.round((correctSubs / totalSubs) * 100) : 0;

  const statCards = [
    {
      label: 'TOTAL REGISTERED PLAYERS',
      value: String(stats.totalRegisteredPlayers ?? 0),
      sub: `${stats.totalSquads ?? 0} registered squads`,
      icon: Users,
    },
    {
      label: 'ACTIVE PLAYERS',
      value: String(stats.activePlayers ?? 0),
      sub: 'Live sessions & active squads',
      icon: Activity,
    },
    {
      label: 'CHALLENGES COMPLETED',
      value: String(stats.challengesCompleted ?? 0),
      sub: 'Verified level solves',
      icon: CheckCircle2,
    },
    {
      label: 'TOTAL SUBMISSIONS',
      value: String(stats.totalSubmissions ?? 0),
      sub: `${correctSubs} correct · ${incorrectSubs} incorrect`,
      icon: Send,
    },
    {
      label: 'EVENT STATUS & TIMER',
      value: `${stats.eventStatus || 'LIVE'} · ${timer.formatted}`,
      sub:
        timer.status === 'LIVE'
          ? 'Timing active · Counting elapsed time'
          : timer.status === 'PAUSED'
          ? 'Timing frozen · Paused'
          : 'Timing stopped · Refreshed to 00:00',
      icon: Clock,
      action: () => onNavigate('controls'),
    },
    {
      label: 'TOP PLAYER',
      value: stats.topPlayer ? stats.topPlayer.name : '—',
      sub: stats.topPlayer
        ? `${stats.topPlayer.points} PTS · ${stats.topPlayer.completedCount}/10 solved`
        : 'No solves recorded yet',
      icon: Award,
    },
  ];

  return (
    <div className="overview-stack">
      <section className="mission-hero" aria-label="Command Center Header">
        <div className="mission-hero__top">
          <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <div className="mission-status-pill">
              <span className="status-dot" aria-hidden="true" />
              <span className="mono-detail">
                OPERATIONS: {stats.eventStatus || 'LIVE'}
              </span>
            </div>

            <div
              className={`mission-status-pill ${
                timer.status === 'LIVE'
                  ? 'timer-badge--live'
                  : timer.status === 'PAUSED'
                  ? 'timer-badge--paused'
                  : 'timer-badge--stopped'
              }`}
            >
              <Clock size={13} aria-hidden="true" />
              <span className="mono-detail">
                TIMER: {timer.formatted} {timer.status === 'PAUSED' ? '(FROZEN)' : ''}
              </span>
            </div>
          </div>

          <button
            type="button"
            className="btn-secondary refresh-btn"
            onClick={loadOverview}
            disabled={isLoading}
          >
            <RefreshCw
              size={14}
              className={isLoading ? 'spin' : ''}
              aria-hidden="true"
            />
            <span>Refresh Telemetry</span>
          </button>
        </div>

        <h1 className="mission-hero__title">COMMAND CENTER</h1>
        <p className="mission-hero__subtitle">
          Monitor participants, manage encrypted challenges and control competition operations.
        </p>
      </section>

      {error ? <AlertBanner tone="error" message={error} /> : null}

      <section className="admin-stats-grid" aria-label="Command Center Metrics">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className={`stat-card ${card.action ? 'stat-card--interactive' : ''}`}
              onClick={card.action}
            >
              <div className="stat-card__top">
                <span className="stat-card__label mono-detail">{card.label}</span>
                <span className="stat-card__icon" aria-hidden="true">
                  <Icon size={16} />
                </span>
              </div>
              <div className="stat-card__value stat-card__value--sm">{card.value}</div>
              <div className="stat-card__sub">{card.sub}</div>
            </article>
          );
        })}
      </section>

      <section className="analytics-grid" aria-label="Competition Analytics">
        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Challenge-Wise Completion Rate</h2>
          </div>

          <div className="analytics-bars">
            {(data?.challengeCompletionRates || []).map((item) => (
              <div key={item.id} className="analytics-bar-row">
                <div className="analytics-bar-row__meta">
                  <span className="mono-detail">{item.code}</span>
                  <span className="analytics-bar-row__title">{item.title}</span>
                  <span className="mono-detail">
                    {item.completions} ({item.completionRate}%)
                  </span>
                </div>
                <div className="analytics-track">
                  <div
                    className="analytics-fill"
                    style={{ width: `${Math.min(100, item.completionRate)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </article>

        <div className="analytics-side">
          <article className="profile-card">
            <div className="profile-card__header">
              <h2 className="profile-card__title">Submission Accuracy Breakdown</h2>
            </div>

            <div className="submission-ratio">
              <div className="submission-ratio__nums">
                <div>
                  <span className="mono-detail">CORRECT</span>
                  <strong className="text-success">{correctSubs}</strong>
                </div>
                <div>
                  <span className="mono-detail">INCORRECT</span>
                  <strong className="text-danger">{incorrectSubs}</strong>
                </div>
                <div>
                  <span className="mono-detail">RATE</span>
                  <strong>{correctPct}%</strong>
                </div>
              </div>

              <div className="analytics-track analytics-track--lg">
                <div
                  className="analytics-fill analytics-fill--success"
                  style={{ width: `${correctPct}%` }}
                />
              </div>
            </div>
          </article>

          <article className="profile-card">
            <div className="profile-card__header">
              <h2 className="profile-card__title">Recent Registrations</h2>
            </div>

            {(data?.recentRegistrations || []).length === 0 ? (
              <p className="section-header__subtitle">No registrations recorded yet.</p>
            ) : (
              <ul className="recent-reg-list">
                {(data?.recentRegistrations || []).map((reg) => (
                  <li key={reg.subjectKey} className="recent-reg-item">
                    <div>
                      <strong>{reg.name}</strong>
                      <span className="mono-detail">{reg.registerNumber}</span>
                    </div>
                    <span className="mono-detail">
                      {new Date(reg.registeredAt).toLocaleDateString()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        </div>
      </section>
    </div>
  );
}
