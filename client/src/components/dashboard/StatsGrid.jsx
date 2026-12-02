import React from 'react';
import { Award, CheckCircle2, Crosshair, Trophy } from 'lucide-react';

export function StatsGrid({ stats }) {
  const cards = [
    {
      id: 'points',
      label: 'TOTAL POINTS',
      value: String(stats?.totalPoints ?? 0),
      sub: 'Verified mission score',
      icon: Award,
    },
    {
      id: 'completed',
      label: 'CHALLENGES COMPLETED',
      value: `${stats?.completedCount ?? 0} / ${stats?.totalChallenges ?? 10}`,
      sub: 'Encrypted transmissions decoded',
      icon: CheckCircle2,
    },
    {
      id: 'rank',
      label: 'CURRENT RANK',
      value: stats?.currentRank ? `#${stats.currentRank}` : '—',
      sub:
        stats?.totalParticipants > 0
          ? `Of ${stats.totalParticipants} active ${
              stats.totalParticipants === 1 ? 'squad' : 'squads'
            }`
          : 'Live standings',
      icon: Trophy,
    },
    {
      id: 'accuracy',
      label: 'ACCURACY',
      value: `${stats?.accuracy ?? 0}%`,
      sub:
        stats?.totalAttempts > 0
          ? `${stats.correctAttempts} of ${stats.totalAttempts} submissions`
          : 'No submissions yet',
      icon: Crosshair,
    },
  ];

  return (
    <section className="stats-grid" aria-label="Player statistics">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <article key={card.id} className="stat-card">
            <div className="stat-card__top">
              <span className="stat-card__label mono-detail">{card.label}</span>
              <span className="stat-card__icon" aria-hidden="true">
                <Icon size={16} />
              </span>
            </div>
            <div className="stat-card__value">{card.value}</div>
            <div className="stat-card__sub">{card.sub}</div>
          </article>
        );
      })}
    </section>
  );
}
