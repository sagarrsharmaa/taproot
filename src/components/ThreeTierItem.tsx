/**
 * ThreeTierItem — the core assessment interaction, shared by the Probe and the Repair
 * transfer check. Tier 1: answer · Tier 2: reason · Tier 3: confidence.
 * Tiers are revealed progressively. Option order is shuffled deterministically per item
 * (seeded by item id) to remove answer-position bias.
 */
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import type { Domain, Item, Option } from '../content/schema';
import type { Confidence, ItemResponse } from '../engine/types';
import { classifyReason } from '../ai';
import { Button, Figure, RichText } from './ui';
import './three-tier.css';

export interface ThreeTierItemProps {
  item: Item;
  domain: Domain;
  onSubmit: (response: ItemResponse) => void;
  submitLabel?: string;
  /** 1-based index + total for the header, e.g. "Question 3 of 12". */
  index?: number;
  total?: number;
  /** Show the "My reason isn't listed" free-text option (default true). */
  allowOtherReason?: boolean;
}

export const CONFIDENCE_LEVELS: { value: Confidence; label: string; hint: string }[] = [
  { value: 1, label: 'Just guessing', hint: 'I picked something' },
  { value: 2, label: 'Unsure', hint: 'Could go either way' },
  { value: 3, label: 'Fairly sure', hint: "I'd bet on it" },
  { value: 4, label: 'Certain', hint: 'I know this' },
];

