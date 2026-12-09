import { Link, useLocation } from 'react-router-dom';
import { ButtonLink, useDocumentTitle } from '../components/ui';
import './not-found.css';

const PLACES = [
  { to: '/diagnose', label: 'Start a diagnosis', hint: 'Find the roots in about eight minutes' },
  { to: '/labs', label: 'Browse the Conflict Labs', hint: 'Experiments that argue back' },
  { to: '/evidence', label: 'How Taproot works', hint: 'The engine, the evidence, the limits' },
];

export default function NotFound() {
  useDocumentTitle('Page not found · Taproot');
  const { pathname } = useLocation();
  return (
    <div className="container nf">
      <svg className="nf__art" viewBox="0 0 160 120" aria-hidden="true" focusable="false">
        <path d="M10 46h140" stroke="var(--line-strong)" strokeWidth="2" strokeLinecap="round" />
        <path d="M80 46c0-12-7-20-19-23 0 12 7 20 19 23z" fill="var(--leaf-light)" />
        <path d="M80 46c0-10 7-18 17-20 0 10-7 18-17 20z" fill="var(--leaf)" />
        <path
          d="M80 46v30M80 60l-12 9M80 66l10 8"
          stroke="var(--root)"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
        />
        <path d="M80 82v4M80 94v4M80 106v4" stroke="var(--root)" strokeWidth="4" strokeLinecap="round" opacity="0.45" />
      </svg>
      <p className="eyebrow">404 · page not found</p>
      <h1 className="nf__title">This root doesn’t go anywhere.</h1>
      <p className="nf__lede">
        There’s nothing at <code className="nf__path">{pathname}</code>. The link may be old, or a letter slipped. Here
        are some good places to dig instead:
      </p>
      <ul className="nf__places">
        {PLACES.map((p) => (
          <li key={p.to}>
            <Link to={p.to} className="nf__place">
              <span className="nf__place-label">{p.label}</span>
              <span className="nf__place-hint">{p.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
      <ButtonLink to="/">Back to the surface</ButtonLink>
    </div>
  );
}
