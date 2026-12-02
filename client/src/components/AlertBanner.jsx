import React from 'react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';

export function AlertBanner({ tone = 'error', message }) {
  if (!message) return null;

  const Icon =
    tone === 'success' ? CheckCircle2 : tone === 'info' ? Info : AlertCircle;

  return (
    <div
      className={`alert-banner alert-banner--${tone}`}
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live="polite"
    >
      <Icon className="alert-banner__icon" size={16} aria-hidden="true" />
      <p className="alert-banner__text">{message}</p>
    </div>
  );
}
