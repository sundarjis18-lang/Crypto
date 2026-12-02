import React from 'react';
import { PlayerRegisterForm } from './PlayerRegisterForm';

export function AuthCard({ isCheckingSession, onAuthenticated, onOpenAdmin }) {
  return (
    <section className="auth-panel" aria-label="Player Registration">
      <div className="auth-card">
        <div className="auth-card__body">
          {isCheckingSession ? (
            <div className="session-skeleton" aria-label="Checking session">
              <div className="skeleton-line skeleton-line--title" />
              <div className="skeleton-line skeleton-line--sub" />
              <div className="skeleton-line skeleton-line--field" />
              <div className="skeleton-line skeleton-line--field" />
            </div>
          ) : (
            <PlayerRegisterForm onAuthenticated={onAuthenticated} />
          )}
        </div>
      </div>

      <p className="auth-panel__legal">
        Authorized competition portal · SRCAS Cyber Security Club ·{' '}
        <button type="button" className="link-button link-button--muted" onClick={onOpenAdmin}>
          Admin Control Center
        </button>
      </p>
    </section>
  );
}
