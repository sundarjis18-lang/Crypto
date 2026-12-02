import React from 'react';
import { Award, Clock, Menu, UserCircle2 } from 'lucide-react';
import { useLiveEventTimer } from '../../utils/useEventTimer';

export function TopNav({
  agent,
  totalPoints = 0,
  eventState,
  missionStatus = 'LIVE',
  onOpenSidebar,
  onOpenProfile,
}) {
  const timer = useLiveEventTimer(eventState);

  const statusTone =
    missionStatus === 'LIVE'
      ? 'competition-status--live'
      : missionStatus === 'PAUSED'
      ? 'competition-status--paused'
      : missionStatus === 'COMPLETED'
      ? 'competition-status--ended'
      : 'competition-status--upcoming';

  return (
    <header className="dash-topbar">
      <div className="dash-topbar__left">
        <button
          type="button"
          className="dash-topbar__menu-btn"
          onClick={onOpenSidebar}
          aria-label="Open navigation menu"
        >
          <Menu size={19} />
        </button>

        <div className="dash-topbar__welcome">
          <span className="dash-topbar__greeting">Welcome back, Agent.</span>
          <div className="dash-topbar__identity">
            <span className="dash-topbar__name">
              {agent?.teamName
                ? `${agent.teamName} · ${agent.displayName}`
                : agent?.displayName || 'Operative'}
            </span>
            {agent?.registerNumber ? (
              <span className="dash-topbar__reg mono-detail">
                {agent.registerNumber}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      <div className="dash-topbar__right">
        {/* Live Synchronized Competition Event Timer */}
        <div
          className={`dash-topbar__timer-pill ${
            timer.status === 'LIVE'
              ? 'dash-topbar__timer-pill--live'
              : timer.status === 'PAUSED'
              ? 'dash-topbar__timer-pill--paused'
              : 'dash-topbar__timer-pill--stopped'
          }`}
          title={
            timer.status === 'LIVE'
              ? 'Competition Event Timer (Live Running)'
              : timer.status === 'PAUSED'
              ? 'Competition Event Timer (Frozen on Pause)'
              : 'Competition Event Timer (00:00)'
          }
        >
          <Clock size={14} className="dash-topbar__timer-icon" aria-hidden="true" />
          <span className="dash-topbar__timer-label mono-detail">
            {timer.status === 'PAUSED' ? 'FROZEN:' : 'TIME:'}
          </span>
          <span className="dash-topbar__timer-val mono-detail">{timer.formatted}</span>
        </div>

        {/* Player Total Score */}
        <div className="dash-topbar__score-pill" title="Player Total Score">
          <Award size={15} className="dash-topbar__score-icon" aria-hidden="true" />
          <span className="dash-topbar__score-label mono-detail">SCORE:</span>
          <span className="dash-topbar__score-val mono-detail">{totalPoints} PTS</span>
        </div>

        <div
          className={`competition-status ${statusTone}`}
          title={`Competition status: ${missionStatus}`}
        >
          <span className="competition-status__dot" aria-hidden="true" />
          <span className="mono-detail">COMPETITION: {missionStatus}</span>
        </div>

        <button
          type="button"
          className="dash-topbar__profile-btn"
          onClick={onOpenProfile}
          aria-label="Open My Profile"
          title="My Profile"
        >
          <UserCircle2 size={20} />
        </button>
      </div>
    </header>
  );
}
