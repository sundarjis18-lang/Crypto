import React, { useEffect, useState } from 'react';
import {
  Edit3,
  HelpCircle,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import {
  fetchAdminChallenges,
  fetchAdminHintAnalytics,
  lockAllAdminChallenges,
  setAdminChallengeLock,
  unlockAllAdminChallenges,
  updateAdminChallenge,
} from '../../utils/adminApi';
import { AlertBanner } from '../AlertBanner';
import { ConfirmModal } from './ConfirmModal';

export function AdminChallenges() {
  const [challenges, setChallenges] = useState([]);
  const [hintAnalytics, setHintAnalytics] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [banner, setBanner] = useState(null);
  const [editing, setEditing] = useState(null);
  const [extraBossLayer, setExtraBossLayer] = useState('');
  const [regenerateFromLayers, setRegenerateFromLayers] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);
  const [isBulkBusy, setIsBulkBusy] = useState(false);

  async function loadChallenges() {
    setIsLoading(true);
    try {
      const [resCh, resHints] = await Promise.all([
        fetchAdminChallenges(),
        fetchAdminHintAnalytics().catch(() => ({ analytics: null })),
      ]);
      setChallenges(resCh.challenges || []);
      if (resHints && resHints.analytics) {
        setHintAnalytics(resHints.analytics);
      }
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err.message || 'Unable to load challenges.',
      });
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadChallenges();
  }, []);

  async function handleLockChange(id, lockMode) {
    setBanner(null);
    try {
      const res = await setAdminChallengeLock(id, lockMode);
      setChallenges((prev) =>
        prev.map((c) => (c.id === id ? res.challenge : c))
      );
      setBanner({ tone: 'success', message: res.message });
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err.message || 'Failed to update challenge availability.',
      });
    }
  }

  async function handleBulkConfirm() {
    if (!confirmAction) return;
    setIsBulkBusy(true);
    setBanner(null);
    try {
      const res =
        confirmAction === 'unlockAll'
          ? await unlockAllAdminChallenges()
          : await lockAllAdminChallenges();
      setChallenges(res.challenges || []);
      setBanner({ tone: 'success', message: res.message });
      setConfirmAction(null);
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err.message || 'Bulk action failed.',
      });
    } finally {
      setIsBulkBusy(false);
    }
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!editing) return;
    setIsSavingEdit(true);
    setBanner(null);
    try {
      const baseLayers = Array.isArray(editing.layers) ? [...editing.layers] : [];
      if (extraBossLayer) {
        baseLayers.push({ type: extraBossLayer });
      }
      const baseHints = Array.isArray(editing.hints)
        ? editing.hints.map((h) => String(h || '').trim()).filter(Boolean)
        : [editing.hint];

      const res = await updateAdminChallenge(editing.id, {
        title: editing.title,
        difficulty: editing.difficulty,
        cipher: editing.cipher,
        points: Number(editing.points),
        description: editing.description,
        ciphertext: editing.ciphertext,
        cipherInfo: editing.cipherInfo,
        hint: baseHints[0] || editing.hint,
        hints: baseHints,
        penaltyPerHint: Number(editing.penaltyPerHint ?? 10),
        maxHints: Number(editing.maxHints ?? (baseHints.length || 3)),
        answer: editing.answer,
        layers: baseLayers,
        regenerateFromLayers: Boolean(regenerateFromLayers || extraBossLayer),
      });
      setChallenges((prev) =>
        prev.map((c) => (c.id === editing.id ? res.challenge : c))
      );
      setBanner({ tone: 'success', message: res.message });
      setEditing(null);
      setExtraBossLayer('');
      setRegenerateFromLayers(false);
      // Reload hint analytics in background
      fetchAdminHintAnalytics()
        .then((hRes) => hRes?.analytics && setHintAnalytics(hRes.analytics))
        .catch(() => {});
    } catch (err) {
      setBanner({
        tone: 'error',
        message: err.message || 'Unable to save challenge changes.',
      });
    } finally {
      setIsSavingEdit(false);
    }
  }

  return (
    <section className="admin-section" aria-label="Challenge Management">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">CHALLENGE MANAGEMENT</h1>
          <p className="section-header__subtitle">
            Control individual challenge availability, edit encrypted transmissions, or unlock/lock all levels.
          </p>
        </div>

        <div className="bulk-actions">
          <button
            type="button"
            className="btn-primary bulk-btn"
            onClick={() => setConfirmAction('unlockAll')}
          >
            <Unlock size={15} aria-hidden="true" />
            <span>UNLOCK ALL CHALLENGES</span>
          </button>

          <button
            type="button"
            className="btn-danger bulk-btn"
            onClick={() => setConfirmAction('lockAll')}
          >
            <Lock size={15} aria-hidden="true" />
            <span>LOCK ALL</span>
          </button>
        </div>
      </div>

      {banner ? <AlertBanner tone={banner.tone} message={banner.message} /> : null}

      {isLoading ? (
        <div className="detail-card">
          <p className="section-header__subtitle">Loading 10 cryptographic levels...</p>
        </div>
      ) : (
        <>
          {hintAnalytics ? (
            <div className="admin-hint-analytics-bar">
              <div className="admin-hint-stat">
                <span className="admin-hint-stat__label mono-detail">TOTAL HINTS UNLOCKED</span>
                <span className="admin-hint-stat__val">{hintAnalytics.totalHintsUsed ?? 0}</span>
              </div>
              <div className="admin-hint-stat">
                <span className="admin-hint-stat__label mono-detail">PLAYERS USING HINTS</span>
                <span className="admin-hint-stat__val">{hintAnalytics.playersUsingHints ?? 0}</span>
              </div>
              <div className="admin-hint-stat">
                <span className="admin-hint-stat__label mono-detail">AVG HINTS / PLAYER</span>
                <span className="admin-hint-stat__val">{hintAnalytics.averageHintsPerPlayer ?? 0}</span>
              </div>
              <div className="admin-hint-stat">
                <span className="admin-hint-stat__label mono-detail">TOTAL PENALTIES APPLIED</span>
                <span className="admin-hint-stat__val text-danger">
                  -{hintAnalytics.challenges?.reduce((acc, c) => acc + (c.totalPenalties || 0), 0) ?? 0} PTS
                </span>
              </div>
            </div>
          ) : null}

          <div className="admin-challenge-grid">
            {challenges.map((ch) => (
              <article key={ch.id} className="admin-challenge-card">
                <div className="admin-challenge-card__top">
                  <div className="detail-card__badges">
                    <span className="challenge-card__code mono-detail">{ch.code}</span>
                    <span
                      className={`difficulty-pill difficulty-pill--${String(
                        ch.difficulty || ''
                      )
                        .trim()
                        .toLowerCase()
                        .replace(/\s+/g, '-')}`}
                    >
                      {ch.difficulty}
                    </span>
                    <span className="challenge-card__points mono-detail">
                      {ch.points} PTS
                    </span>
                  </div>

                  <span
                    className={`status-pill ${
                      ch.lockMode === 'unlocked'
                        ? 'status-pill--success'
                        : ch.lockMode === 'locked'
                        ? 'status-pill--danger'
                        : 'status-pill--warning'
                    }`}
                  >
                    {ch.lockMode === 'unlocked'
                      ? 'Unlocked (All)'
                      : ch.lockMode === 'locked'
                      ? 'Locked'
                      : 'Auto Sequence'}
                  </span>
                </div>

                <div>
                  <h2 className="admin-challenge-card__title">{ch.title}</h2>
                  <p className="admin-challenge-card__cipher">{ch.cipher}</p>
                </div>

                <div className="admin-challenge-fields">
                  <div>
                    <span className="mono-detail">ENCRYPTED MESSAGE</span>
                    <code className="admin-code-line">{ch.ciphertext}</code>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="mono-detail">
                        PROGRESSIVE HINTS ({Array.isArray(ch.hints) ? ch.hints.length : (ch.hintsCount || 1)})
                      </span>
                      <span className="admin-hint-tag mono-detail">
                        -{ch.penaltyPerHint ?? 10} PTS EACH (MAX {ch.maxHints ?? 3})
                      </span>
                    </div>
                    <p className="admin-challenge-text">
                      {Array.isArray(ch.hints) && ch.hints.length > 0
                        ? ch.hints.join(' • ')
                        : ch.hint}
                    </p>
                  </div>
                  <div>
                    <span className="mono-detail">CORRECT ANSWER (ADMIN ONLY)</span>
                    <code className="admin-code-line admin-code-line--answer">
                      {ch.answer}
                    </code>
                  </div>
                  <div className="admin-challenge-stats">
                    <span className="mono-detail">
                      SOLVES: {ch.completions ?? 0} ({ch.completionRate ?? 0}%)
                    </span>
                    <span className="mono-detail">
                      HINTS UNLOCKED: {ch.hintsUsedCount ?? 0}
                    </span>
                    <span className="mono-detail">
                      ATTEMPTS: {ch.attempts ?? 0}
                    </span>
                  </div>
                </div>

                <div className="admin-challenge-actions">
                  <button
                    type="button"
                    className="copy-code-btn"
                    onClick={() => handleLockChange(ch.id, 'unlocked')}
                    disabled={ch.lockMode === 'unlocked'}
                  >
                    <Unlock size={13} aria-hidden="true" />
                    <span>Unlock</span>
                  </button>

                  <button
                    type="button"
                    className="copy-code-btn"
                    onClick={() => handleLockChange(ch.id, 'locked')}
                    disabled={ch.lockMode === 'locked'}
                  >
                    <Lock size={13} aria-hidden="true" />
                    <span>Lock</span>
                  </button>

                  <button
                    type="button"
                    className="copy-code-btn"
                    onClick={() => handleLockChange(ch.id, 'auto')}
                    disabled={ch.lockMode === 'auto'}
                    title="Return to sequential unlock progression"
                  >
                    <RotateCcw size={13} aria-hidden="true" />
                    <span>Auto</span>
                  </button>

                  <button
                    type="button"
                    className="copy-code-btn copy-code-btn--accent"
                    onClick={() => {
                      setExtraBossLayer('');
                      setRegenerateFromLayers(false);
                      setEditing({
                        ...ch,
                        hints: Array.isArray(ch.hints) ? [...ch.hints] : (ch.hint ? [ch.hint] : []),
                        penaltyPerHint: ch.penaltyPerHint ?? 10,
                        maxHints: ch.maxHints ?? 3,
                      });
                    }}
                  >
                    <Edit3 size={13} aria-hidden="true" />
                    <span>Edit</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <ConfirmModal
        open={Boolean(confirmAction)}
        title={
          confirmAction === 'unlockAll'
            ? 'Unlock All 10 Challenges?'
            : 'Lock All 10 Challenges?'
        }
        message={
          confirmAction === 'unlockAll'
            ? 'All 10 challenges (LEVEL 01 through LEVEL 10) will become immediately accessible on every player dashboard.'
            : 'All 10 challenges will be locked immediately and players will be blocked from opening or submitting them.'
        }
        confirmLabel={
          confirmAction === 'unlockAll' ? 'Unlock All Challenges' : 'Lock All Challenges'
        }
        tone={confirmAction === 'lockAll' ? 'danger' : 'warning'}
        isBusy={isBulkBusy}
        onConfirm={handleBulkConfirm}
        onCancel={() => setConfirmAction(null)}
      />

      {editing ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Edit Challenge"
        >
          <div className="modal-card modal-card--lg">
            <div className="modal-card__header">
              <h3 className="modal-card__title">
                Edit {editing.code} — {editing.title}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setEditing(null)}
                disabled={isSavingEdit}
                aria-label="Close editor"
              >
                <X size={16} />
              </button>
            </div>

            <form className="edit-challenge-form" onSubmit={handleSaveEdit}>
              <div className="field-row-2">
                <label className="edit-field">
                  <span>Challenge Title</span>
                  <input
                    type="text"
                    value={editing.title}
                    onChange={(e) =>
                      setEditing((p) => ({ ...p, title: e.target.value }))
                    }
                    required
                  />
                </label>

                <label className="edit-field">
                  <span>Cipher Type</span>
                  <input
                    type="text"
                    value={editing.cipher}
                    onChange={(e) =>
                      setEditing((p) => ({ ...p, cipher: e.target.value }))
                    }
                    required
                  />
                </label>
              </div>

              <div className="field-row-2">
                <label className="edit-field">
                  <span>Difficulty</span>
                  <select
                    value={editing.difficulty}
                    onChange={(e) =>
                      setEditing((p) => ({ ...p, difficulty: e.target.value }))
                    }
                  >
                    <option value="EASY">EASY</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HARD">HARD</option>
                    <option value="FINAL BOSS">FINAL BOSS</option>
                  </select>
                </label>

                <label className="edit-field">
                  <span>Points</span>
                  <input
                    type="number"
                    min={10}
                    max={5000}
                    value={editing.points}
                    onChange={(e) =>
                      setEditing((p) => ({ ...p, points: e.target.value }))
                    }
                    required
                  />
                </label>
              </div>

              <label className="edit-field">
                <span>Encrypted Message</span>
                <textarea
                  rows={2}
                  className="mono-textarea"
                  value={editing.ciphertext}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, ciphertext: e.target.value }))
                  }
                  required
                />
              </label>

              <label className="edit-field">
                <span>Description</span>
                <textarea
                  rows={2}
                  value={editing.description}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, description: e.target.value }))
                  }
                  required
                />
              </label>

              <label className="edit-field">
                <span>Cipher Information</span>
                <input
                  type="text"
                  value={editing.cipherInfo}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, cipherInfo: e.target.value }))
                  }
                  required
                />
              </label>

              <div className="field-row-2">
                <label className="edit-field">
                  <span>Penalty Per Hint (Points)</span>
                  <input
                    type="number"
                    min={0}
                    max={editing.points}
                    value={editing.penaltyPerHint ?? 10}
                    onChange={(e) =>
                      setEditing((p) => ({ ...p, penaltyPerHint: e.target.value }))
                    }
                    required
                  />
                </label>

                <label className="edit-field">
                  <span>Max Allowed Hints</span>
                  <input
                    type="number"
                    min={1}
                    max={5}
                    value={editing.maxHints ?? 3}
                    onChange={(e) =>
                      setEditing((p) => ({ ...p, maxHints: e.target.value }))
                    }
                    required
                  />
                </label>
              </div>

              <div className="hint-editor-section">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="mono-detail">PROGRESSIVE HINTS ({editing.hints?.length || 0})</span>
                  {(!editing.hints || editing.hints.length < (Number(editing.maxHints) || 3)) ? (
                    <button
                      type="button"
                      className="btn-secondary"
                      style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem' }}
                      onClick={() => {
                        const cur = editing.hints ? [...editing.hints] : [editing.hint || ''];
                        cur.push('');
                        setEditing((p) => ({ ...p, hints: cur }));
                      }}
                    >
                      <Plus size={12} />
                      <span>Add Hint</span>
                    </button>
                  ) : null}
                </div>

                {(editing.hints && editing.hints.length > 0
                  ? editing.hints
                  : [editing.hint || '']
                ).map((hText, idx) => (
                  <div key={idx} className="hint-editor-item">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label>
                        Hint {idx + 1} (-{editing.penaltyPerHint ?? 10} pts deduction)
                      </label>
                      {editing.hints && editing.hints.length > 1 ? (
                        <button
                          type="button"
                          className="copy-code-btn"
                          style={{ color: 'var(--danger)', padding: '0.2rem 0.45rem' }}
                          onClick={() => {
                            const updated = editing.hints.filter((_, i) => i !== idx);
                            setEditing((p) => ({
                              ...p,
                              hints: updated,
                              hint: updated[0] || '',
                            }));
                          }}
                        >
                          <Trash2 size={12} />
                          <span>Remove</span>
                        </button>
                      ) : null}
                    </div>
                    <textarea
                      rows={2}
                      value={hText}
                      onChange={(e) => {
                        const val = e.target.value;
                        const updated = [
                          ...(editing.hints || [editing.hint || '']),
                        ];
                        updated[idx] = val;
                        setEditing((p) => ({
                          ...p,
                          hints: updated,
                          hint: idx === 0 ? val : p.hint,
                        }));
                      }}
                      placeholder={`Enter hint ${idx + 1} guidance for players...`}
                      required
                    />
                  </div>
                ))}
              </div>

              <label className="edit-field">
                <span>Correct Answer (Plaintext Verification)</span>
                <input
                  type="text"
                  className="mono-textarea"
                  value={editing.answer}
                  onChange={(e) =>
                    setEditing((p) => ({ ...p, answer: e.target.value }))
                  }
                  required
                />
              </label>

              {editing.id === 10 || (editing.layers && editing.layers.length > 0) ? (
                <div className="boss-layer-panel">
                  <div className="field-row-2">
                    <label className="edit-field">
                      <span>Append Multi-Layer Cipher Step (Optional)</span>
                      <select
                        value={extraBossLayer}
                        onChange={(e) => setExtraBossLayer(e.target.value)}
                      >
                        <option value="">Keep current layers ({(editing.layers || []).map((l) => l.type).join(' → ') || 'custom'})</option>
                        <option value="atbash">+ Atbash Substitution</option>
                        <option value="rot13">+ ROT13 Rotation</option>
                        <option value="reverse">+ Reverse String</option>
                        <option value="base64">+ Base64 Encode</option>
                        <option value="hex">+ Hexadecimal ASCII</option>
                      </select>
                    </label>

                    <label className="checkbox-inline">
                      <input
                        type="checkbox"
                        checked={Boolean(regenerateFromLayers || extraBossLayer)}
                        onChange={(e) => setRegenerateFromLayers(e.target.checked)}
                      />
                      <span>Re-encrypt ciphertext using configured layer pipeline</span>
                    </label>
                  </div>
                </div>
              ) : null}

              <div className="modal-card__actions">
                <button
                  type="button"
                  className="btn-secondary modal-btn"
                  onClick={() => setEditing(null)}
                  disabled={isSavingEdit}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-primary modal-btn"
                  disabled={isSavingEdit}
                >
                  {isSavingEdit ? 'Saving...' : 'Save Challenge'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </section>
  );
}