function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Deterministic Fisher–Yates shuffle seeded by a string. */
export function seededShuffle<T>(arr: T[], seed: string): T[] {
  const out = [...arr];
  let a = hashString(seed);
  const rnd = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

export default function ThreeTierItem({
  item,
  domain,
  onSubmit,
  submitLabel = 'Submit answer',
  index,
  total,
  allowOtherReason = true,
}: ThreeTierItemProps) {
  const answers = useMemo(() => seededShuffle(item.answers, item.id + ':a'), [item]);
  const reasons = useMemo(() => seededShuffle(item.reasons, item.id + ':r'), [item]);
  const [answerId, setAnswerId] = useState<string>();
  const [reasonId, setReasonId] = useState<string>();
  const [otherText, setOtherText] = useState('');
  const [confidence, setConfidence] = useState<Confidence>();
  const [busy, setBusy] = useState(false);
  const started = useRef(performance.now());
  const reasonRef = useRef<HTMLFieldSetElement>(null);
  const confRef = useRef<HTMLFieldSetElement>(null);

  // Reset when the item changes
  useEffect(() => {
    setAnswerId(undefined);
    setReasonId(undefined);
    setOtherText('');
    setConfidence(undefined);
    setBusy(false);
    started.current = performance.now();
  }, [item.id]);

  const reasonReady = reasonId && (reasonId !== 'other' || otherText.trim().length >= 8);
  const canSubmit = !!(answerId && reasonReady && confidence) && !busy;

  async function submit() {
    if (!canSubmit || !answerId || !reasonId || !confidence) return;
    setBusy(true);
    const response: ItemResponse = {
      itemId: item.id,
      answerId,
      reasonId,
      confidence,
      timeMs: Math.round(performance.now() - started.current),
    };
    if (reasonId === 'other') {
      response.reasonText = otherText.trim();
      try {
        const cls = await classifyReason(domain, item, otherText.trim());
        if (cls.misconceptionId) response.reasonMisconceptionId = cls.misconceptionId;
      } catch {
        /* offline classification failure is non-fatal */
      }
    }
    onSubmit(response);
  }

  function onConfidenceKey(e: KeyboardEvent<HTMLDivElement>) {
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    if (!(e.key in keys) && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const n = CONFIDENCE_LEVELS.length;
    const cur = CONFIDENCE_LEVELS.findIndex((c) => c.value === confidence);
    const idx =
      e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : cur < 0 ? (keys[e.key] > 0 ? 0 : n - 1) : (cur + keys[e.key] + n) % n;
    setConfidence(CONFIDENCE_LEVELS[idx].value);
    const btns = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]');
    btns[idx]?.focus();
  }

  const renderOptions = (opts: Option[], name: string, selected: string | undefined, onPick: (id: string) => void) =>
    opts.map((o, i) => (
      <label key={o.id} className={`tt-option ${selected === o.id ? 'is-selected' : ''}`}>
        <input
          type="radio"
          name={`${item.id}-${name}`}
          value={o.id}
          checked={selected === o.id}
          onChange={() => onPick(o.id)}
        />
        <span className="tt-option__letter" aria-hidden="true">
          {LETTERS[i]}
        </span>
        <span className="tt-option__text">
          <RichText text={o.text} />
        </span>
      </label>
    ));

  return (
    <article className="tt-item fade-up" aria-labelledby={`${item.id}-stem`}>
      {index !== undefined && (
        <div className="tt-item__meta">
          <span className="eyebrow">
            Question {index}
            {total ? ` of ${total}` : ''}
          </span>
        </div>
      )}
      <div id={`${item.id}-stem`} className="tt-item__stem">
        <RichText text={item.stem} />
      </div>
      {item.figureSvg && <Figure svg={item.figureSvg} />}

      <fieldset className="tt-tier">
        <legend className="tt-tier__legend">
          <span className="tt-tier__num">1</span> Your answer
        </legend>
        <div className="tt-options">
          {renderOptions(answers, 'answer', answerId, (id) => {
            setAnswerId(id);
            setTimeout(() => reasonRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
          })}
        </div>
      </fieldset>

      {answerId && (
        <fieldset className="tt-tier fade-up" ref={reasonRef}>
          <legend className="tt-tier__legend">
            <span className="tt-tier__num">2</span> {item.reasonPrompt ?? 'Which reason best matches your thinking?'}
          </legend>
          <div className="tt-options">
            {renderOptions(reasons, 'reason', reasonId, (id) => {
              setReasonId(id);
              setTimeout(() => confRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 50);
            })}
            {allowOtherReason && (
              <label className={`tt-option tt-option--other ${reasonId === 'other' ? 'is-selected' : ''}`}>
                <input
                  type="radio"
                  name={`${item.id}-reason`}
                  value="other"
                  checked={reasonId === 'other'}
                  onChange={() => setReasonId('other')}
                />
                <span className="tt-option__letter" aria-hidden="true">
                  ✎
                </span>
                <span className="tt-option__text">My reason isn't listed — I'll explain</span>
              </label>
            )}
            {reasonId === 'other' && (
              <textarea
                className="tt-other"
                placeholder="In your own words, why did you choose that answer?"
                value={otherText}
                onChange={(e) => setOtherText(e.target.value)}
                rows={3}
                autoFocus
                aria-label="Your own reason"
              />
            )}
          </div>
        </fieldset>
      )}

      {answerId && reasonReady && (
        <fieldset className="tt-tier fade-up" ref={confRef}>
          <legend className="tt-tier__legend">
            <span className="tt-tier__num">3</span> How sure are you?
          </legend>
          <div className="tt-confidence" role="radiogroup" aria-label="Confidence" onKeyDown={onConfidenceKey}>
            {CONFIDENCE_LEVELS.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={confidence === c.value}
                // Roving tabindex (ARIA radio group): one tab stop, arrow keys move the choice.
                tabIndex={confidence === c.value || (!confidence && c.value === CONFIDENCE_LEVELS[0].value) ? 0 : -1}
                className={`tt-conf tt-conf--${c.value} ${confidence === c.value ? 'is-selected' : ''}`}
                onClick={() => setConfidence(c.value)}
              >
                <span className="tt-conf__bars" aria-hidden="true">
                  {[1, 2, 3, 4].map((b) => (
                    <i key={b} className={b <= c.value ? 'on' : ''} />
                  ))}
                </span>
                <span className="tt-conf__label">{c.label}</span>
                <span className="tt-conf__hint">{c.hint}</span>
              </button>
            ))}
          </div>
        </fieldset>
      )}

      <div className="tt-actions">
        <Button size="lg" onClick={submit} disabled={!canSubmit}>
          {busy ? 'Thinking…' : submitLabel}
        </Button>
        {!canSubmit && !busy && (
          <span className="muted tt-actions__hint">
            {!answerId ? 'Pick an answer' : !reasonReady ? 'Pick the reason closest to yours' : 'Tell us how sure you are'}
          </span>
        )}
      </div>
    </article>
  );
}
