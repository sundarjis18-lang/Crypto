import React from 'react';

export function CipherIllustration() {
  return (
    <div className="cipher-illustration" aria-hidden="true">
      <div className="cipher-illustration__meta">
        <span className="mono-detail">CIPHER SUITE // 04</span>
        <span className="mono-detail">VERIFY · DECODE · AUTH</span>
      </div>

      <svg
        className="cipher-illustration__svg"
        viewBox="0 0 420 220"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient id="cipherRingGrad" x1="60" y1="20" x2="360" y2="200" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F57C00" stopOpacity="0.65" />
            <stop offset="50%" stopColor="#F6EBD3" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#F6EBD3" stopOpacity="0.16" />
          </linearGradient>
          <linearGradient id="cipherAxisGrad" x1="24" y1="110" x2="396" y2="110" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F6EBD3" stopOpacity="0" />
            <stop offset="30%" stopColor="#F57C00" stopOpacity="0.4" />
            <stop offset="70%" stopColor="#F6EBD3" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#F6EBD3" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Subtle geometric coordinate grid */}
        <line x1="24" y1="110" x2="396" y2="110" stroke="url(#cipherAxisGrad)" strokeWidth="1" />
        <line x1="210" y1="18" x2="210" y2="202" stroke="#F6EBD3" strokeOpacity="0.18" strokeWidth="1" strokeDasharray="3 4" />

        {/* Concentric cipher dial rings */}
        <circle cx="210" cy="110" r="84" stroke="#F6EBD3" strokeOpacity="0.2" strokeWidth="1" />
        <circle cx="210" cy="110" r="66" stroke="url(#cipherRingGrad)" strokeWidth="1.25" strokeDasharray="10 6" />
        <circle cx="210" cy="110" r="46" stroke="#F6EBD3" strokeOpacity="0.28" strokeWidth="1" />
        <circle cx="210" cy="110" r="24" stroke="#F57C00" strokeOpacity="0.65" strokeWidth="1.2" />

        {/* Precision tick marks around outer dial */}
        <line x1="210" y1="22" x2="210" y2="30" stroke="#F6EBD3" strokeOpacity="0.7" strokeWidth="1.2" />
        <line x1="210" y1="190" x2="210" y2="198" stroke="#F6EBD3" strokeOpacity="0.7" strokeWidth="1.2" />
        <line x1="122" y1="110" x2="130" y2="110" stroke="#F57C00" strokeOpacity="0.85" strokeWidth="1.2" />
        <line x1="290" y1="110" x2="298" y2="110" stroke="#F57C00" strokeOpacity="0.85" strokeWidth="1.2" />

        {/* Diagonal vector alignments */}
        <line x1="150" y1="50" x2="177" y2="77" stroke="#F6EBD3" strokeOpacity="0.2" strokeWidth="1" />
        <line x1="243" y1="143" x2="270" y2="170" stroke="#F6EBD3" strokeOpacity="0.2" strokeWidth="1" />
        <line x1="270" y1="50" x2="243" y2="77" stroke="#F57C00" strokeOpacity="0.45" strokeWidth="1" />
        <line x1="177" y1="143" x2="150" y2="170" stroke="#F57C00" strokeOpacity="0.45" strokeWidth="1" />

        {/* Keyhole / geometric core */}
        <polygon
          points="210,96 222,110 210,124 198,110"
          fill="#083B2E"
          stroke="#F6EBD3"
          strokeOpacity="0.88"
          strokeWidth="1.2"
        />
        <circle cx="210" cy="110" r="3" fill="#F57C00" />

        {/* Minimal side cipher nodes */}
        <rect x="26" y="70" width="76" height="28" rx="6" fill="#062E24" stroke="#F6EBD3" strokeOpacity="0.22" strokeWidth="1" />
        <text x="38" y="88" fill="#F6EBD3" fillOpacity="0.85" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="1.2">
          0x43 4F
        </text>
        <line x1="102" y1="84" x2="134" y2="84" stroke="#F6EBD3" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="134" cy="84" r="2.5" fill="#F57C00" fillOpacity="0.9" />

        <rect x="318" y="122" width="76" height="28" rx="6" fill="#062E24" stroke="#F6EBD3" strokeOpacity="0.22" strokeWidth="1" />
        <text x="329" y="140" fill="#F6EBD3" fillOpacity="0.85" fontSize="10" fontFamily="JetBrains Mono, monospace" letterSpacing="1.2">
          K256 // OK
        </text>
        <line x1="286" y1="136" x2="318" y2="136" stroke="#F6EBD3" strokeOpacity="0.22" strokeWidth="1" />
        <circle cx="286" cy="136" r="2.5" fill="#34D399" fillOpacity="0.9" />

        {/* Subtle hex glyph markers */}
        <text x="30" y="144" fill="#F6EBD3" fillOpacity="0.45" fontSize="9.5" fontFamily="JetBrains Mono, monospace" letterSpacing="1.4">
          Σ · Δ · Ψ · Ω
        </text>
        <text x="318" y="84" fill="#F6EBD3" fillOpacity="0.45" fontSize="9.5" fontFamily="JetBrains Mono, monospace" letterSpacing="1.4">
          MOD 2^256
        </text>
      </svg>

      <div className="cipher-illustration__footer">
        <span className="mono-detail">ENC: SCRYPT-HMAC</span>
        <span className="mono-detail">ACCESS: PLAYER PORTAL</span>
      </div>
    </div>
  );
}
