/**
 * Stepper — ordered progress indicator.
 *  variant "lab":   numbered circles + labels (Predict · Observe · Confront · Explain)
 *  variant "trail": slim journey trail for the whole repair (Test it · Bridge · Check · Teach)
 */
import { IconCheck } from './icons';
import './stepper.css';

export interface StepDef {
  id: string;
  label: string;
}

export default function Stepper({
  steps,
  current,
  label,
  variant = 'lab',
}: {
  steps: StepDef[];
  /** Index of the current step; steps before it are "done". Use steps.length for all done. */
  current: number;
  label: string;
  variant?: 'lab' | 'trail';
}) {
  const shown = Math.min(current, steps.length - 1);
  return (
    <nav className={`rpr-steps rpr-steps--${variant}`} aria-label={label}>
      <ol>
        {steps.map((s, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={s.id} className={`rpr-steps__item is-${state}`} aria-current={state === 'current' ? 'step' : undefined}>
              <span className="rpr-steps__dot" aria-hidden="true">
                {state === 'done' ? <IconCheck size={variant === 'lab' ? 15 : 11} strokeWidth={3} /> : variant === 'lab' ? i + 1 : null}
              </span>
              <span className="rpr-steps__label">
                {s.label}
                <span className="sr-only">{state === 'done' ? ' (done)' : state === 'current' ? ' (current step)' : ''}</span>
              </span>
            </li>
          );
        })}
      </ol>
      {variant === 'lab' && current < steps.length && (
        <p className="rpr-steps__mobile" aria-hidden="true">
          Step {shown + 1} of {steps.length} · <strong>{steps[shown].label}</strong>
        </p>
      )}
    </nav>
  );
}
