import React from 'react';
import { Shield } from 'lucide-react';
import { CipherIllustration } from './CipherIllustration';

export function BrandPanel() {
  return (
    <section className="brand-panel" aria-label="Cold Cipher Competition Overview">
      <header className="brand-panel__top">
        <div className="wordmark">
          <span className="wordmark__emblem" aria-hidden="true">
            <Shield size={17} strokeWidth={1.9} />
          </span>
          <div className="wordmark__text">
            <span className="wordmark__name">COLD CIPHER</span>
            <span className="wordmark__tagline">BREAK THE CODE. REVEAL THE TRUTH.</span>
          </div>
        </div>
      </header>

      <div className="brand-panel__body">
        <div className="brand-panel__kicker">
          <span className="status-dot" aria-hidden="true" />
          <span className="mono-detail">CRYPTOGRAPHY CHALLENGE · PORTAL</span>
        </div>

        <h1 className="brand-panel__heading">CRACK THE CODE.</h1>

        <p className="brand-panel__description">
          Every encrypted message hides a secret. Your mission is to uncover it.
        </p>

        <CipherIllustration />
      </div>

      <footer className="brand-panel__footer">
        <div className="club-badge">
          <span className="club-badge__rule" aria-hidden="true" />
          <span className="club-badge__text">CYBER SECURITY CLUB | SRCAS</span>
        </div>
      </footer>
    </section>
  );
}
