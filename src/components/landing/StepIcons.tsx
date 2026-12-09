/** Small hand-drawn line icons for the "How it works" steps (inherit currentColor). */
const common = {
  viewBox: '0 0 40 40',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

export function IconProbe() {
  return (
    <svg {...common}>
      <rect x="6" y="7" width="28" height="7" rx="3.5" />
      <rect x="6" y="17" width="22" height="7" rx="3.5" />
      <path d="M8 31h3M14 31v-2.5M19 31v-5M24 31v-7.5" strokeWidth="2.6" />
    </svg>
  );
}

export function IconBayes() {
  return (
    <svg {...common}>
      <path d="M12 10l8 9M28 10l-8 9M20 19v8M20 27l-8 5M20 27l8 5" />
      <circle cx="12" cy="9" r="3.5" fill="var(--surface)" />
      <circle cx="28" cy="9" r="3.5" fill="var(--surface)" />
      <circle cx="20" cy="20" r="4" fill="currentColor" />
      <circle cx="12" cy="32" r="3" fill="var(--surface)" />
      <circle cx="28" cy="32" r="3" fill="var(--surface)" />
    </svg>
  );
}

export function IconTree() {
  return (
    <svg {...common}>
      <path d="M4 20h32" strokeDasharray="2 3" />
      <path d="M20 20V8M20 13c-4 0-7-2-8-6 4 0 7 2 8 6zM20 11c3 0 6-2 7-5-3 0-6 2-7 5z" />
      <path d="M20 20v14M20 24l-7 5M20 27l6 5M20 23l5-2" />
      <circle cx="13" cy="29" r="2.2" fill="var(--c-misconception)" stroke="var(--c-misconception)" />
    </svg>
  );
}

export function IconLab() {
  return (
    <svg {...common}>
      <path d="M16 5h8M17 5v10L8 31a3 3 0 0 0 2.6 4.5h18.8A3 3 0 0 0 32 31l-9-16V5" />
      <path d="M12 25h16" />
      <circle cx="17" cy="30" r="1.4" fill="currentColor" />
      <circle cx="23" cy="29" r="1" fill="currentColor" />
    </svg>
  );
}

export function IconSprout() {
  return (
    <svg {...common}>
      <path d="M14 34V22M14 25c-4 0-7-3-7-7 4 0 7 3 7 7zM14 22c0-4 3-7 7-7 0 4-3 7-7 7z" />
      <path d="M8 34h12" />
      <path d="M22 6h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-6l-4 3v-3h-2a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z" />
      <path d="M26 11.5h6" />
    </svg>
  );
}
