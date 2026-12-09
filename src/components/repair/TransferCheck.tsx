/**
 * TransferCheck — fresh three-tier items after the repair, each followed by kind feedback.
 * Pass = correct answer AND correct reason AND no misconception tag.
 */
import { useEffect, useRef, useState } from 'react';
import { classifyReason } from '../../ai';
import type { Domain, Item } from '../../content/schema';
import type { ItemResponse } from '../../engine/types';
import ThreeTierItem from '../ThreeTierItem';
import { Button, CLASS_META, RichText } from '../ui';
import { gradeTransfer, stripMd, type TransferGrade } from './checks';
import { IconArrowRight, IconCheck, IconSparkle } from './icons';
import { scrollBehavior } from './motion';
import './transfer.css';

export interface TransferOutcome {
  item: Item;
  response: ItemResponse;
  grade: TransferGrade;
}

interface TransferCheckProps {
  domain: Domain;
  items: Item[];
  onResponse?: (o: TransferOutcome) => void;
  onFinish: (outcomes: TransferOutcome[]) => void;
}

export default function TransferCheck({ domain, items, onResponse, onFinish }: TransferCheckProps) {
  const [idx, setIdx] = useState(0);
  const [outcomes, setOutcomes] = useState<TransferOutcome[]>([]);
  const feedbackRef = useRef<HTMLHeadingElement>(null);
  const item = items[idx];
  const current = outcomes[idx];

  useEffect(() => {
    if (current) {
      feedbackRef.current?.focus({ preventScroll: true });
      feedbackRef.current?.scrollIntoView({ block: 'center', behavior: scrollBehavior() });
    }
  }, [current]);

  async function handleSubmit(response: ItemResponse) {
    let otherOk = false;
    if (response.reasonId === 'other' && response.reasonText && !response.reasonMisconceptionId) {
      try {
        const cls = await classifyReason(domain, item, response.reasonText);
        otherOk = cls.correct && !cls.misconceptionId;
      } catch {
        otherOk = false;
      }
    }
    const grade = gradeTransfer(item, response, otherOk);
    const outcome = { item, response, grade };
    onResponse?.(outcome);
    setOutcomes((o) => {
      const next = [...o];
      next[idx] = outcome;
      return next;
    });
  }

  function next() {
    if (idx + 1 < items.length) setIdx(idx + 1);
    else onFinish(outcomes);
  }

  if (!item) return null;
  const correctAnswer = item.answers.find((o) => o.correct);
  const correctReason = item.reasons.find((o) => o.correct);

  return (
    <div className="rpr-tc">
      {!current ? (
        <ThreeTierItem
          key={item.id}
          item={item}
          domain={domain}
          onSubmit={handleSubmit}
          submitLabel="Check my answer"
          index={idx + 1}
          total={items.length}
        />
      ) : (
        <div className={`rpr-tc__feedback fade-up ${current.grade.passed ? 'is-pass' : 'is-miss'}`}>
          <div className="rpr-tc__feedback-head">
            <span className="rpr-tc__badge" aria-hidden="true">
              {current.grade.passed ? <IconCheck size={22} strokeWidth={3} /> : <IconSparkle size={22} />}
            </span>
            <div>
              {/* Class color darkened toward ink so the label stays ≥ 4.5:1 on the leaf/root feedback washes. */}
              <span className="rpr-tc__class" style={{ color: `color-mix(in srgb, ${CLASS_META[current.grade.cls].color} 50%, var(--ink))` }}>
                {CLASS_META[current.grade.cls].label}
              </span>
              <h2 ref={feedbackRef} tabIndex={-1} className="rpr-tc__title">
                {current.grade.passed
                  ? 'Right answer, for the right reason.'
                  : current.grade.answerCorrect
                    ? 'Right answer — but the reasoning isn’t there yet.'
                    : 'Not this time — and that’s useful to know.'}
              </h2>
              <p className="soft">
                {current.grade.passed
                  ? 'That’s the new idea working in a situation you haven’t seen before — the real test of understanding.'
                  : current.grade.answerCorrect
                    ? 'An ordinary test would have marked this correct. Taproot listens to the reason too, because that’s where understanding lives.'
                    : 'Everyday ideas are persistent — they’ve worked for you for years. Here’s how this one plays out.'}
              </p>
            </div>
          </div>
          {!current.grade.passed && (
            <dl className="rpr-tc__key">
              <div>
                <dt>Answer</dt>
                <dd>{stripMd(correctAnswer?.text ?? '')}</dd>
              </div>
              <div>
                <dt>Because</dt>
                <dd>{stripMd(correctReason?.text ?? '')}</dd>
              </div>
            </dl>
          )}
          <RichText text={item.explanation} className="rpr-tc__explain" />
          <div className="rpr-tc__actions">
            <Button size="lg" onClick={next}>
              {idx + 1 < items.length ? 'Next question' : 'See how it went'} <IconArrowRight size={18} />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
