import React from 'react';
import { Lock, ShieldCheck } from 'lucide-react';

export function ProfileView({ overview }) {
  const isTeam = overview?.kind === 'team' && overview?.team;
  const team = overview?.team;
  const player = overview?.player;
  const stats = overview?.stats || {};

  return (
    <section className="profile-section" aria-label="My Profile">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">AGENT DOSSIER</h1>
          <p className="section-header__subtitle">
            Verified registration credentials and competition standing.
          </p>
        </div>

        <span className="readonly-badge">
          <Lock size={13} aria-hidden="true" />
          <span>VERIFIED RECORD</span>
        </span>
      </div>

      <div className="profile-grid">
        <article className="profile-card">
          <div className="profile-card__header">
            <ShieldCheck size={18} className="profile-card__icon" aria-hidden="true" />
            <h2 className="profile-card__title">
              {isTeam ? 'Team & Roster Information' : 'Registration Information'}
            </h2>
          </div>

          {isTeam ? (
            <div className="profile-details">
              <div className="profile-kv">
                <span className="profile-kv__label">Team Name</span>
                <span className="profile-kv__value">{team.teamName}</span>
              </div>

              <div className="profile-divider" />

              <div className="profile-kv">
                <span className="profile-kv__label">Leader Full Name</span>
                <span className="profile-kv__value">{team.leader.fullName}</span>
              </div>
              <div className="profile-kv">
                <span className="profile-kv__label">Leader Register Number</span>
                <span className="profile-kv__value mono-detail">
                  {team.leader.registerNumber}
                </span>
              </div>
              <div className="profile-kv">
                <span className="profile-kv__label">Leader Email Address</span>
                <span className="profile-kv__value">{team.leader.email}</span>
              </div>

              <div className="profile-divider" />

              <div className="profile-kv">
                <span className="profile-kv__label">Participant Full Name</span>
                <span className="profile-kv__value">{team.participant.fullName}</span>
              </div>
              <div className="profile-kv">
                <span className="profile-kv__label">Participant Register Number</span>
                <span className="profile-kv__value mono-detail">
                  {team.participant.registerNumber}
                </span>
              </div>
              <div className="profile-kv">
                <span className="profile-kv__label">Participant Email Address</span>
                <span className="profile-kv__value">{team.participant.email}</span>
              </div>
            </div>
          ) : (
            <div className="profile-details">
              <div className="profile-kv">
                <span className="profile-kv__label">Full Name</span>
                <span className="profile-kv__value">{player?.fullName || '—'}</span>
              </div>
              <div className="profile-kv">
                <span className="profile-kv__label">Register Number</span>
                <span className="profile-kv__value mono-detail">
                  {player?.registerNumber || '—'}
                </span>
              </div>
              <div className="profile-kv">
                <span className="profile-kv__label">Email Address</span>
                <span className="profile-kv__value">{player?.email || '—'}</span>
              </div>
            </div>
          )}

          <p className="profile-lock-note">
            Registration credentials cannot be modified without SRCAS Cyber Security Club administrator authorization.
          </p>
        </article>

        <article className="profile-card">
          <div className="profile-card__header">
            <h2 className="profile-card__title">Mission Performance</h2>
          </div>

          <div className="profile-metrics">
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">TOTAL SCORE</span>
              <span className="profile-metric__val">{stats.totalPoints ?? 0}</span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">COMPLETED CHALLENGES</span>
              <span className="profile-metric__val">
                {stats.completedCount ?? 0} / {stats.totalChallenges ?? 10}
              </span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">CURRENT RANK</span>
              <span className="profile-metric__val">
                {stats.currentRank ? `#${stats.currentRank}` : '—'}
              </span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">ACCURACY</span>
              <span className="profile-metric__val">{stats.accuracy ?? 0}%</span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">HINTS DECRYPTED</span>
              <span className="profile-metric__val">{stats.totalHintsUsed ?? 0}</span>
            </div>
            <div className="profile-metric">
              <span className="profile-metric__label mono-detail">HINT PENALTIES</span>
              <span className="profile-metric__val text-danger">
                -{stats.totalHintPenalties ?? 0} PTS
              </span>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
