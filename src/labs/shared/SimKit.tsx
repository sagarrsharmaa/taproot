/**
 * SimKit — shared building blocks for Conflict Lab simulations, so all labs look
 * and feel like one product. Labs may add their own CSS, but should use these
 * for the stage frame, controls, sliders and readouts.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import './simkit.css';

/** Framed stage for an SVG/canvas simulation. Use a viewBox-based <svg> child that scales to width. */
export function SimStage({ children, caption, dark = false }: { children: ReactNode; caption?: ReactNode; dark?: boolean }) {
  return (
    <div className={`sk-stage ${dark ? 'sk-stage--dark' : ''}`}>
      <div className="sk-stage__inner">{children}</div>
      {caption && <div className="sk-stage__caption">{caption}</div>}
    </div>
  );
}

/** Row of controls under the stage. */
export function SimControls({ children }: { children: ReactNode }) {
  return <div className="sk-controls">{children}</div>;
}

export function SimButton({
  children,
  onClick,
  disabled,
  primary,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  primary?: boolean;
  title?: string;
}) {
  return (
    <button type="button" className={`sk-btn ${primary ? 'sk-btn--primary' : ''}`} onClick={onClick} disabled={disabled} title={title}>
      {children}
    </button>
  );
}

export function SimSlider({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  format,
  disabled,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  disabled?: boolean;
}) {
  return (
    <label className="sk-slider">
      <span className="sk-slider__label">
        {label} <b className="mono">{format ? format(value) : value}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function SimToggle({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label?: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="sk-toggle" role="radiogroup" aria-label={label}>
      {label && <span className="sk-slider__label">{label}</span>}
      <div className="sk-toggle__opts">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            className={`sk-toggle__opt ${value === o.value ? 'is-on' : ''}`}
            onClick={() => onChange(o.value)}
            disabled={disabled}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Small numeric readout, e.g. <Readout label="speed" value="3.2 m/s" />. */
export function Readout({ label, value, color }: { label: string; value: ReactNode; color?: string }) {
  return (
    <div className="sk-readout" style={color ? { borderColor: color } : undefined}>
      <span className="sk-readout__label">{label}</span>
      <span className="sk-readout__value mono" style={color ? { color } : undefined}>
        {value}
      </span>
    </div>
  );
}

/** Banner inside the stage during predict mode, e.g. "Make your prediction first". */
export function PredictVeil({ children = 'Make your prediction first — then you can run the experiment.' }: { children?: ReactNode }) {
  return <div className="sk-veil">{children}</div>;
}

/**
 * requestAnimationFrame loop. `step(dtSeconds)` runs every frame while `running` is true.
 * dt is clamped to 1/30 s so tab-switching doesn't explode the physics.
 */
export function useAnimationFrame(running: boolean, step: (dt: number) => void) {
  const stepRef = useRef(step);
  stepRef.current = step;
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(1 / 30, (now - last) / 1000);
      last = now;
      stepRef.current(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [running]);
}

/** Deterministic PRNG (mulberry32) for reproducible stochastic sims. */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
