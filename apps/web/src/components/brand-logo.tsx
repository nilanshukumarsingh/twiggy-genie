export function BrandLogo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Twiggy Genie logo"
    >
      <defs>
        <linearGradient id="tg-flame" x1="8" y1="6" x2="40" y2="42" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FF9A44" />
          <stop offset="55%" stopColor="#FF5A36" />
          <stop offset="100%" stopColor="#E11D48" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#tg-flame)" fillOpacity="0.14" />
      {/* Genie lamp silhouette */}
      <path
        d="M11 29.5C11 25.3 15.2 22 21.5 22H28C32.5 22 36 18.8 38.5 16.5C39.2 15.9 40.3 16.4 40.1 17.4C39.1 22.8 35.8 29.5 29.5 32.5L31.5 35.5H17.5L19.5 32.5C14.3 32.2 11 31.1 11 29.5Z"
        fill="url(#tg-flame)"
      />
      <path
        d="M13 24.5C9.8 24.5 8 22.9 8.5 21C9 19.3 11.2 19 12.6 20.4"
        stroke="url(#tg-flame)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* AI spark above lamp */}
      <path
        d="M25.5 7.5L27 12.2L31.5 13.7L27 15.2L25.5 19.9L24 15.2L19.5 13.7L24 12.2L25.5 7.5Z"
        fill="#FFB36B"
      />
    </svg>
  );
}
