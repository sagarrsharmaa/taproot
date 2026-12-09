import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Logo } from './Logo';
import './layout.css';

const NAV = [
  { to: '/diagnose', label: 'Diagnose' },
  { to: '/labs', label: 'Labs' },
  { to: '/sessions', label: 'My roots' },
  { to: '/teacher', label: 'For teachers' },
  { to: '/evidence', label: 'How it works' },
];

export default function Layout() {
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
    setMenuOpen(false);
  }, [pathname]);

  const closeMenu = useCallback((returnFocus = false) => {
    setMenuOpen(false);
    if (returnFocus) toggleRef.current?.focus();
  }, []);

  // Compact (phone) menu: close on Escape, on a click/tap outside, or when focus leaves the nav.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeMenu(true);
    };
    const onPointer = (e: PointerEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) closeMenu();
    };
    const onFocus = (e: FocusEvent) => {
      if (navRef.current && e.target instanceof Node && !navRef.current.contains(e.target)) closeMenu();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('focusin', onFocus);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('focusin', onFocus);
    };
  }, [menuOpen, closeMenu]);

  const linkClass = ({ isActive }: { isActive: boolean }) => `tr-nav__link ${isActive ? 'is-active' : ''}`;

  return (
    <div className="tr-app">
      <a className="tr-skip" href="#main" onClick={skipToMain}>
        Skip to content
      </a>
      <header className="tr-header">
        <div className="container tr-header__inner">
          <Link to="/" className="tr-header__brand" aria-label="Taproot home">
            <Logo />
          </Link>
          <nav className={`tr-nav ${menuOpen ? 'is-open' : ''}`} aria-label="Main" ref={navRef}>
            <button
              ref={toggleRef}
              type="button"
              className="tr-nav__toggle"
              aria-expanded={menuOpen}
              aria-controls="tr-nav-list"
              onClick={() => setMenuOpen((o) => !o)}
            >
              <MenuIcon open={menuOpen} />
              <span>Menu</span>
            </button>
            <ul id="tr-nav-list" className="tr-nav__list">
              {NAV.map((n) => (
                <li key={n.to}>
                  <NavLink to={n.to} className={linkClass} onClick={() => closeMenu()}>
                    {n.label}
                  </NavLink>
                </li>
              ))}
              <li>
                <NavLink
                  to="/settings"
                  className={({ isActive }) => `${linkClass({ isActive })} tr-nav__icon`}
                  onClick={() => closeMenu()}
                >
                  <GearIcon />
                  <span className="tr-nav__icon-label">Settings</span>
                </NavLink>
              </li>
            </ul>
          </nav>
        </div>
      </header>
      <main id="main" className="tr-main" tabIndex={-1}>
        <Suspense fallback={<PageLoading />}>
          <Outlet />
        </Suspense>
      </main>
      <footer className="tr-footer">
        <div className="container tr-footer__inner">
          <p>
            <strong>Taproot</strong> · grades show the leaves, Taproot finds the roots.
          </p>
          <p className="tr-footer__meta">Runs entirely in your browser · no accounts · no tracking · built for ConstructEd 2026</p>
        </div>
      </footer>
    </div>
  );
}

/**
 * With HashRouter, a plain href="#main" would be read as a route change to "/main".
 * Move focus to <main> ourselves and keep the current route.
 */
function skipToMain(e: React.MouseEvent<HTMLAnchorElement>) {
  e.preventDefault();
  const main = document.getElementById('main');
  if (!main) return;
  main.focus({ preventScroll: true });
  main.scrollIntoView();
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      {open ? (
        <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      ) : (
        <path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      )}
    </svg>
  );
}

function GearIcon() {
  return (
    <svg className="tr-nav__gear" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.6-2-3.4-2.4 1a7.5 7.5 0 0 0-2.6-1.5L14 2.5h-4l-.4 2.5A7.5 7.5 0 0 0 7 6.5l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 3l-2 1.6 2 3.4 2.4-1a7.5 7.5 0 0 0 2.6 1.5l.4 2.5h4l.4-2.5a7.5 7.5 0 0 0 2.6-1.5l2.4 1 2-3.4-2-1.6Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PageLoading() {
  return (
    <div className="tr-page-loading" role="status" aria-live="polite">
      <span className="tr-page-loading__dot" />
      <span className="sr-only">Loading…</span>
    </div>
  );
}
