import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button, Card, Pill, useDocumentTitle } from '../components/ui';
import { AI_MODELS, modelLabel, testConnection, type ConnectionResult } from '../ai';
import type { AiSettings } from '../ai/types';
import { DEFAULT_MODEL, clearAll, getSettings, listSessions, saveSettings } from '../state/store';
import './settings.css';

type TestState = { state: 'idle' } | { state: 'testing' } | { state: 'done'; result: ConnectionResult };

const STORAGE_PREFIX = 'taproot';

/** Remove every Taproot key from this browser (sessions, settings, imports, flags…). */
function wipeLocalData() {
  clearAll();
  for (const store of [safeStorage('localStorage'), safeStorage('sessionStorage')]) {
    if (!store) continue;
    const keys: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && k.toLowerCase().startsWith(STORAGE_PREFIX)) keys.push(k);
    }
    keys.forEach((k) => store.removeItem(k));
  }
}

function safeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

function persist(next: AiSettings) {
  const apiKey = next.apiKey?.trim();
  saveSettings({ enabled: next.enabled, model: next.model || DEFAULT_MODEL, ...(apiKey ? { apiKey } : {}) });
}

export default function Settings() {
  const [settings, setSettings] = useState<AiSettings>(() => getSettings());
  const [showKey, setShowKey] = useState(false);
  const [test, setTest] = useState<TestState>({ state: 'idle' });
  const [sessions, setSessions] = useState(() => listSessions().length);
  const [confirming, setConfirming] = useState(false);
  const [clearedNote, setClearedNote] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const clearBtnRef = useRef<HTMLButtonElement>(null);
  const testSeq = useRef(0);

  const ids = {
    toggle: useId(),
    toggleDesc: useId(),
    key: useId(),
    keyHelp: useId(),
    keyWarn: useId(),
    model: useId(),
    modelHelp: useId(),
    confirmTitle: useId(),
    confirmDesc: useId(),
  };

  useDocumentTitle('Settings · Taproot');

  useEffect(() => {
    if (confirming) confirmRef.current?.focus();
  }, [confirming]);

  const key = settings.apiKey ?? '';
  const hasKey = key.trim().length > 0;
  const keyLooksOdd = hasKey && !key.trim().startsWith('sk-ant-');
  const claudeOn = settings.enabled && hasKey;
  const model = settings.model || DEFAULT_MODEL;
  const selectedModel = AI_MODELS.find((m) => m.id === model);

  function update(patch: Partial<AiSettings>) {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      persist(next);
      return next;
    });
    if ('apiKey' in patch || 'model' in patch) {
      testSeq.current++;
      setTest({ state: 'idle' });
    }
    setClearedNote(false);
  }

  async function runTest() {
    const seq = ++testSeq.current;
    setTest({ state: 'testing' });
    const result = await testConnection(key, model);
    if (seq === testSeq.current) setTest({ state: 'done', result });
  }

  function confirmClear() {
    wipeLocalData();
    setSettings({ model: DEFAULT_MODEL, enabled: false });
    setSessions(0);
    setShowKey(false);
    setTest({ state: 'idle' });
    setConfirming(false);
    setClearedNote(true);
    requestAnimationFrame(() => clearBtnRef.current?.focus());
  }

  function cancelClear() {
    setConfirming(false);
    requestAnimationFrame(() => clearBtnRef.current?.focus());
  }

  return (
    <div className="container st-page">
      <header className="st-head fade-up">
        <div className="eyebrow">Settings</div>
        <h1>Sprout’s brain &amp; your data</h1>
        <p className="st-lede soft">
          Taproot runs entirely in your browser. Everything works offline, and Claude is an optional upgrade that gives Sprout richer
          conversations when you bring your own API key.
        </p>
        <div className={`st-mode ${claudeOn ? 'is-claude' : 'is-offline'}`} role="status" aria-live="polite">
          <span className="st-mode__icon" aria-hidden="true">
            {claudeOn ? <IconSpark /> : <IconLeaf />}
          </span>
          <span className="st-mode__text">
            <span className="st-mode__label">Sprout is using</span>{' '}
            <strong>{claudeOn ? `${modelLabel(model)} (your key)` : 'the built-in offline engine'}</strong>
          </span>
          <span className="st-mode__pill">
            <Pill color={claudeOn ? 'var(--forest)' : 'var(--leaf)'}>{claudeOn ? 'Claude · BYO key' : 'Offline · private'}</Pill>
          </span>
        </div>
      </header>

      <div className="st-grid">
        <div className="st-main">
          {/* ---------------------------------------------------------- Claude */}
          <Card className="st-card">
            <div className="st-card__head">
              <h2 id="st-claude-title" className="st-h2">
                Claude for Sprout <span className="st-optional">optional</span>
              </h2>
              <p className="soft st-card__intro">
                With Claude, Sprout understands explanations in any wording and writes fresh replies each turn. It also reads
                free-text “my reason isn’t listed” answers. If anything goes wrong, Taproot quietly switches back to the offline engine.
              </p>
            </div>

            <div className="st-field st-field--row">
              <div className="st-field__text">
                <span id={ids.toggle} className="st-label">
                  Use Claude
                </span>
                <span id={ids.toggleDesc} className="st-help">
                  {settings.enabled && !hasKey
                    ? 'Add an API key below to switch Sprout to Claude. Until then, the offline engine keeps working.'
                    : 'When off, nothing ever leaves this device.'}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                className="st-switch"
                aria-checked={settings.enabled}
                aria-labelledby={ids.toggle}
                aria-describedby={ids.toggleDesc}
                onClick={() => update({ enabled: !settings.enabled })}
              >
                <span className="st-switch__track" aria-hidden="true">
                  <span className="st-switch__thumb" />
                </span>
                <span className="st-switch__state" aria-hidden="true">
                  {settings.enabled ? 'On' : 'Off'}
                </span>
              </button>
            </div>

            <div className={`st-field ${settings.enabled ? '' : 'is-dim'}`}>
              <label htmlFor={ids.key} className="st-label">
                Anthropic API key
              </label>
              <div className="st-keyrow">
                <input
                  id={ids.key}
                  name="anthropic-api-key"
                  className="st-input st-input--mono"
                  type={showKey ? 'text' : 'password'}
                  value={key}
                  placeholder="sk-ant-…"
                  autoComplete="off"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  data-1p-ignore="true"
                  data-lpignore="true"
                  aria-describedby={`${ids.keyHelp}${keyLooksOdd ? ` ${ids.keyWarn}` : ''}`}
                  aria-invalid={keyLooksOdd || undefined}
                  onChange={(e) => update({ apiKey: e.target.value })}
                />
                <button
                  type="button"
                  className="st-iconbtn"
                  aria-controls={ids.key}
                  aria-pressed={showKey}
                  onClick={() => setShowKey((v) => !v)}
                >
                  {showKey ? <IconEyeOff /> : <IconEye />}
                  <span>{showKey ? 'Hide' : 'Show'}</span>
                  <span className="sr-only"> API key</span>
                </button>
              </div>
              <p id={ids.keyHelp} className="st-help">
                Stored only in this browser’s local storage, and sent only to Anthropic. Create one at{' '}
                <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer noopener">
                  console.anthropic.com<span className="sr-only"> (opens in a new tab)</span>
                </a>
                .
              </p>
              {keyLooksOdd && (
                <p id={ids.keyWarn} className="st-note st-note--warn">
                  <IconAlert /> That doesn’t look like an Anthropic key. They usually start with <code>sk-ant-</code>.
                </p>
              )}
              {hasKey && (
                <Button variant="ghost" size="sm" className="st-forget" onClick={() => update({ apiKey: '' })}>
                  Forget this key
                </Button>
              )}
            </div>

            <div className={`st-field ${settings.enabled ? '' : 'is-dim'}`}>
              <label htmlFor={ids.model} className="st-label">
                Model
              </label>
              <div className="st-selectwrap">
                <select id={ids.model} className="st-input st-select" value={model} aria-describedby={ids.modelHelp} onChange={(e) => update({ model: e.target.value })}>
                  {AI_MODELS.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label} · {m.short}
                    </option>
                  ))}
                  {!selectedModel && <option value={model}>{model}</option>}
                </select>
              </div>
              <p id={ids.modelHelp} className="st-help">
                {selectedModel ? `${selectedModel.blurb}. ` : ''}Sprout always asks for quick, low-effort replies to keep the chat snappy.
              </p>
            </div>

            <div className="st-test">
              <Button
                variant="secondary"
                onClick={runTest}
                disabled={!hasKey || test.state === 'testing'}
                aria-busy={test.state === 'testing'}
                aria-describedby="st-test-status"
              >
                {test.state === 'testing' ? <span className="st-spinner" aria-hidden="true" /> : <IconPlug />}
                {test.state === 'testing' ? 'Testing…' : 'Test connection'}
              </Button>
              <div id="st-test-status" className="st-test__status" role="status" aria-live="polite">
                {!hasKey && test.state === 'idle' && <span className="st-help">Paste a key to test it.</span>}
                {test.state === 'testing' && <span className="st-help">Sending a tiny request to {modelLabel(model)}…</span>}
                {test.state === 'done' && test.result.ok && (
                  <span className="st-result st-result--ok">
                    <IconCheck />
                    <span>
                      <strong>Connected.</strong> {modelLabel(test.result.model)} replied in {formatMs(test.result.ms)}.
                      {!settings.enabled && ' Switch on “Use Claude” to let Sprout use it.'}
                    </span>
                  </span>
                )}
                {test.state === 'done' && !test.result.ok && (
                  <span className="st-result st-result--err">
                    <IconAlert />
                    <span>
                      <strong>Couldn’t connect.</strong> {test.result.message}
                    </span>
                  </span>
                )}
              </div>
            </div>
            <p className="st-autosave">Changes save automatically on this device.</p>
          </Card>

          {/* ---------------------------------------------------- comparison */}
          <Card className="st-card st-compare">
            <h2 className="st-h2">What changes with Claude?</h2>
            <p className="soft st-card__intro">
              The offline engine is a deterministic teach-back dialogue manager: it tracks which key ideas you’ve explained, notices when
              the misconception comes back, raises a conflict, and gives step-by-step hints. Claude adds understanding of free-form wording.
            </p>
            <div className="st-tablewrap">
              <table className="st-table">
                <caption className="sr-only">Offline engine compared with Claude</caption>
                <thead>
                  <tr>
                    <th scope="col">
                      <span className="sr-only">Feature</span>
                    </th>
                    <th scope="col">Offline engine</th>
                    <th scope="col">Claude</th>
                  </tr>
                </thead>
                <tbody>
                  <CompareRow label="Spots key ideas" offline="Pattern matching, negation-aware" claude="Understands any wording" />
                  <CompareRow label="Sprout’s replies" offline="Varied, never repeats" claude="Freshly written each turn" />
                  <CompareRow label="Speed" offline="Instant" claude="About 1–4 seconds" />
                  <CompareRow label="Cost" offline="Free" claude="Billed to your Anthropic key" />
                  <CompareRow label="Without internet" offline="Works" claude="Falls back to offline" />
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <aside className="st-side" aria-label="Privacy and data">
          {/* ------------------------------------------------------- privacy */}
          <Card tone="soil" className="st-card st-privacy">
            <h2 className="st-h2">
              <IconLock /> Your privacy
            </h2>
            <ul className="st-points">
              <Point title="Works fully offline.">
                Diagnosis, labs, reports and Sprout’s built-in engine all run in this browser. No accounts, no tracking, no analytics.
              </Point>
              <Point title="With a key, only teach-back text is sent.">
                What you write to Sprout (and any free-text reason), plus the misconception being repaired, goes directly from this browser
                to Anthropic’s API. Never your name or any session ID.
              </Point>
              <Point title="Nothing is stored on a Taproot server.">
                There isn’t one. Your sessions and your key live only in this browser’s local storage. Anthropic handles API requests under
                its own privacy policy.
              </Point>
              <Point title="On a shared computer?">
                Use a key with a spending limit, and clear your data below when you’re done.
              </Point>
            </ul>
          </Card>

          {/* ---------------------------------------------------------- data */}
          <Card className="st-card st-data">
            <h2 className="st-h2">Data on this device</h2>
            <dl className="st-facts">
              <div>
                <dt>Saved sessions</dt>
                <dd>{sessions}</dd>
              </div>
              <div>
                <dt>API key stored</dt>
                <dd>{hasKey ? 'Yes' : 'No'}</dd>
              </div>
            </dl>

            {!confirming && (
              <button ref={clearBtnRef} type="button" className="tr-btn tr-btn--secondary tr-btn--md st-danger-outline" onClick={() => setConfirming(true)}>
                <IconTrash /> Clear all local data…
              </button>
            )}

            {confirming && (
              <div
                ref={confirmRef}
                className="st-confirm"
                role="alertdialog"
                aria-modal="false"
                aria-labelledby={ids.confirmTitle}
                aria-describedby={ids.confirmDesc}
                tabIndex={-1}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') cancelClear();
                }}
              >
                <p id={ids.confirmTitle} className="st-confirm__title">
                  Delete everything Taproot saved in this browser?
                </p>
                <p id={ids.confirmDesc} className="st-confirm__desc">
                  This removes {sessions === 1 ? 'your 1 saved session' : `your ${sessions} saved sessions`}, all repair progress, and your
                  Claude settings{hasKey ? ', including your API key' : ''}. It can’t be undone.
                </p>
                <div className="row">
                  <Button variant="danger" onClick={confirmClear}>
                    Yes, delete everything
                  </Button>
                  <Button variant="secondary" onClick={cancelClear}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}

            <div role="status" aria-live="polite" className="st-cleared">
              {clearedNote && (
                <span className="st-result st-result--ok">
                  <IconCheck /> All local data cleared. Taproot is back to a fresh start.
                </span>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function formatMs(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

function CompareRow({ label, offline, claude }: { label: string; offline: string; claude: string }) {
  return (
    <tr>
      <th scope="row">{label}</th>
      <td>{offline}</td>
      <td>{claude}</td>
    </tr>
  );
}

function Point({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li>
      <span className="st-points__dot" aria-hidden="true" />
      <span>
        <strong>{title}</strong> {children}
      </span>
    </li>
  );
}

/* ----------------------------------------------------------------- icons */

const svgProps = {
  width: 18,
  height: 18,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

function IconLeaf() {
  return (
    <svg {...svgProps}>
      <path d="M5 21c0-9 5-15 15-16-1 10-7 15-15 16Z" />
      <path d="M5 21 13 13" />
    </svg>
  );
}
function IconSpark() {
  return (
    <svg {...svgProps}>
      <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />
    </svg>
  );
}
function IconEye() {
  return (
    <svg {...svgProps}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}
function IconEyeOff() {
  return (
    <svg {...svgProps}>
      <path d="M3 3l18 18" />
      <path d="M10.6 5.1A10.9 10.9 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7a10 10 0 0 0 5.4-1.6" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg {...svgProps}>
      <circle cx="12" cy="12" r="9" />
      <path d="m8 12.5 2.5 2.5L16 9.5" />
    </svg>
  );
}
function IconAlert() {
  return (
    <svg {...svgProps}>
      <path d="M12 3 2 20h20L12 3Z" />
      <path d="M12 10v4M12 17h.01" />
    </svg>
  );
}
function IconLock() {
  return (
    <svg {...svgProps}>
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}
function IconTrash() {
  return (
    <svg {...svgProps}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </svg>
  );
}
function IconPlug() {
  return (
    <svg {...svgProps}>
      <path d="M9 2v5M15 2v5M6 7h12v4a6 6 0 0 1-12 0V7ZM12 17v5" />
    </svg>
  );
}
