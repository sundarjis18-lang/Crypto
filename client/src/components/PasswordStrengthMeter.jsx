import React from 'react';
import { Check } from 'lucide-react';
import { evaluatePasswordStrength } from '../utils/validation';

const CRITERIA = [
  { key: 'length', label: '8+ chars' },
  { key: 'mixedCase', label: 'Upper & lower' },
  { key: 'number', label: 'Number' },
  { key: 'symbol', label: 'Symbol' },
];

export function PasswordStrengthMeter({ password }) {
  const { score, label, tone, checks } = evaluatePasswordStrength(password);

  return (
    <div className="strength-meter" aria-live="polite">
      <div className="strength-meter__header">
        <span className="strength-meter__title">Password strength</span>
        <span className={`strength-meter__badge strength-meter__badge--${tone}`}>
          {label}
        </span>
      </div>

      <div className="strength-meter__bars" role="presentation">
        {[1, 2, 3, 4].map((segment) => (
          <span
            key={segment}
            className={[
              'strength-meter__bar',
              score >= segment ? `strength-meter__bar--${tone}` : '',
            ]
              .filter(Boolean)
              .join(' ')}
          />
        ))}
      </div>

      <ul className="strength-meter__criteria">
        {CRITERIA.map((item) => {
          const met = checks[item.key];
          return (
            <li
              key={item.key}
              className={`strength-meter__criterion ${
                met ? 'strength-meter__criterion--met' : ''
              }`}
            >
              <Check size={12} aria-hidden="true" />
              <span>{item.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
