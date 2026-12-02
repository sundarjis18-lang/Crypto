import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  Download,
  Eye,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  deleteAdminParticipant,
  fetchAdminParticipantDetail,
  fetchAdminParticipants,
} from '../../utils/adminApi';
import { AlertBanner } from '../AlertBanner';
import { ConfirmModal } from './ConfirmModal';

function escapeCsvCell(value) {
  let str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export function AdminParticipants() {
  const [participants, setParticipants] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortDesc, setSortDesc] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [participantToRemove, setParticipantToRemove] = useState(null);
  const [isRemoving, setIsRemoving] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  async function loadParticipants() {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetchAdminParticipants();
      setParticipants(res.participants || []);
    } catch (err) {
      setError(err.message || 'Failed to load participants.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadParticipants();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return participants
      .filter((p) => {
        if (statusFilter === 'active' && p.status !== 'Active') return false;
        if (statusFilter === 'solved' && p.completedCount === 0) return false;
        if (statusFilter === 'none' && p.completedCount > 0) return false;
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          (p.leaderName && p.leaderName.toLowerCase().includes(q)) ||
          p.registerNumber.toLowerCase().includes(q) ||
          (p.participantRegisterNumber &&
            p.participantRegisterNumber.toLowerCase().includes(q)) ||
          p.email.toLowerCase().includes(q)
        );
      })
      .sort((a, b) =>
        sortDesc ? b.totalPoints - a.totalPoints : a.totalPoints - b.totalPoints
      );
  }, [participants, search, statusFilter, sortDesc]);

  async function handleOpenDetail(subjectKey) {
    setDetailLoading(true);
    setSelectedDetail(null);
    try {
      const detail = await fetchAdminParticipantDetail(subjectKey);
      setSelectedDetail(detail);
    } catch (err) {
      setError(err.message || 'Unable to load participant dossier.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleConfirmRemove() {
    if (!participantToRemove) return;
    setIsRemoving(true);
    setActionFeedback(null);
    try {
      const res = await deleteAdminParticipant(participantToRemove.subjectKey);
      if (selectedDetail?.participant?.subjectKey === participantToRemove.subjectKey) {
        setSelectedDetail(null);
      }
      setParticipantToRemove(null);
      setActionFeedback({
        tone: 'success',
        message: res.message || 'Participant removed and active session terminated.',
      });
      await loadParticipants();
    } catch (err) {
      setActionFeedback({
        tone: 'error',
        message: err.message || 'Unable to remove participant.',
      });
      setParticipantToRemove(null);
    } finally {
      setIsRemoving(false);
    }
  }

  function handleExportCsv() {
    const headers = [
      'Serial Number',
      'Player / Team Name',
      'Register Number',
      'Email Address',
      'Participant Name',
      'Participant Register Number',
      'Participant Email',
      'Registration Date',
      'Challenges Completed',
      'Total Points',
      'Current Rank',
      'Status',
    ];
    const rows = filtered.map((p, idx) => [
      idx + 1,
      p.name,
      p.registerNumber,
      p.email,
      p.participantName || '',
      p.participantRegisterNumber || '',
      p.participantEmail || '',
      p.registeredAt,
      p.completedCount,
      p.totalPoints,
      p.rank ?? '',
      p.status,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\n');

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `cold-cipher-participants-${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="admin-section" aria-label="Participant Management">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">PARTICIPANT MANAGEMENT</h1>
          <p className="section-header__subtitle">
            Inspect registered squads, completion histories, and export verified records.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary refresh-btn"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
        >
          <Download size={15} aria-hidden="true" />
          <span>Export CSV</span>
        </button>
      </div>

      {error ? <AlertBanner tone="error" message={error} /> : null}
      {actionFeedback ? (
        <AlertBanner tone={actionFeedback.tone} message={actionFeedback.message} />
      ) : null}

      <div className="toolbar-row">
        <div className="search-box">
          <Search size={15} className="search-box__icon" aria-hidden="true" />
          <input
            type="search"
            className="search-box__input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or register number..."
          />
        </div>

        <div className="toolbar-controls">
          <div className="filter-pills">
            {[
              { id: 'all', label: `All (${participants.length})` },
              { id: 'active', label: 'Active' },
              { id: 'solved', label: 'Has Solves' },
              { id: 'none', label: '0 Solves' },
            ].map((f) => (
              <button
                key={f.id}
                type="button"
                className={`filter-pill ${statusFilter === f.id ? 'is-active' : ''}`}
                onClick={() => setStatusFilter(f.id)}
              >
                {f.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            className="btn-secondary refresh-btn"
            onClick={() => setSortDesc((prev) => !prev)}
          >
            <ArrowDownUp size={14} aria-hidden="true" />
            <span>Points ({sortDesc ? 'High → Low' : 'Low → High'})</span>
          </button>
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>S.No</th>
                <th>Player / Team</th>
                <th>Register No.</th>
                <th>Email Address</th>
                <th>Registered</th>
                <th className="num-col">Completed</th>
                <th className="num-col">Points</th>
                <th className="num-col">Rank</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="table-empty">
                    Loading registered participants...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="table-empty">
                    No matching participants found.
                  </td>
                </tr>
              ) : (
                filtered.map((p, index) => (
                  <tr key={p.subjectKey}>
                    <td className="mono-detail">{index + 1}</td>
                    <td>
                      <div className="leader-name-cell">
                        <span className="leader-name-cell__primary">{p.name}</span>
                        {p.leaderName ? (
                          <span className="leader-name-cell__sub">
                            Leader: {p.leaderName} · Member: {p.participantName}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="mono-detail">{p.registerNumber}</td>
                    <td>{p.email}</td>
                    <td className="mono-detail">
                      {new Date(p.registeredAt).toLocaleDateString()}
                    </td>
                    <td className="num-col mono-detail">{p.completedCount} / 10</td>
                    <td className="num-col mono-detail">{p.totalPoints}</td>
                    <td className="num-col mono-detail">
                      {p.rank ? `#${p.rank}` : '—'}
                    </td>
                    <td>
                      <span
                        className={`status-pill ${p.status === 'Active'
                            ? 'status-pill--success'
                            : 'status-pill--neutral'
                          }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', gap: '0.45rem', alignItems: 'center' }}>
                        <button
                          type="button"
                          className="copy-code-btn"
                          onClick={() => handleOpenDetail(p.subjectKey)}
                          title="View participant dossier"
                        >
                          <Eye size={13} aria-hidden="true" />
                          <span>View</span>
                        </button>
                        <button
                          type="button"
                          className="copy-code-btn copy-code-btn--danger"
                          onClick={() => setParticipantToRemove(p)}
                          title="Remove participant and terminate session"
                        >
                          <Trash2 size={13} aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailLoading || selectedDetail ? (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Participant Details"
        >
          <div className="modal-card modal-card--lg">
            <div className="modal-card__header">
              <h3 className="modal-card__title">
                {selectedDetail
                  ? `${selectedDetail.participant.name} — Dossier`
                  : 'Loading Dossier...'}
              </h3>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close dossier"
              >
                <X size={16} />
              </button>
            </div>

            {detailLoading ? (
              <p className="modal-card__body">Retrieving participant history...</p>
            ) : selectedDetail ? (
              <div className="dossier-stack">
                <div className="dossier-meta">
                  <div>
                    <span className="mono-detail">REGISTER NO.</span>
                    <strong>{selectedDetail.participant.registerNumber}</strong>
                  </div>
                  <div>
                    <span className="mono-detail">EMAIL</span>
                    <strong>{selectedDetail.participant.email}</strong>
                  </div>
                  <div>
                    <span className="mono-detail">SCORE / RANK</span>
                    <strong>
                      {selectedDetail.participant.totalPoints} PTS (#
                      {selectedDetail.participant.rank || '—'})
                    </strong>
                  </div>
                </div>

                {selectedDetail.participant.participantName ? (
                  <div className="dossier-teammate">
                    <span className="mono-detail">TEAMMATE:</span>{' '}
                    <span>
                      {selectedDetail.participant.participantName} (
                      {selectedDetail.participant.participantRegisterNumber} ·{' '}
                      {selectedDetail.participant.participantEmail})
                    </span>
                  </div>
                ) : null}

                <div>
                  <h4 className="dossier-subtitle">Challenge Completion History</h4>
                  {selectedDetail.solves.length === 0 ? (
                    <p className="section-header__subtitle">
                      No challenges completed yet.
                    </p>
                  ) : (
                    <ul className="dossier-list">
                      {selectedDetail.solves.map((s) => (
                        <li key={s.challengeId}>
                          <span className="mono-detail">{s.code}</span>
                          <span>{s.title}</span>
                          <span className="mono-detail text-success">
                            +{s.pointsAwarded} PTS
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div>
                  <h4 className="dossier-subtitle">Submission History</h4>
                  {selectedDetail.submissions.length === 0 ? (
                    <p className="section-header__subtitle">No submissions yet.</p>
                  ) : (
                    <div className="table-scroll">
                      <table className="leaderboard-table">
                        <thead>
                          <tr>
                            <th>Level</th>
                            <th>Submitted Answer</th>
                            <th>Result</th>
                            <th className="num-col">Points</th>
                            <th>Time</th>
                          </tr>
                        </thead>
                        <tbody>
                          {selectedDetail.submissions.map((sub) => (
                            <tr key={sub.id}>
                              <td className="mono-detail">{sub.challengeCode}</td>
                              <td className="mono-detail">{sub.submittedAnswer}</td>
                              <td>
                                <span
                                  className={`status-pill ${sub.isCorrect
                                      ? 'status-pill--success'
                                      : 'status-pill--danger'
                                    }`}
                                >
                                  {sub.isCorrect ? 'Correct' : 'Incorrect'}
                                </span>
                              </td>
                              <td className="num-col mono-detail">
                                {sub.pointsAwarded}
                              </td>
                              <td className="mono-detail">
                                {new Date(sub.attemptedAt).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    marginTop: '1.25rem',
                    paddingTop: '1rem',
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'flex-end',
                  }}
                >
                  <button
                    type="button"
                    className="btn-danger"
                    onClick={() => setParticipantToRemove(selectedDetail.participant)}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                    <span>Remove Participant & Terminate Session</span>
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      <ConfirmModal
        open={Boolean(participantToRemove)}
        title="Remove Participant"
        message={`Are you sure you want to remove "${participantToRemove?.name}" (${participantToRemove?.registerNumber})? This will permanently delete their account and solve history, and immediately terminate their active session.`}
        confirmLabel={isRemoving ? 'Removing...' : 'Remove & Terminate'}
        tone="danger"
        isBusy={isRemoving}
        onConfirm={handleConfirmRemove}
        onCancel={() => !isRemoving && setParticipantToRemove(null)}
      />
    </section>
  );
}
