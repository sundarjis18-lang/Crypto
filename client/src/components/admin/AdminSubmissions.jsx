import React, { useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { fetchAdminSubmissions } from '../../utils/adminApi';
import { AlertBanner } from '../AlertBanner';

export function AdminSubmissions() {
  const [submissions, setSubmissions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [challengeFilter, setChallengeFilter] = useState('all');
  const [playerFilter, setPlayerFilter] = useState('all');
  const [resultFilter, setResultFilter] = useState('all');

  async function loadSubmissions() {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetchAdminSubmissions(300);
      setSubmissions(res.submissions || []);
    } catch (err) {
      setError(err.message || 'Unable to load submission logs.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadSubmissions();
  }, []);

  const uniquePlayers = useMemo(() => {
    const map = new Map();
    for (const s of submissions) {
      if (!map.has(s.subjectKey)) {
        map.set(s.subjectKey, s.playerName);
      }
    }
    return Array.from(map.entries());
  }, [submissions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return submissions.filter((s) => {
      if (challengeFilter !== 'all' && String(s.challengeId) !== challengeFilter) {
        return false;
      }
      if (playerFilter !== 'all' && s.subjectKey !== playerFilter) {
        return false;
      }
      if (resultFilter === 'correct' && !s.isCorrect) return false;
      if (resultFilter === 'incorrect' && s.isCorrect) return false;
      if (!q) return true;
      return (
        s.playerName.toLowerCase().includes(q) ||
        s.submittedAnswer.toLowerCase().includes(q) ||
        s.challengeCode.toLowerCase().includes(q)
      );
    });
  }, [submissions, search, challengeFilter, playerFilter, resultFilter]);

  return (
    <section className="admin-section" aria-label="Submission Monitoring">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">SUBMISSION MONITORING</h1>
          <p className="section-header__subtitle">
            Inspect incoming decryption attempts, timestamps, and awarded points.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary refresh-btn"
          onClick={loadSubmissions}
          disabled={isLoading}
        >
          <RefreshCw
            size={14}
            className={isLoading ? 'spin' : ''}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {error ? <AlertBanner tone="error" message={error} /> : null}

      <div className="toolbar-row">
        <div className="search-box">
          <Search size={15} className="search-box__icon" aria-hidden="true" />
          <input
            type="search"
            className="search-box__input"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search player, level, or submitted answer..."
          />
        </div>

        <div className="toolbar-controls">
          <select
            className="admin-select"
            value={challengeFilter}
            onChange={(e) => setChallengeFilter(e.target.value)}
            aria-label="Filter by challenge"
          >
            <option value="all">All Challenges</option>
            {Array.from({ length: 10 }, (_, idx) => idx + 1).map((id) => (
              <option key={id} value={String(id)}>
                LEVEL {String(id).padStart(2, '0')}
              </option>
            ))}
          </select>

          <select
            className="admin-select"
            value={playerFilter}
            onChange={(e) => setPlayerFilter(e.target.value)}
            aria-label="Filter by player"
          >
            <option value="all">All Players</option>
            {uniquePlayers.map(([key, name]) => (
              <option key={key} value={key}>
                {name}
              </option>
            ))}
          </select>

          <select
            className="admin-select"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
            aria-label="Filter by result"
          >
            <option value="all">All Results</option>
            <option value="correct">Correct Only</option>
            <option value="incorrect">Incorrect Only</option>
          </select>
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>Player Name</th>
                <th>Challenge</th>
                <th>Submitted Answer</th>
                <th>Submission Time</th>
                <th>Result</th>
                <th className="num-col">Points Awarded</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && submissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    Loading submissions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No matching submissions found.
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => (
                  <tr key={sub.id}>
                    <td>
                      <div className="leader-name-cell">
                        <span className="leader-name-cell__primary">
                          {sub.playerName}
                        </span>
                        <span className="leader-name-cell__sub mono-detail">
                          {sub.registerNumber}
                        </span>
                      </div>
                    </td>
                    <td className="mono-detail">{sub.challengeCode}</td>
                    <td className="mono-detail">{sub.submittedAnswer}</td>
                    <td className="mono-detail">
                      {new Date(sub.attemptedAt).toLocaleString()}
                    </td>
                    <td>
                      <span
                        className={`status-pill ${
                          sub.isCorrect
                            ? 'status-pill--success'
                            : 'status-pill--danger'
                        }`}
                      >
                        {sub.isCorrect ? 'Correct' : 'Incorrect'}
                      </span>
                    </td>
                    <td className="num-col mono-detail">{sub.pointsAwarded}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
