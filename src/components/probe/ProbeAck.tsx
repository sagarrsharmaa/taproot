/**
 * A warm, deliberately non-evaluative micro-acknowledgement between questions.
 * It never hints at correctness (that would bias the rest of the diagnosis).
 */
import type { Confidence } from '../../engine/types';
import './probe-parts.css';

const HEADS = ['Noted', 'Got it', 'Thank you', 'Clue collected'];

const BY_CONFIDENCE: Record<Confidence, string[]> = {
  1: ['A guess, honestly flagged, is genuinely useful.', 'Guessing is fine — saying so sharpens the picture.'],
  2: ['“Unsure” tells Taproot a lot.', 'Knowing what feels shaky helps us look in the right place.'],
  3: ['Every reason is a clue.', 'On to the next one.'],
  4: ['Your certainty is a clue too.', 'That one’s on the map.'],
};

export interface AckMessage {
  head: string;
  body: string;
}

export function ackFor(answered: number, max: number, confidence: Confidence): AckMessage {
  const half = Math.ceil(max / 2);
  if (answered === half && max >= 6) {
    return { head: 'Halfway there', body: 'Taproot is starting to see patterns in your thinking.' };
  }
  const bodies = BY_CONFIDENCE[confidence];
  return { head: HEADS[answered % HEADS.length], body: bodies[answered % bodies.length] };
}

export default function ProbeAck({ message }: { message: AckMessage }) {
  return (
    <div className="pb-ack" role="status" aria-live="polite">
      <svg className="pb-ack__sprout" viewBox="0 0 64 64" aria-hidden="true">
        <path className="pb-ack__ground" d="M14 50h36" stroke="var(--line-strong)" strokeWidth="2.5" strokeLinecap="round" />
        <path className="pb-ack__stem" d="M32 50V30" stroke="var(--leaf)" strokeWidth="3" strokeLinecap="round" pathLength={1} />
        <path className="pb-ack__leaf pb-ack__leaf--l" d="M32 34c-2-8-8-12-16-12 1 8 7 12 16 12z" fill="var(--leaf-light)" />
        <path className="pb-ack__leaf pb-ack__leaf--r" d="M32 30c2-7 7-11 14-11-1 7-6 11-14 11z" fill="var(--leaf)" />
      </svg>
      <div>
        <div className="pb-ack__head">{message.head}</div>
        <div className="pb-ack__body">{message.body}</div>
      </div>
    </div>
  );
}
