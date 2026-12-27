/** Znak je maslačak: stabljika i krug semenki. */
export function LogoMark({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden className="shrink-0">
      <rect width="32" height="32" rx="9.5" fill="#e9a23b" />
      <rect width="32" height="16" rx="9.5" fill="#fff" opacity="0.14" />
      <g fill="none" stroke="#1c130c" strokeWidth="2.1" strokeLinecap="round">
        <path d="M16 26.5V17" /><path d="M16 12.5V6" /><path d="M16 12.5l-5.6-3.3" /><path d="M16 12.5l5.6-3.3" /><path d="M16 12.5l-6.4 1.8" /><path d="M16 12.5l6.4 1.8" />
      </g>
      <circle cx="16" cy="12.5" r="1.9" fill="#1c130c" />
    </svg>
  );
}
