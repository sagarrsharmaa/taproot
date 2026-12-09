/** Taproot mark: a seedling above ground with a single deep taproot below. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="var(--forest)" />
      <path d="M8 30h48" stroke="var(--root-light)" strokeOpacity="0.35" strokeWidth="2" />
      <path d="M32 30c0-7-4-12-11-14 0 7 4 12 11 14z" fill="var(--leaf-light)" />
      <path d="M32 30c0-6 4-11 10-12 0 6-4 11-10 12z" fill="#b9e3b5" />
      <path
        d="M32 30v24M32 40l-6 5M32 44l6 5M32 36l-5-3M32 37l5-4"
        stroke="var(--root-light)"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="tr-logo">
      <LogoMark />
      <span className="tr-logo__word">Taproot</span>
    </span>
  );
}
