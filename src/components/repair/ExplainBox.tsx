/**
 * ExplainBox — the learner explains the idea in their own words. A gentle, offline check
 * (the same negation-aware analysis Sprout uses, see checks.ts) nudges them to look again if the
 * old idea is still in there. It NEVER blocks: "Keep it & continue" is always available.
 */
import { useId, useRef, useState } from 'react';
import type { KeyIdea, Misconception } from '../../content/schema';
import { Button, Card, RichText } from '../ui';
import { detectMisconceptions, spottedKeyIdeas } from './checks';
import { IconArrowRight, IconBulb, IconCheck, IconEye, IconPencil, IconSearch } from './icons';
import './explain.css';

export interface ExplainResult {
  explanation: string;
  /** Misconception ids still detected when the learner continued (may be empty). */
  flagged: string[];
  /** Key idea ids of the focus misconception the explanation already expresses. */
  spotted: string[];
}

interface ExplainBoxProps {
  prompt: string;
  /** Misconceptions to watch for in the text. */
  watch: Misconception[];
  /** Misconception whose key ideas we celebrate when spotted. */
  focus?: Misconception;
  /** Short evidence reminder used in the nudge, e.g. "Both balls landed at the same moment." */
  evidence?: string;
  onRevisit?: () => void;
  revisitLabel?: string;
  onDone: (r: ExplainResult) => void;
  doneLabel?: string;
  initial?: string;
  /** Heading level for the feedback card title, so it fits the page outline (default 4). */
  headingLevel?: 2 | 3 | 4;
}

const MIN_WORDS = 3;

export default function ExplainBox({
  prompt,
  watch,
  focus,
  evidence,
  onRevisit,
  revisitLabel = 'Look at the experiment again',
  onDone,
  doneLabel = 'Continue',
  initial = '',
  headingLevel = 4,
}: ExplainBoxProps) {
  const H = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  const id = useId();
  const [text, setText] = useState(initial);
  const [checked, setChecked] = useState<{ text: string; flagged: Misconception[]; spotted: KeyIdea[] } | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const fresh = checked && checked.text === text ? checked : null;

  function check() {
    if (words < MIN_WORDS) return;
    setChecked({ text, flagged: detectMisconceptions(text, watch), spotted: spottedKeyIdeas(text, focus) });
  }

  function finish() {
    const result = fresh ?? { text, flagged: detectMisconceptions(text, watch), spotted: spottedKeyIdeas(text, focus) };
    onDone({ explanation: text.trim(), flagged: result.flagged.map((m) => m.id), spotted: result.spotted.map((k) => k.id) });
  }

  function revise() {
    const ta = taRef.current;
    if (!ta) return;
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  return (
    <div className="rpr-explain">
      <label htmlFor={`${id}-ta`} className="rpr-explain__prompt">
        <IconPencil size={18} />
        <span>
          <RichText text={prompt} />
        </span>
      </label>
      <textarea
        id={`${id}-ta`}
        ref={taRef}
        className="rpr-explain__ta"
        rows={4}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            check();
          }
        }}
        placeholder="In my own words: what happened, and why…"
        aria-describedby={`${id}-hint`}
      />
      <div className="rpr-explain__bar">
        <span id={`${id}-hint`} className="rpr-explain__hint muted">
          {words < MIN_WORDS ? 'A sentence or two is plenty — there are no wrong words here.' : 'Ready when you are.'}
        </span>
        {!fresh && (
          <Button onClick={check} disabled={words < MIN_WORDS}>
            <IconSearch size={17} /> Check my explanation
          </Button>
        )}
      </div>

      <div aria-live="polite">
        {fresh && fresh.flagged.length > 0 && (
          <Card tone="root" className="rpr-explain__result fade-up">
            <div className="rpr-explain__result-head">
              <span className="rpr-explain__badge rpr-explain__badge--look" aria-hidden="true">
                <IconEye size={18} />
              </span>
              <div>
                <H className="rpr-explain__title">Look again at one part</H>
                <p className="soft">
                  Part of this still sounds like the everyday idea
                  {fresh.flagged[0].studentVoice ? (
                    <>
                      : <q>{fresh.flagged[0].studentVoice}</q>
                    </>
                  ) : (
                    '.'
                  )}{' '}
                  That's completely natural — old ideas have deep roots.
                </p>
                {evidence && (
                  <p className="soft">
                    <strong>What the experiment showed:</strong> {evidence} Does every part of your explanation fit that?
                  </p>
                )}
              </div>
            </div>
            <div className="row rpr-explain__actions">
              <Button variant="secondary" onClick={revise}>
                <IconPencil size={16} /> Revise my explanation
              </Button>
              {onRevisit && (
                <Button variant="ghost" onClick={onRevisit}>
                  <IconEye size={16} /> {revisitLabel}
                </Button>
              )}
              <Button variant="ghost" onClick={finish}>
                Keep it &amp; continue <IconArrowRight size={16} />
              </Button>
            </div>
          </Card>
        )}
        {fresh && fresh.flagged.length === 0 && (
          <Card tone="leaf" className="rpr-explain__result fade-up">
            <div className="rpr-explain__result-head">
              <span className="rpr-explain__badge" aria-hidden="true">
                <IconCheck size={18} strokeWidth={3} />
              </span>
              <div>
                <H className="rpr-explain__title">That fits the evidence</H>
                {fresh.spotted.length > 0 ? (
                  <>
                    <p className="soft">
                      You already put {fresh.spotted.length === 1 ? 'a key idea' : `${fresh.spotted.length} key ideas`} into words:
                    </p>
                    <ul className="rpr-explain__ideas">
                      {fresh.spotted.map((k) => (
                        <li key={k.id}>
                          <IconBulb size={16} /> {k.statement}
                        </li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="soft">No trace of the old idea. Putting it into your own words is how it takes root.</p>
                )}
              </div>
            </div>
            <div className="row rpr-explain__actions">
              <Button onClick={finish}>
                {doneLabel} <IconArrowRight size={16} />
              </Button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
