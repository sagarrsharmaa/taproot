/**
 * Probe header: domain identity, progress through the probe, and the
 * "Taproot is narrowing down your roots" certainty meter (engine progress().certainty).
 * Deliberately shows NO correctness information.
 */
import { useEffect, useRef, useState } from 'react';
import type { Domain } from '../../content/schema';
import type { SessionProgress } from '../../engine/types';
import { Button, DOMAIN_COLOR, ProgressBar } from '../ui';
import './probe-parts.css';

export function certaintyLabel(c: number): string {
  if (c < 0.2) return 'Just getting started';
  if (c < 0.45) return 'Picking up signals';
  if (c < 0.7) return 'Narrowing down';
  if (c < 0.9) return 'Closing in';
  return 'Roots in sight';
}

export function CertaintyMeter({ value }: { value: number }) {
  const v = Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
  const pct = Math.round(v * 100);
  const label = certaintyLabel(v);
  return (
    <div className="pb-meter">
      <div className="pb-meter__top">
        <span className="pb-meter__title" id="pb-certainty-label">
          <svg className="pb-meter__icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M3 4c3 0 6 3 9 9M21 4c-3 0-6 3-9 9M12 2v11M12 13v9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          Taproot is narrowing down your roots
        </span>
      </div>
      <div
        className="pb-meter__track"
        role="meter"
        aria-labelledby="pb-certainty-label"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${label} (${pct}% certain)`}
      >
        <div className="pb-meter__fill" style={{ width: `${Math.max(4, pct)}%` }} />
        {[0.2, 0.45, 0.7, 0.9].map((t) => (
          <i key={t} className="pb-meter__tick" style={{ left: `${t * 100}%` }} aria-hidden="true" />
        ))}
      </div>
      <div className="pb-meter__state" aria-hidden="true">
        {label}
      </div>
    </div>
  );
}

export default function ProbeHeader({
  domain,
  progress,
  onRestart,
  canRestart = true,
}: {
  domain: Domain;
  progress: SessionProgress;
  onRestart: () => void;
  canRestart?: boolean;
}) {
  const [confirming, setConfirming] = useState(false);
  const confirmRef = useRef<HTMLDivElement>(null);
  const accent = DOMAIN_COLOR[domain.id] ?? domain.color;
  const max = Math.max(1, progress.max);
  const answered = Math.min(progress.answered, max);

  useEffect(() => {
    if (confirming) confirmRef.current?.querySelector('button')?.focus();
  }, [confirming]);

  return (
    <header className="pb-header" style={{ '--pb-accent': accent } as React.CSSProperties}>
      <div className="pb-header__top">
        <div className="pb-header__id">
          <span className="pb-header__emoji" aria-hidden="true">
            {domain.emoji}
          </span>
          <div>
            <div className="pb-header__subject">{domain.subject} probe</div>
            <h1 className="pb-header__name">{domain.name}</h1>
          </div>
        </div>
        {canRestart &&
          (confirming ? (
            <div className="pb-header__confirm" role="group" aria-label="Start over?" ref={confirmRef}>
              <span className="pb-header__confirm-q">Discard your answers?</span>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Keep going
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setConfirming(false);
                  onRestart();
                }}
              >
                Start over
              </Button>
            </div>
          ) : (
            <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
              <span aria-hidden="true">↺</span>
              <span className="pb-header__restart-text">Start over</span>
            </Button>
          ))}
      </div>
      <div className="pb-header__meters">
        <div className="pb-progress">
          <div className="pb-progress__top">
            <span className="pb-progress__title" id="pb-progress-label">
              {answered} answered
            </span>
            <span className="pb-progress__max">up to {max} questions</span>
          </div>
          <ProgressBar value={answered / max} label={`Probe progress: ${answered} of up to ${max} questions answered`} color={accent} />
        </div>
        <CertaintyMeter value={progress.certainty} />
      </div>
    </header>
  );
}
