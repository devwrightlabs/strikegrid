export function StrikeGridLogo({ size = 36 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect width="64" height="64" rx="14" fill="#0B1324" />
      <polygon
        points="32,6 54,19 54,45 32,58 10,45 10,19"
        fill="#0F172A"
        stroke="#22D3EE"
        strokeWidth="3"
      />
      <circle cx="32" cy="32" r="11" stroke="#F59E0B" strokeWidth="2.8" />
      <line x1="32" y1="13" x2="32" y2="23" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
      <line x1="32" y1="41" x2="32" y2="51" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
      <line x1="13" y1="32" x2="23" y2="32" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
      <line x1="41" y1="32" x2="51" y2="32" stroke="#22D3EE" strokeWidth="3" strokeLinecap="round" />
      <circle cx="32" cy="32" r="3" fill="#F59E0B" />
    </svg>
  );
}
