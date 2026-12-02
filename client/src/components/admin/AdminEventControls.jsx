import React, { useEffect, useState } from 'react';
import {
  Clock,
  Lock,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  Square,
  Unlock,
} from 'lucide-react';
import {
  fetchAdminEventState,
  lockAllAdminChallenges,
  resetAdminEventTimer,
  setAdminEventStatus,
  unlockAllAdminChallenges,
} from '../../utils/adminApi';
import { useLiveEventTimer } from '../../utils/useEventTimer';
import { AlertBanner } from '../AlertBanner';
import { ConfirmModal } from './ConfirmModal';

export function AdminEventControls() {
  const [eventState, setEventState] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [pendingAction, setPendingAction] = useState(null);
  const [isBusy, setIsBusy] = useState(false);

  const timer = useLiveEventTimer(eventState);

  async function loadEvent() {
    setIsLoading(true);
    try {
      const res = await fetchAdminEventState();
      setEventState(res.eventState);
      setAuditLogs(res.auditLogs || []);
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err.message || 'Unable to load event state.',
      });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadEvent();
    const interval = setInterval(async () => {
      try {
        const res = await fetchAdminEventState();
        setEventState(res.eventState);
      } catch {}
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  async function executeConfirmedAction() {
    if (!pendingAction) return;
    setIsBusy(true);
    setBanner(null);
    try {
      if (pendingAction.type === 'status') {
        const res = await setAdminEventStatus(pendingAction.status, {
          resetTimer: Boolean(pendingAction.resetTimer),
        });
        setEventState(res.eventState);
        setAuditLogs(res.auditLogs || []);
        setBanner({ tone: 'success', message: res.message });
      } else if (pendingAction.type === 'resetTimer') {
        const res = await resetAdminEventTimer();
        setEventState(res.eventState);
        setAuditLogs(res.auditLogs || []);
        setBanner({ tone: 'success', message: res.message });
      } else if (pendingAction.type === 'unlockAll') {
        const res = await unlockAllAdminChallenges();
        setBanner({ tone: 'success', message: res.message });
        await loadEvent();
      } else if (pendingAction.type === 'lockAll') {
        const res = await lockAllAdminChallenges();
        setBanner({ tone: 'success', message: res.message });
        await loadEvent();
      }
      setPendingAction(null);
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err.message || 'Action failed.',
      });
    } finally {
      setIsBusy(false);
    }
  }

  const currentStatus = eventState?.status || 'LIVE';

  return (
    <section className="admin-section" aria-label="Event Controls">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">EVENT CONTROLS &amp; TIMING</h1>
          <p className="section-header__subtitle">
            Manage live competition state, timing lifecycle, and challenge access. Timings synchronize live to player screens.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
          <span
            className={`status-pill ${
              currentStatus === 'LIVE'
                ? 'status-pill--success'
                : currentStatus === 'PAUSED'
                ? 'status-pill--warning'
                : currentStatus === 'COMPLETED'
                ? 'status-pill--danger'
                : 'status-pill--neutral'
            }`}
          >
            STATUS: {currentStatus}
          </span>
        </div>
      </div>

      {banner ? <AlertBanner tone={banner.tone} message={banner.message} /> : null}

      {/* Prominent Synchronized Event Timing Card */}
      <article className="profile-card admin-timer-card">
        <div className="admin-timer-card__body">
          <div className="admin-timer-display-group">
            <div className="admin-timer-label-row">
              <span className="mono-detail admin-timer-title">LIVE COMPETITION TIMER</span>
              <span
                className={`timer-state-tag timer-state-tag--${
                  timer.status === 'LIVE'
                    ? 'live'
                    : timer.status === 'PAUSED'
                    ? 'paused'
                    : 'stopped'
                }`}
              >
                {timer.status === 'LIVE'
                  ? '● TIMING RUNNING'
                  : timer.status === 'PAUSED'
                  ? '❚❚ TIMER FROZEN'
                  : '■ REFRESHED TO 00:00'}
              </span>
            </div>

            <div className="admin-timer-readout mono-detail">
              <Clock size={32} className="admin-timer-icon" aria-hidden="true" />
              <span className="admin-timer-digits">{timer.formatted}</span>
            </div>
            <p className="admin-timer-note">
              {timer.status === 'LIVE'
                ? 'Timing is active and advancing across all player dashboards.'
                : timer.status === 'PAUSED'
                ? 'Competition paused: timing is frozen at this exact timestamp.'
                : 'Event stopped: timing is refreshed to 00:00.'}
            </p>
          </div>

          <div className="admin-timer-quick-actions">
            <button
              type="button"
              className="copy-code-btn copy-code-btn--accent"
              onClick={() =>
                setPendingAction({
                  type: 'resetTimer',
                  title: 'Refresh Timer to 00:00?',
                  message:
                    'This will reset the competition elapsed clock back to 00:00 immediately for all participants.',
                  confirmLabel: 'Refresh to 00:00',
                  tone: 'danger',
                })
              }
              title="Reset clock to 00:00"
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span>REFRESH TO 00:00</span>
            </button>
          </div>
        </div>
      </article>

      <div className="controls-grid">
        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Competition Lifecycle Controls</h2>
          </div>

          <div className="control-buttons-grid">
            <button
              type="button"
              className="btn-primary control-btn"
              disabled={isLoading || currentStatus === 'LIVE'}
              onClick={() =>
                setPendingAction({
                  type: 'status',
                  status: 'LIVE',
                  title: 'Start Event (Go LIVE)?',
                  message:
                    'Competition status will switch to LIVE and the event timer will start running immediately.',
                  confirmLabel: 'Start Event',
                  tone: 'warning',
                })
              }
            >
              <PlayCircle size={16} aria-hidden="true" />
              <span>START EVENT</span>
            </button>

            <button
              type="button"
              className="btn-secondary control-btn"
              disabled={isLoading || currentStatus !== 'LIVE'}
              onClick={() =>
                setPendingAction({
                  type: 'status',
                  status: 'PAUSED',
                  title: 'Pause Competition?',
                  message:
                    'The event timer will freeze immediately and answer submissions will be halted until resumed.',
                  confirmLabel: 'Pause Event',
                  tone: 'warning',
                })
              }
            >
              <PauseCircle size={16} aria-hidden="true" />
              <span>PAUSE EVENT</span>
            </button>

            <button
              type="button"
              className="btn-secondary control-btn"
              disabled={isLoading || currentStatus !== 'PAUSED'}
              onClick={() =>
                setPendingAction({
                  type: 'status',
                  status: 'LIVE',
                  title: 'Resume Competition?',
                  message:
                    'Restores LIVE status and unfreezes the event timer from its current position.',
                  confirmLabel: 'Resume Event',
                  tone: 'warning',
                })
              }
            >
              <PlayCircle size={16} aria-hidden="true" />
              <span>RESUME EVENT</span>
            </button>

            <button
              type="button"
              className="btn-danger control-btn"
              disabled={isLoading || (currentStatus === 'STOPPED' && timer.seconds === 0)}
              onClick={() =>
                setPendingAction({
                  type: 'status',
                  status: 'STOPPED',
                  resetTimer: true,
                  title: 'Stop Event & Refresh Timer to 00:00?',
                  message:
                    'This will stop the competition and refresh the elapsed timer back to 00:00 for all players and admins.',
                  confirmLabel: 'Stop Event (Reset 00:00)',
                  tone: 'danger',
                })
              }
            >
              <Square size={15} aria-hidden="true" />
              <span>STOP EVENT (00:00)</span>
            </button>
          </div>
        </article>

        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Global Challenge Override</h2>
          </div>

          <div className="control-buttons-stack">
            <button
              type="button"
              className="btn-primary control-btn"
              disabled={isLoading}
              onClick={() =>
                setPendingAction({
                  type: 'unlockAll',
                  title: 'Unlock All 10 Challenges?',
                  message:
                    'Makes all 10 challenges available simultaneously on every player dashboard.',
                  confirmLabel: 'Unlock All Challenges',
                  tone: 'warning',
                })
              }
            >
              <Unlock size={16} aria-hidden="true" />
              <span>UNLOCK ALL CHALLENGES</span>
            </button>

            <button
              type="button"
              className="btn-danger control-btn"
              disabled={isLoading}
              onClick={() =>
                setPendingAction({
                  type: 'lockAll',
                  title: 'Lock All 10 Challenges?',
                  message:
                    'Immediately locks all 10 challenges across all player dashboards.',
                  confirmLabel: 'Lock All Challenges',
                  tone: 'danger',
                })
              }
            >
              <Lock size={16} aria-hidden="true" />
              <span>LOCK ALL CHALLENGES</span>
            </button>
          </div>
        </article>
      </div>

      <div className="audit-section">
        <div className="section-header">
          <div>
            <h2 className="section-header__title">ADMIN AUDIT LOG</h2>
            <p className="section-header__subtitle">
              Immutable log of recent administrative operations.
            </p>
          </div>
        </div>

        <div className="table-card">
          <div className="table-scroll">
            <table className="leaderboard-table">
              <thead>
                <tr>
                  <th>Admin</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Details</th>
                  <th>Timestamp</th>
                </tr>
              </thead>
              <tbody>
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="table-empty">
                      No administrative actions recorded yet.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="mono-detail">{log.adminUsername}</td>
                      <td className="mono-detail">{log.action}</td>
                      <td>{log.target}</td>
                      <td>{log.details}</td>
                      <td className="mono-detail">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={Boolean(pendingAction)}
        title={pendingAction?.title || 'Confirm Action'}
        message={pendingAction?.message || ''}
        confirmLabel={pendingAction?.confirmLabel || 'Confirm'}
        tone={pendingAction?.tone || 'warning'}
        isBusy={isBusy}
        onConfirm={executeConfirmedAction}
        onCancel={() => setPendingAction(null)}
      />
    </section>
  );
}
