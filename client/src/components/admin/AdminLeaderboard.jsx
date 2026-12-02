import React, { useEffect, useMemo, useState } from 'react';
import { Clock, RefreshCw, Search, Trophy } from 'lucide-react';
import { fetchAdminLeaderboard } from '../../utils/adminApi';
import { AlertBanner } from '../AlertBanner';

export function AdminLeaderboard() {
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [minScore, setMinScore] = useState('0');

  async function loadLeaderboard() {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetchAdminLeaderboard();
      setEntries(res.entries || []);
    } catch (err) {
      setError(err.message || 'Unable to load live leaderboard.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadLeaderboard();
    const timer = setInterval(loadLeaderboard, 8000);
    return () => clearInterval(timer);
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const threshold = Number(minScore) || 0;
    return entries.filter((entry) => {
      if (entry.totalPoints < threshold) return false;
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        (entry.leaderName && entry.leaderName.toLowerCase().includes(q)) ||
        (entry.registerNumber && entry.registerNumber.toLowerCase().includes(q))
      );
    });
  }, [entries, search, minScore]);

  return (
    <section className="admin-section" aria-label="Live Leaderboard">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">LIVE LEADERBOARD</h1>
          <p className="section-header__subtitle">
            Real-time competition standings (auto-updates every 8 seconds).
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary refresh-btn"
          onClick={loadLeaderboard}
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
            placeholder="Search participant or register number..."
          />
        </div>

        <div className="filter-pills">
          {[
            { value: '0', label: 'All Scores' },
            { value: '1', label: '> 0 PTS' },
            { value: '500', label: '500+ PTS' },
            { value: '1000', label: '1000+ PTS' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              className={`filter-pill ${minScore === opt.value ? 'is-active' : ''}`}
              onClick={() => setMinScore(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <div className="table-card">
        <div className="table-scroll">
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Player / Squad</th>
                <th>Register No.</th>
                <th className="num-col">Total Points</th>
                <th className="num-col">Completed</th>
                <th>Timing</th>
              </tr>
            </thead>
            <tbody>
              {isLoading && entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    Loading live rankings...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No matching leaderboard entries.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr
                    key={entry.subjectKey}
                    className={entry.rank <= 3 ? `top-rank-row top-rank-${entry.rank}` : ''}
                  >
                    <td>
                      <span className="rank-cell mono-detail">
                        {entry.rank <= 3 ? (
                          <Trophy size={13} className="rank-trophy" aria-hidden="true" />
                        ) : null}
                        <span>#{entry.rank}</span>
                      </span>
                    </td>
                    <td>
                      <div className="leader-name-cell">
                        <span className="leader-name-cell__primary">{entry.name}</span>
                        {entry.leaderName ? (
                          <span className="leader-name-cell__sub">
                            Leader: {entry.leaderName}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="mono-detail">{entry.registerNumber}</td>
                    <td className="num-col mono-detail">{entry.totalPoints}</td>
                    <td className="num-col mono-detail">{entry.completedCount} / 10</td>
                    <td className="mono-detail timing-cell">
                      {entry.playerTiming && entry.playerTiming !== '—' ? (
                        <span
                          className="timing-pill mono-detail"
                          title={
                            entry.lastActivity
                              ? `Last solve: ${new Date(entry.lastActivity).toLocaleString()}`
                              : undefined
                          }
                        >
                          <Clock size={12} className="timing-icon text-accent" aria-hidden="true" />
                          <span>{entry.playerTiming}</span>
                        </span>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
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
