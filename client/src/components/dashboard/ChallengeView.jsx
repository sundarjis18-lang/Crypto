import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  HelpCircle,
  Loader2,
  Lock,
  Send,
  ShieldAlert,
  Terminal,
  Unlock,
  X,
} from 'lucide-react';
import {
  fetchChallengeDetail,
  revealChallengeHint,
  submitChallengeAnswer,
} from '../../utils/api';
import { AlertBanner } from '../AlertBanner';

export function ChallengeView({
  challengeId,
  onBack,
  onOpenNext,
  onProgressUpdated,
}) {
  const [challenge, setChallenge] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [answer, setAnswer] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [copiedCipher, setCopiedCipher] = useState(false);
  const [unlockedNextId, setUnlockedNextId] = useState(null);

  // Progressive Hint States
  const [showHintConfirm, setShowHintConfirm] = useState(false);
  const [isRevealingHint, setIsRevealingHint] = useState(false);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError('');
    setFeedback(null);
    setAnswer('');
    setUnlockedNextId(null);
    setShowHintConfirm(false);

    fetchChallengeDetail(challengeId)
      .then((res) => {
        if (active) {
          setChallenge(res.challenge);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err.message || 'Unable to load this challenge.');
        }
      })
      .finally(() => {
        if (active) {
          setIsLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [challengeId]);

  async function handleConfirmRevealHint() {
    setIsRevealingHint(true);
    setFeedback(null);
    try {
      const res = await revealChallengeHint(challengeId);
      if (res.challenge) {
        setChallenge(res.challenge);
      } else if (res.hintTelemetry) {
        setChallenge((prev) => ({
          ...prev,
          unlockedHints: res.hintTelemetry.unlockedHints,
          unlockedHintsCount: res.hintTelemetry.unlockedCount,
          currentPossibleReward: res.hintTelemetry.currentPossibleReward,
          nextHintIndex: res.hintTelemetry.nextHintIndex,
          nextHintPenalty: res.hintTelemetry.nextHintPenalty,
          remainingRewardAfterNext: res.hintTelemetry.remainingRewardAfterNext,
          allHintsUnlocked: res.hintTelemetry.allHintsUnlocked,
        }));
      }
      setShowHintConfirm(false);
      setFeedback({
        tone: 'success',
        message: res.message || 'Hint intelligence decrypted and point penalty applied.',
      });
      if (res.stats && onProgressUpdated) {
        onProgressUpdated(res.stats);
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err.message || 'Unable to decrypt hint.',
      });
      setShowHintConfirm(false);
    } finally {
      setIsRevealingHint(false);
    }
  }

  async function handleCopyCipher() {
    if (!challenge?.ciphertext) return;
    try {
      await navigator.clipboard.writeText(challenge.ciphertext);
      setCopiedCipher(true);
      setTimeout(() => setCopiedCipher(false), 1600);
    } catch {
      setCopiedCipher(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFeedback(null);

    if (!answer.trim()) {
      setFeedback({
        tone: 'error',
        message: 'Enter your decrypted plaintext before submitting.',
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const result = await submitChallengeAnswer(challengeId, answer);
      setFeedback({
        tone: result.correct ? 'success' : 'error',
        message: result.message,
      });

      if (result.correct) {
        setChallenge((prev) =>
          prev
            ? {
                ...prev,
                status: 'completed',
                pointsAwarded: result.pointsAwarded,
              }
            : prev
        );
        if (result.unlockedNextId) {
          setUnlockedNextId(result.unlockedNextId);
        }
      }

      if (result.stats && onProgressUpdated) {
        onProgressUpdated(result.stats, result.challenges);
      }
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err.message || 'Failed to validate answer.',
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isLoading) {
    return (
      <div className="challenge-detail">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Challenges</span>
        </button>
        <div className="detail-card">
          <div className="session-skeleton">
            <div className="skeleton-line skeleton-line--title" />
            <div className="skeleton-line skeleton-line--sub" />
            <div className="skeleton-line skeleton-line--field" />
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !challenge) {
    return (
      <div className="challenge-detail">
        <button type="button" className="back-link" onClick={onBack}>
          <ArrowLeft size={15} aria-hidden="true" />
          <span>Back to Challenges</span>
        </button>
        <AlertBanner
          tone="error"
          message={loadError || 'Challenge not accessible.'}
        />
      </div>
    );
  }

  const maxHints = Number(challenge.maxHints ?? 3);
  const penaltyPerHint = Number(challenge.penaltyPerHint ?? 10);
  const unlockedHintsCount = Number(challenge.unlockedHintsCount ?? 0);
  const currentPossibleReward = Number(challenge.currentPossibleReward ?? challenge.points);
  const nextHintPenalty = Number(challenge.nextHintPenalty ?? penaltyPerHint);
  const remainingRewardAfterNext = Number(
    challenge.remainingRewardAfterNext ?? Math.max(0, currentPossibleReward - nextHintPenalty)
  );

  return (
    <div className="challenge-detail">
      <button type="button" className="back-link" onClick={onBack}>
        <ArrowLeft size={15} aria-hidden="true" />
        <span>Back to Challenges</span>
      </button>

      <article className="detail-card">
        <div className="detail-card__header">
          <div className="detail-card__badges">
            <span className="challenge-card__code mono-detail">
              {challenge.code}
            </span>
            <span
              className={`difficulty-pill difficulty-pill--${String(
                challenge.difficulty || ''
              )
                .trim()
                .toLowerCase()
                .replace(/\s+/g, '-')}`}
            >
              {challenge.difficulty}
            </span>
            <span
              className="challenge-card__points mono-detail"
              title={
                challenge.status === 'completed'
                  ? `Earned: ${challenge.pointsAwarded ?? challenge.points} PTS`
                  : `Current possible reward: ${currentPossibleReward} PTS (Original: ${challenge.points} PTS)`
              }
            >
              {challenge.status === 'completed'
                ? `${challenge.pointsAwarded ?? challenge.points} PTS EARNED`
                : unlockedHintsCount > 0
                ? `${currentPossibleReward} / ${challenge.points} PTS`
                : `${challenge.points} PTS`}
            </span>
          </div>

          {challenge.status === 'completed' ? (
            <span className="challenge-status challenge-status--completed">
              <CheckCircle2 size={14} aria-hidden="true" />
              <span>Completed</span>
            </span>
          ) : null}
        </div>

        <h1 className="detail-card__title">
          {challenge.code} — {challenge.title}
        </h1>
        <p className="detail-card__description">{challenge.description}</p>

        <div className="cipher-box">
          <div className="cipher-box__header">
            <span className="cipher-box__label mono-detail">
              <Terminal size={13} aria-hidden="true" />
              <span>INTERCEPTED CIPHERTEXT</span>
            </span>

            <button
              type="button"
              className="copy-code-btn"
              onClick={handleCopyCipher}
            >
              {copiedCipher ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedCipher ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          <pre className="cipher-box__code">{challenge.ciphertext}</pre>
        </div>

        <div className="cipher-info-panel">
          <div className="cipher-info-panel__row">
            <span className="cipher-info-panel__key mono-detail">CIPHER METHOD</span>
            <span className="cipher-info-panel__val">{challenge.cipher}</span>
          </div>
          <div className="cipher-info-panel__row">
            <span className="cipher-info-panel__key mono-detail">INTEL BRIEF</span>
            <span className="cipher-info-panel__val">{challenge.cipherInfo}</span>
          </div>
          <div className="cipher-info-panel__row">
            <span className="cipher-info-panel__key mono-detail">POSSIBLE REWARD</span>
            <span className="cipher-info-panel__val text-accent mono-detail">
              {challenge.status === 'completed'
                ? `${challenge.pointsAwarded ?? challenge.points} PTS (Solved)`
                : `${currentPossibleReward} PTS ${
                    unlockedHintsCount > 0
                      ? `(-${challenge.points - currentPossibleReward} PTS hint penalty applied)`
                      : '(Original)'
                  }`}
            </span>
          </div>
        </div>

        {/* Dedicated Progressive Hint Section */}
        <div className="hint-section progressive-hint-section">
          <div className="progressive-hints-header">
            <div className="progressive-hints-title-wrap">
              <HelpCircle size={17} className="text-accent" aria-hidden="true" />
              <h2 className="progressive-hints-title">FIELD HINTS &amp; TACTICAL CLUES</h2>
            </div>
            <span className="mono-detail hints-counter">
              {unlockedHintsCount} / {maxHints} REVEALED
            </span>
          </div>

          {/* Progressive Hint Cards List */}
          <div className="hint-slots-grid">
            {Array.from({ length: maxHints }).map((_, idx) => {
              const hintNumber = idx + 1;
              const isRevealed = hintNumber <= unlockedHintsCount;
              const isAvailable = hintNumber === unlockedHintsCount + 1;
              const isLocked = hintNumber > unlockedHintsCount + 1;
              const unlockedData = (challenge.unlockedHints || []).find(
                (h) => h.index === hintNumber
              );

              return (
                <div
                  key={hintNumber}
                  className={`hint-slot-card ${
                    isRevealed
                      ? 'hint-slot-card--revealed'
                      : isAvailable
                      ? 'hint-slot-card--available'
                      : 'hint-slot-card--locked'
                  }`}
                >
                  <div className="hint-slot-card__header">
                    <div className="hint-slot-card__tag-wrap">
                      <span className="hint-slot-number mono-detail">
                        {isRevealed ? (
                          <CheckCircle2 size={13} className="text-success" />
                        ) : isAvailable ? (
                          <Unlock size={13} className="text-accent" />
                        ) : (
                          <Lock size={13} className="text-muted" />
                        )}
                        <span>
                          Hint {hintNumber} –{' '}
                          {isRevealed
                            ? 'Revealed'
                            : isAvailable
                            ? 'Available'
                            : 'Locked'}
                        </span>
                      </span>
                    </div>

                    <div className="hint-slot-penalty mono-detail">
                      {isRevealed ? (
                        <span className="text-danger">
                          -{unlockedData?.penalty ?? penaltyPerHint} PTS
                        </span>
                      ) : (
                        <span>-{penaltyPerHint} PTS PENALTY</span>
                      )}
                    </div>
                  </div>

                  <div className="hint-slot-card__body">
                    {isRevealed ? (
                      <div className="hint-slot-text">
                        <span className="hint-text-label mono-detail">DECRYPTED CLUE:</span>
                        <p className="hint-text-content">
                          {unlockedData?.text || 'Classified hint revealed.'}
                        </p>
                      </div>
                    ) : isAvailable ? (
                      <div className="hint-slot-available-content">
                        <p className="hint-available-desc">
                          Clue ready for decryption. Using this hint will deduct{' '}
                          <strong>{penaltyPerHint} points</strong> from your challenge reward.
                        </p>
                        {challenge.status !== 'completed' ? (
                          <button
                            type="button"
                            className="btn-primary hint-unlock-btn"
                            onClick={() => setShowHintConfirm(true)}
                          >
                            <Unlock size={14} aria-hidden="true" />
                            <span>REVEAL HINT {hintNumber}</span>
                          </button>
                        ) : (
                          <span className="mono-detail text-muted">Challenge completed</span>
                        )}
                      </div>
                    ) : (
                      <div className="hint-slot-locked-content">
                        <span className="text-muted">
                          Classified. Reveal Hint {hintNumber - 1} first to unlock this intelligence.
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {feedback ? (
          <AlertBanner tone={feedback.tone} message={feedback.message} />
        ) : null}

        <form className="answer-form" onSubmit={handleSubmit} noValidate>
          <label className="form-field__label" htmlFor="challenge-answer-input">
            Decrypted Plaintext Answer
          </label>
          <div className="answer-form__row">
            <input
              id="challenge-answer-input"
              type="text"
              className="answer-input"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              placeholder="Enter decrypted plaintext..."
              autoComplete="off"
              spellCheck="false"
              disabled={isSubmitting}
            />

            <button
              type="submit"
              className="btn-primary answer-submit-btn"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 size={16} className="spinner" aria-hidden="true" />
                  <span>Verifying...</span>
                </>
              ) : (
                <>
                  <Send size={15} aria-hidden="true" />
                  <span>Submit Answer</span>
                </>
              )}
            </button>
          </div>
        </form>

        {unlockedNextId ? (
          <div className="unlocked-next-banner">
            <div>
              <strong>Next Transmission Decrypted</strong>
              <p>LEVEL {String(unlockedNextId).padStart(2, '0')} clearance granted.</p>
            </div>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onOpenNext(unlockedNextId)}
            >
              <span>Open Level {String(unlockedNextId).padStart(2, '0')}</span>
              <ArrowRight size={15} />
            </button>
          </div>
        ) : null}
      </article>

      {/* Hint Confirmation Dialog */}
      {showHintConfirm ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="hint-confirm-title"
        >
          <div className="modal-card modal-card--sm hint-confirm-card">
            <div className="modal-card__header">
              <div className="modal-card__title-wrap">
                <ShieldAlert size={18} className="text-accent" aria-hidden="true" />
                <h3 id="hint-confirm-title" className="modal-card__title">
                  CLASSIFIED INTELLIGENCE ACCESS
                </h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => !isRevealingHint && setShowHintConfirm(false)}
                disabled={isRevealingHint}
                aria-label="Close"
              >
                <X size={16} />
              </button>
            </div>

            <div className="hint-confirm-body">
              <p className="hint-confirm-note">
                Revealing this hint will reduce your maximum challenge reward.
              </p>

              <div className="hint-penalty-breakdown">
                <div className="penalty-row">
                  <span className="penalty-label mono-detail">Current Possible Reward:</span>
                  <span className="penalty-value mono-detail">{currentPossibleReward} PTS</span>
                </div>
                <div className="penalty-row penalty-row--deduct">
                  <span className="penalty-label mono-detail">Hint Penalty:</span>
                  <span className="penalty-value mono-detail text-danger">-{nextHintPenalty} PTS</span>
                </div>
                <div className="penalty-divider" />
                <div className="penalty-row penalty-row--total">
                  <span className="penalty-label mono-detail">Remaining Possible Reward:</span>
                  <span className="penalty-value mono-detail text-success">{remainingRewardAfterNext} PTS</span>
                </div>
              </div>
            </div>

            <div className="modal-card__actions">
              <button
                type="button"
                className="btn-secondary modal-btn"
                onClick={() => setShowHintConfirm(false)}
                disabled={isRevealingHint}
              >
                CANCEL
              </button>
              <button
                type="button"
                className="btn-primary modal-btn"
                onClick={handleConfirmRevealHint}
                disabled={isRevealingHint}
              >
                {isRevealingHint ? (
                  <>
                    <Loader2 size={15} className="spinner" aria-hidden="true" />
                    <span>DECRYPTING HINT...</span>
                  </>
                ) : (
                  <span>CONFIRM &amp; REVEAL</span>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
