/**
 * Shared UI primitives. Import from '../components/ui'.
 * Keep these small and generic; feature components live in their own files.
 */
import { Fragment, useEffect, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import './ui.css';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'root';
type Size = 'sm' | 'md' | 'lg';

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button className={`tr-btn tr-btn--${variant} tr-btn--${size} ${className}`} {...rest} />;
}

/** A react-router Link styled as a button. */
export function ButtonLink({
  variant = 'primary',
  size = 'md',
  className = '',
  ...rest
}: LinkProps & { variant?: Variant; size?: Size }) {
  return <Link className={`tr-btn tr-btn--${variant} tr-btn--${size} ${className}`} {...rest} />;
}

export function Card({
  className = '',
  tone,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { tone?: 'plain' | 'leaf' | 'root' | 'soil' | 'alert' }) {
  return <div className={`tr-card ${tone ? `tr-card--${tone}` : ''} ${className}`} {...rest} />;
}

export function Pill({
  children,
  color,
  className = '',
}: {
  children: ReactNode;
  /** Any CSS color or var(), e.g. "var(--c-misconception)". */
  color?: string;
  className?: string;
}) {
  return (
    <span className={`tr-pill ${className}`} style={color ? ({ '--pill': color } as React.CSSProperties) : undefined}>
      {children}
    </span>
  );
}

export function ProgressBar({ value, label, color }: { value: number; label?: string; color?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div
      className="tr-progress"
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
      aria-label={label}
    >
      <div className="tr-progress__fill" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

/**
 * Renders content strings: "\n\n" → paragraphs, "\n" → line breaks, **bold**, *italic*, `code`.
 * Use for all content-authored text (item stems, explanations, bridges, etc).
 */
export function RichText({ text, className = '' }: { text: string; className?: string }) {
  const paras = text.split(/\n{2,}/);
  return (
    <div className={`tr-rich ${className}`}>
      {paras.map((p, i) => (
        <p key={i}>
          {p.split('\n').map((line, j, arr) => (
            <Fragment key={j}>
              {renderInline(line)}
              {j < arr.length - 1 && <br />}
            </Fragment>
          ))}
        </p>
      ))}
    </div>
  );
}

function renderInline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('**')) out.push(<strong key={k++}>{tok.slice(2, -2)}</strong>);
    else if (tok.startsWith('`')) out.push(<code key={k++}>{tok.slice(1, -1)}</code>);
    else out.push(<em key={k++}>{tok.slice(1, -1)}</em>);
    last = m.index + tok.length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}

/** Inline SVG figure from trusted, repo-authored content. */
export function Figure({ svg, caption }: { svg: string; caption?: string }) {
  return (
    <figure className="tr-figure">
      <div className="tr-figure__svg" dangerouslySetInnerHTML={{ __html: svg }} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export function SectionHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <header className="tr-section-header">
      {eyebrow && <div className="eyebrow">{eyebrow}</div>}
      <h2>{title}</h2>
      {children && <div className="soft">{children}</div>}
    </header>
  );
}

/**
 * Sets document.title while the calling screen is mounted, restoring the previous title on
 * unmount (WCAG 2.4.2: every route gets a descriptive title). Same pattern Probe/Repair use.
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title;
    return () => {
      document.title = prev;
    };
  }, [title]);
}

/** Labels + colors for the five response classes. Use everywhere for consistency. */
export const CLASS_META = {
  mastery: { label: 'Solid understanding', short: 'Mastery', color: 'var(--c-mastery)', wash: 'var(--c-mastery-wash)' },
  fragile: { label: 'Right, but shaky', short: 'Fragile', color: 'var(--c-fragile)', wash: 'var(--c-fragile-wash)' },
  'false-positive': {
    label: 'Right answer, wrong reason',
    short: 'False positive',
    color: 'var(--c-false-positive)',
    wash: 'var(--c-false-positive-wash)',
  },
  misconception: {
    label: 'Confident misconception',
    short: 'Misconception',
    color: 'var(--c-misconception)',
    wash: 'var(--c-misconception-wash)',
  },
  gap: { label: 'Knowledge gap', short: 'Gap', color: 'var(--c-gap)', wash: 'var(--c-gap-wash)' },
} as const;

export const DOMAIN_COLOR: Record<string, string> = {
  physics: 'var(--d-physics)',
  math: 'var(--d-math)',
  biology: 'var(--d-biology)',
};
