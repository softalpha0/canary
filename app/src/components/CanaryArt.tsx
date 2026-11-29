/** The canary mascot (same drawing as docs/cover.svg). Alive: yellow on a green circuit, gently bobbing. Dead: red, eyes crossed. */
export function CanaryArt({ dead = false, className = "" }: { dead?: boolean; className?: string }) {
  const body = dead ? "#ff5c5c" : "#F5C518";
  const wing = dead ? "#e04848" : "#e0b20f";
  const tail = dead ? "#c43c3c" : "#d9a90c";
  const wire = dead ? "#ff5c5c" : "#3ecf6e";
  return (
    <svg viewBox="560 160 620 420" className={className} role="img" aria-label={dead ? "Dead canary" : "Live canary"}>
      <g stroke={wire} strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.9">
        <path d="M670 470 H760 L790 440 H960 L990 470 H1120" />
        <path d="M710 470 V540 H680" />
        <path d="M1030 470 V520 H1090" />
      </g>
      <g fill={wire}>
        <circle cx="670" cy="470" r="9" />
        <circle cx="680" cy="540" r="9" />
        <circle cx="1120" cy="470" r="9" />
        <circle cx="1090" cy="520" r="9" />
      </g>
      <g className={dead ? "" : "canary-bob"} style={{ transformOrigin: "870px 420px" }}>
        <g transform="translate(870 330)">
          <path d="M-110 70 Q-150 40 -175 75 Q-140 70 -125 100 Z" fill={tail} />
          <ellipse cx="0" cy="40" rx="120" ry="95" fill={body} />
          <path d="M-40 20 Q10 -10 60 30 Q20 70 -40 60 Z" fill={wing} />
          <circle cx="70" cy="-55" r="68" fill={body} />
          <path d="M128 -60 L175 -45 L128 -28 Z" fill="#ff8a1f" />
          {dead ? (
            <path d="M80 -80 L104 -56 M104 -80 L80 -56" stroke="#0e0f12" strokeWidth="7" strokeLinecap="round" />
          ) : (
            <>
              <circle cx="92" cy="-68" r="11" fill="#0e0f12" />
              <circle cx="96" cy="-72" r="4" fill="#ffffff" />
            </>
          )}
          <path d="M-20 128 V140 M30 130 V140" stroke="#ff8a1f" strokeWidth="7" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

/** Small logo mark for the header. */
export function CanaryMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <circle cx="32" cy="32" r="31" fill="#F5C518" opacity="0.14" />
      <ellipse cx="28" cy="38" rx="17" ry="13" fill="#F5C518" />
      <path d="M14 40 Q8 36 5 41 Q10 40 12 44 Z" fill="#d9a90c" />
      <circle cx="38" cy="25" r="10" fill="#F5C518" />
      <path d="M46 24 L53 26 L46 29 Z" fill="#ff8a1f" />
      <circle cx="41" cy="23" r="2" fill="#0e0f12" />
    </svg>
  );
}
