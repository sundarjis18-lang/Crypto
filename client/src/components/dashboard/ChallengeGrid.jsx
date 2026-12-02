import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Lock, Unlock } from 'lucide-react';

const STATUS_LABELS = {
  locked: 'Locked',
  available: 'Available',
  completed: 'Completed',
};

function difficultySlug(difficulty) {
  return String(difficulty || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-');
}

export function ChallengeGrid({
  challenges = [],
  onOpenChallenge,
  showFilters = false,
}) {
  const [filter, setFilter] = useState('all');

  const filtered =
    filter === 'all'
      ? challenges
      : challenges.filter((item) => item.status === filter);

  return (
    <section className="challenges-section" aria-label="Encrypted Transmissions">
      <div className="section-header">
        <div>
          <h2 className="section-header__title">ENCRYPTED TRANSMISSIONS</h2>
          <p className="section-header__subtitle">
            Intercepted messages are waiting to be decoded.
          </p>
        </div>

        {showFilters ? (
          <div className="filter-pills" role="group" aria-label="Filter challenges">
            {[
              { id: 'all', label: `All (${challenges.length})` },
              { id: 'available', label: 'Available' },
              { id: 'completed', label: 'Completed' },
              { id: 'locked', label: 'Locked' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`filter-pill ${filter === tab.id ? 'is-active' : ''}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="challenge-grid">
        {filtered.map((challenge) => {
          const isLocked = challenge.status === 'locked';
          const isCompleted = challenge.status === 'completed';

          return (
            <article
              key={challenge.id}
              className={`challenge-card challenge-card--${challenge.status}`}
            >
              <div className="challenge-card__top">
                <span className="challenge-card__code mono-detail">
                  {challenge.code}
                </span>
                <span
                  className={`challenge-status challenge-status--${challenge.status}`}
                >
                  {isCompleted ? (
                    <CheckCircle2 size={13} aria-hidden="true" />
                  ) : isLocked ? (
                    <Lock size={13} aria-hidden="true" />
                  ) : (
                    <Unlock size={13} aria-hidden="true" />
                  )}
                  <span>{STATUS_LABELS[challenge.status]}</span>
                </span>
              </div>

              <div className="challenge-card__body">
                <h3 className="challenge-card__title">{challenge.title}</h3>
                <p className="challenge-card__cipher">{challenge.cipher}</p>
              </div>

              <div className="challenge-card__meta">
                <span
                  className={`difficulty-pill difficulty-pill--${difficultySlug(challenge.difficulty)}`}
                >
                  {challenge.difficulty}
                </span>
                <span className="challenge-card__points mono-detail">
                  {challenge.points} PTS
                </span>
              </div>

              <button
                type="button"
                className={`challenge-card__btn ${
                  isLocked
                    ? 'challenge-card__btn--locked'
                    : isCompleted
                    ? 'challenge-card__btn--completed'
                    : 'challenge-card__btn--available'
                }`}
                disabled={isLocked}
                onClick={() => onOpenChallenge(challenge.id)}
              >
                {isLocked ? (
                  <>
                    <Lock size={14} aria-hidden="true" />
                    <span>Locked</span>
                  </>
                ) : isCompleted ? (
                  <>
                    <span>Review Transmission</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </>
                ) : (
                  <>
                    <span>Open Challenge</span>
                    <ArrowRight size={14} aria-hidden="true" />
                  </>
                )}
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
