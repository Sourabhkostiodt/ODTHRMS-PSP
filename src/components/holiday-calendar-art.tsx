export function HolidayCalendarArt({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 480 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="Illustrated holiday calendar with marked celebration days"
      className={className}
    >
      <defs>
        <linearGradient id="hc-sky" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1c1917" />
          <stop offset="55%" stopColor="#0a0a0a" />
          <stop offset="100%" stopColor="#292524" />
        </linearGradient>
        <linearGradient id="hc-top" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ea580c" />
          <stop offset="100%" stopColor="#fb923c" />
        </linearGradient>
        <linearGradient id="hc-glow" x1="0.5" y1="0" x2="0.5" y2="1">
          <stop offset="0%" stopColor="#fb923c" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
        </linearGradient>
        <filter id="hc-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>

      <rect width="480" height="360" rx="28" fill="url(#hc-sky)" />
      <ellipse cx="360" cy="70" rx="90" ry="50" fill="url(#hc-glow)" filter="url(#hc-soft)" />

      <circle cx="52" cy="64" r="4" fill="#fb923c" opacity="0.85" className="holiday-sparkle" />
      <circle cx="420" cy="120" r="3.5" fill="#fdba74" opacity="0.7" />
      <rect
        x="78"
        y="118"
        width="8"
        height="8"
        rx="2"
        fill="#f97316"
        transform="rotate(18 82 122)"
        opacity="0.75"
      />
      <rect
        x="400"
        y="220"
        width="7"
        height="7"
        rx="1.5"
        fill="#fbbf24"
        transform="rotate(-22 403.5 223.5)"
        opacity="0.8"
      />
      <path
        d="M430 48l3.2 6.8 7.3.6-5.5 4.8 1.7 7.1-6.7-3.8-6.7 3.8 1.7-7.1-5.5-4.8 7.3-.6z"
        fill="#fdba74"
        className="holiday-sparkle"
      />

      <g transform="translate(108 58)">
        <rect x="0" y="18" width="264" height="250" rx="22" fill="#111111" stroke="#3f3f46" strokeWidth="2" />
        <rect x="0" y="18" width="264" height="54" rx="22" fill="url(#hc-top)" />
        <rect x="0" y="48" width="264" height="24" fill="url(#hc-top)" />

        <rect x="58" y="0" width="18" height="42" rx="9" fill="#e7e5e4" />
        <rect x="188" y="0" width="18" height="42" rx="9" fill="#e7e5e4" />
        <rect x="62" y="8" width="10" height="26" rx="5" fill="#a8a29e" />
        <rect x="192" y="8" width="10" height="26" rx="5" fill="#a8a29e" />

        <text
          x="132"
          y="52"
          textAnchor="middle"
          fill="#fff7ed"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontSize="18"
          fontWeight="600"
          letterSpacing="2"
        >
          HOLIDAYS 2026
        </text>

        <g fill="#a8a29e" fontFamily="Segoe UI, Arial, sans-serif" fontSize="11" fontWeight="600">
          <text x="36" y="98" textAnchor="middle">
            S
          </text>
          <text x="72" y="98" textAnchor="middle">
            M
          </text>
          <text x="108" y="98" textAnchor="middle">
            T
          </text>
          <text x="144" y="98" textAnchor="middle">
            W
          </text>
          <text x="180" y="98" textAnchor="middle">
            T
          </text>
          <text x="216" y="98" textAnchor="middle">
            F
          </text>
          <text x="252" y="98" textAnchor="middle">
            S
          </text>
        </g>

        <g fill="#52525b">
          {[128, 164, 200].flatMap((y) =>
            [36, 72, 108, 144, 180, 216, 252].map((x) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="3" />
            )),
          )}
          {[36, 72, 108, 144, 180].map((x) => (
            <circle key={`b-${x}`} cx={x} cy="236" r="3" />
          ))}
        </g>

        <g className="holiday-mark">
          <circle cx="108" cy="128" r="14" fill="#ea580c" opacity="0.95" />
          <text
            x="108"
            y="133"
            textAnchor="middle"
            fill="#fff7ed"
            fontFamily="Segoe UI, Arial, sans-serif"
            fontSize="12"
            fontWeight="700"
          >
            3
          </text>
        </g>

        <g className="holiday-mark" style={{ animationDelay: "0.35s" }}>
          <circle cx="216" cy="164" r="14" fill="#f97316" opacity="0.9" />
          <text
            x="216"
            y="169"
            textAnchor="middle"
            fill="#fff7ed"
            fontFamily="Segoe UI, Arial, sans-serif"
            fontSize="12"
            fontWeight="700"
          >
            15
          </text>
        </g>

        <g className="holiday-mark" style={{ animationDelay: "0.7s" }}>
          <circle cx="72" cy="200" r="14" fill="#fb923c" opacity="0.95" />
          <text
            x="72"
            y="205"
            textAnchor="middle"
            fill="#1c1917"
            fontFamily="Segoe UI, Arial, sans-serif"
            fontSize="12"
            fontWeight="700"
          >
            8
          </text>
        </g>

        <g className="holiday-mark" style={{ animationDelay: "1.05s" }}>
          <circle cx="180" cy="236" r="14" stroke="#fdba74" strokeWidth="2" fill="#292524" />
          <text
            x="180"
            y="241"
            textAnchor="middle"
            fill="#fdba74"
            fontFamily="Segoe UI, Arial, sans-serif"
            fontSize="12"
            fontWeight="700"
          >
            25
          </text>
        </g>
      </g>

      <g transform="translate(28 248)">
        <rect width="118" height="64" rx="14" fill="#18181b" stroke="#3f3f46" />
        <circle cx="28" cy="32" r="14" fill="#ea580c" />
        <text
          x="28"
          y="36"
          textAnchor="middle"
          fill="#fff"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontSize="11"
          fontWeight="700"
        >
          ★
        </text>
        <text
          x="52"
          y="28"
          fill="#fafaf9"
          fontFamily="Segoe UI, Arial, sans-serif"
          fontSize="11"
          fontWeight="600"
        >
          Next break
        </text>
        <text x="52" y="46" fill="#a8a29e" fontFamily="Segoe UI, Arial, sans-serif" fontSize="10">
          Marked days
        </text>
      </g>
    </svg>
  );
}
