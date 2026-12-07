import { useEffect } from 'react';

/**
 * Temporary maintenance landing page displayed while the CHOCOCANDY storefront
 * is offline for scheduled updates.
 */
export function MaintenancePage() {
  useEffect(() => {
    document.title = "We'll Be Back Soon! | CHOCOCANDY";
  }, []);

  return (
    <div className="maintenance-shell">
      <div className="maintenance-backdrop" aria-hidden="true">
        <span className="maintenance-orb maintenance-orb--purple" />
        <span className="maintenance-orb maintenance-orb--pink" />
        <span className="maintenance-orb maintenance-orb--gold" />
        <span className="maintenance-sparkle maintenance-sparkle--1" />
        <span className="maintenance-sparkle maintenance-sparkle--2" />
        <span className="maintenance-sparkle maintenance-sparkle--3" />
        <span className="maintenance-sparkle maintenance-sparkle--4" />
      </div>

      <main className="maintenance-card" aria-labelledby="maintenance-heading">
        <div className="maintenance-brand">
          <span className="maintenance-brand-emblem" aria-hidden="true">
            <svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <linearGradient id="chocoBrandGold" x1="6" y1="6" x2="42" y2="42" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="#FFFCE6" />
                  <stop offset="45%" stopColor="#FFD700" />
                  <stop offset="100%" stopColor="#E5A93C" />
                </linearGradient>
              </defs>
              <rect x="8" y="18" width="32" height="22" rx="5" fill="url(#chocoBrandGold)" />
              <rect x="6" y="13" width="36" height="8" rx="3.5" fill="#FFF8D6" stroke="#E5A93C" strokeWidth="1.5" />
              <rect x="21.5" y="13" width="5" height="27" fill="#6B1BB5" />
              <path
                d="M24 13C24 13 17.5 6.5 14 9.5C11.2 11.9 15.8 14.2 24 13ZM24 13C24 13 30.5 6.5 34 9.5C36.8 11.9 32.2 14.2 24 13Z"
                fill="#FF6584"
                stroke="#FFD700"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="maintenance-brand-wordmark">CHOCOCANDY</span>
        </div>

        <div className="maintenance-illustration" aria-hidden="true">
          <svg viewBox="0 0 220 140" fill="none" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <linearGradient id="maintHalo" x1="30" y1="15" x2="190" y2="125" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#C77DFF" stopOpacity="0.35" />
                <stop offset="55%" stopColor="#FF6584" stopOpacity="0.3" />
                <stop offset="100%" stopColor="#FFD700" stopOpacity="0.25" />
              </linearGradient>
              <linearGradient id="maintGiftBody" x1="76" y1="54" x2="144" y2="112" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#8E39DB" />
                <stop offset="55%" stopColor="#5A1699" />
                <stop offset="100%" stopColor="#2A084E" />
              </linearGradient>
              <linearGradient id="maintRibbon" x1="98" y1="36" x2="122" y2="112" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FFF8D6" />
                <stop offset="50%" stopColor="#FFD700" />
                <stop offset="100%" stopColor="#E5A93C" />
              </linearGradient>
            </defs>

            <ellipse cx="110" cy="118" rx="68" ry="10" fill="#1A032F" fillOpacity="0.45" />
            <circle cx="110" cy="70" r="54" fill="url(#maintHalo)" />

            {/* Subtle craft gear accent behind gift */}
            <g className="maintenance-svg-gear" transform="translate(154 44)">
              <circle cx="0" cy="0" r="16" stroke="#FFD700" strokeOpacity="0.72" strokeWidth="2.5" strokeDasharray="5 4" />
              <circle cx="0" cy="0" r="8" fill="#FF6584" fillOpacity="0.35" stroke="#FFF8D6" strokeWidth="1.6" />
            </g>

            {/* Secondary subtle sparkle badge */}
            <g className="maintenance-svg-float" transform="translate(64 44)">
              <circle cx="0" cy="0" r="13" fill="#FF6584" fillOpacity="0.28" stroke="#FFD1DC" strokeOpacity="0.65" strokeWidth="1.4" />
              <path d="M0 -6L1.7 -1.7L6 0L1.7 1.7L0 6L-1.7 1.7L-6 0L-1.7 -1.7L0 -6Z" fill="#FFF8D6" />
            </g>

            {/* Gift box base & lid */}
            <rect x="76" y="58" width="68" height="52" rx="10" fill="url(#maintGiftBody)" stroke="#C77DFF" strokeOpacity="0.6" strokeWidth="1.5" />
            <rect x="70" y="46" width="80" height="16" rx="6" fill="#6B1BB5" stroke="#EADCF8" strokeOpacity="0.6" strokeWidth="1.5" />
            <rect x="103" y="46" width="14" height="64" rx="2" fill="url(#maintRibbon)" />
            <rect x="76" y="77" width="68" height="10" fill="#FF6584" fillOpacity="0.88" />

            {/* Ribbon bow */}
            <path
              d="M110 46C110 46 95 28 86 35C79 40.5 91 48 110 46ZM110 46C110 46 125 28 134 35C141 40.5 129 48 110 46Z"
              fill="#FF6584"
              stroke="#FFD700"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <circle cx="110" cy="46" r="4.5" fill="#FFF8D6" stroke="#E5A93C" strokeWidth="1.5" />

            {/* Decorative stars */}
            <path d="M174 86L175.8 90.2L180 92L175.8 93.8L174 98L172.2 93.8L168 92L172.2 90.2L174 86Z" fill="#FFD700" />
            <path d="M46 84L47.5 87.5L51 89L47.5 90.5L46 94L44.5 90.5L41 89L44.5 87.5L46 84Z" fill="#FFD1DC" />
          </svg>
        </div>

        <h1 id="maintenance-heading" className="maintenance-heading">
          We&apos;ll Be Back Soon!
        </h1>

        <p className="maintenance-description">
          We&apos;re making a few improvements to bring you a better shopping experience. CHOCOCANDY is temporarily
          unavailable while we work behind the scenes.
        </p>

        <p className="maintenance-note">Thank you for your patience and understanding.</p>

        <footer className="maintenance-footer">&copy; 2026 CHOCOCANDY. All rights reserved.</footer>
      </main>
    </div>
  );
}
