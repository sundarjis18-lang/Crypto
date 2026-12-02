import React, { useEffect, useState } from 'react';
import { Clock, RefreshCw, Trophy } from 'lucide-react';
import { fetchLeaderboard } from '../../utils/api';
import { AlertBanner } from '../AlertBanner';

export function LeaderboardView() {
  const [entries, setEntries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  async function loadLeaderboard() {
    setIsLoading(true);
    setError('');
    try {
      const res = await fetchLeaderboard();
      setEntries(res.entries || []);
    } catch (err) {
      setError(err.message || 'Unable to load leaderboard.');
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadLeaderboard();
  }, []);

  return (
    <section className="leaderboard-section" aria-label="Competition Leaderboard">
      <div className="section-header">
        <div>
          <h1 className="section-header__title">COMPETITION STANDINGS</h1>
          <p className="section-header__subtitle">
            Live rankings ordered by total points, completed transmissions, and earliest solve time.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary refresh-btn"
          onClick={loadLeaderboard}
          disabled={isLoading}
        >
          <RefreshCw
            size={15}
            className={isLoading ? 'spin' : ''}
            aria-hidden="true"
          />
          <span>Refresh</span>
        </button>
      </div>

      {error ? <AlertBanner tone="error" message={error} /> : null}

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
                    Loading live standings...
                  </td>
                </tr>
              ) : entries.length === 0 ? (
                <tr>
                  <td colSpan={6} className="table-empty">
                    No registered competitors yet.
                  </td>
                </tr>
              ) : (
                entries.map((entry) => (
                  <tr
                    key={entry.subjectKey}
                    className={entry.isCurrentUser ? 'is-current-user' : ''}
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
                        <span className="leader-name-cell__primary">
                          {entry.name}
                          {entry.isCurrentUser ? (
                            <span className="you-pill mono-detail">YOU</span>
                          ) : null}
                        </span>
                        {entry.leaderName ? (
                          <span className="leader-name-cell__sub">
                            Leader: {entry.leaderName}
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="mono-detail">{entry.maskedRegisterNumber}</td>
                    <td className="num-col mono-detail">{entry.totalPoints}</td>
                    <td className="num-col mono-detail">{entry.completedCount} / 10</td>
                    <td className="mono-detail timing-cell">
                      {entry.playerTiming && entry.playerTiming !== '—' ? (
                        <span className="timing-pill mono-detail">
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
