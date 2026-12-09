/**
 * lab.phys.collision — confronts phys.mc.bigger-pushes-harder.
 * A truck and a car with identical spring bumpers (force sensors). The collision is integrated
 * with a single spring contact force applied to both bodies (see simulateCollision), then played
 * back in slow motion with live force–time and acceleration–time graphs.
 */
import { useId, useMemo, useRef, useState } from 'react';
import type { LabDefinition, SimulationProps } from '../types';
import { PredictVeil, SimButton, SimControls, SimSlider, SimStage, useAnimationFrame } from '../shared/SimKit';
import { Arrow, HaloText, Legend, LiveNote, PAL, PaChart, clamp, fmt, fmtInt, niceCeil, niceTicks, smoothstep, useElementWidth, useOnce, useReducedMotion, type ChartSeries } from './a-kit';
import { CRASH, G, carLength, crashSampleAt, crashStart, simulateCollision, truckLength, type CrashParams, type CrashResult, type CrashSample } from './a-models';

const TRUCK = PAL.physics;
const CAR = PAL.math;
const GHOST_LABEL = 'your prediction';
const FAST = 0.32;
const SLOW = 0.055;

const PRESETS: { id: string; label: string; p: CrashParams }[] = [
  { id: 'parked-car', label: 'Truck hits parked car', p: { mt: 9000, mc: 1200, vt: 12, vc: 0 } },
  { id: 'parked-truck', label: 'Car hits parked truck', p: { mt: 9000, mc: 1200, vt: 0, vc: 12 } },
  { id: 'head-on', label: 'Head-on', p: { mt: 9000, mc: 1200, vt: 10, vc: 10 } },
  { id: 'twins', label: 'Same mass', p: { mt: 1500, mc: 1500, vt: 10, vc: 0 } },
];
const DEFAULT = PRESETS[0].p;

const same = (a: CrashParams, b: CrashParams) => a.mt === b.mt && a.mc === b.mc && a.vt === b.vt && a.vc === b.vc;

function playbackScale(r: CrashResult, t: number): number {
  const s = crashSampleAt(r, t);
  if (r.tSeparate !== undefined && t >= r.tSeparate) return SLOW + (FAST - SLOW) * smoothstep(0, 0.14, t - r.tSeparate);
  const gap = -(s.xt - s.xc + 2 * CRASH.bumper);
  if (gap <= 0) return SLOW;
  const closing = Math.max(0.5, s.vt - s.vc);
  return SLOW + (FAST - SLOW) * smoothstep(0.012, 0.13, gap / closing);
}

function CollisionSim({ mode, onObserved, predictionId }: SimulationProps) {
  const predict = mode === 'predict';
  const reduced = useReducedMotion();
  const observed = useOnce(onObserved);
  const uid = useId().replace(/:/g, '');
  const [sceneRef, W] = useElementWidth<HTMLDivElement>(760);
  const [p, setP] = useState<CrashParams>(DEFAULT);
  const [result, setResult] = useState<CrashResult | null>(null);
  const [running, setRunning] = useState(false);
  const [scrubMs, setScrubMs] = useState<number | null>(null);
  const [mirror, setMirror] = useState(false);
  const [note, setNote] = useState('');
  const [, setTick] = useState(0);
  const tSim = useRef(0);
  const separatedSaid = useRef(false);

  const params = result?.params ?? p;
  const canCrash = !predict && !running && p.vt + p.vc > 0;

  const crash = () => {
    if (!canCrash) return;
    const r = simulateCollision(p);
    tSim.current = 0;
    separatedSaid.current = false;
    setScrubMs(null);
    setMirror(false);
    setResult(r);
    setRunning(true);
    setNote(
      p.vc === 0
        ? `The ${fmtInt(p.mt)} kilogram truck rolls at ${p.vt} metres per second toward the parked car.`
        : p.vt === 0
          ? `The ${fmtInt(p.mc)} kilogram car drives at ${p.vc} metres per second toward the parked truck.`
          : `Truck and car drive toward each other at ${p.vt} and ${p.vc} metres per second.`,
    );
  };

  const reset = () => {
    setRunning(false);
    setResult(null);
    setScrubMs(null);
    setMirror(false);
    tSim.current = 0;
    setNote('Vehicles back at their starting marks.');
  };

  const update = (patch: Partial<CrashParams>) => {
    if (result && !running) setResult(null);
    setP((prev) => ({ ...prev, ...patch }));
  };

  useAnimationFrame(running, (dt) => {
    const r = result;
    if (!r) return;
    tSim.current = Math.min(r.duration, tSim.current + dt * playbackScale(r, tSim.current));
    if (r.tSeparate !== undefined && tSim.current >= r.tSeparate && !separatedSaid.current) {
      separatedSaid.current = true;
      observed();
      setNote(
        `Contact lasted ${fmt((r.tSeparate - (r.tContact ?? 0)) * 1000, 0)} milliseconds. Peak force on the car: ${fmtInt(r.peakF / 1000)} kilonewtons. Peak force on the truck: ${fmtInt(r.peakF / 1000)} kilonewtons — identical. ${
          r.params.mt === r.params.mc
            ? `With equal masses the jolts match too: ${fmt(r.peakAc / G, 1)} g each.`
            : r.params.mc < r.params.mt
              ? `But the car's peak acceleration was ${fmt(r.peakAc / G, 1)} g and the truck's only ${fmt(r.peakAt / G, 1)} g.`
              : `But the truck's peak acceleration was ${fmt(r.peakAt / G, 1)} g and the heavier car's only ${fmt(r.peakAc / G, 1)} g.`
        }`,
      );
    }
    if (tSim.current >= r.duration - 1e-9) setRunning(false);
    setTick((t) => t + 1);
  });

  /* ── time & current sample ── */
  const tC = result?.tContact;
  const tS = result?.tSeparate;
  const done = !!result && !running;
  const tDisp = result && tC !== undefined && done && scrubMs !== null ? tC + scrubMs / 1000 : tSim.current;
  const start = crashStart(params);
  const smp: CrashSample = result
    ? crashSampleAt(result, tDisp)
    : { t: 0, xt: start.xt, xc: start.xc, vt: params.vt, vc: -params.vc, F: 0, s: 0, headT: 0, headC: 0 };
  const inContact = smp.s > 0 && smp.F > 0;
  const peakRef = result?.peakF || 1;
  const scaleNow = result && running ? playbackScale(result, tSim.current) : 1;

  /* ── graph data ── */
  const graph = useMemo(() => {
    if (!result || tC === undefined || tS === undefined) return null;
    const lo = tC - 0.015;
    const hi = tS + 0.025;
    const pts = result.samples.filter((s) => s.t >= lo - 1e-9 && s.t <= hi + 1e-9);
    return { lo, hi, pts, msMin: -15, msMax: (hi - tC) * 1000 };
  }, [result, tC, tS]);
  const shown = graph ? graph.pts.filter((s) => s.t <= tDisp + 1e-9) : [];
  const ms = (t: number) => (t - (tC ?? 0)) * 1000;
  const fCar: [number, number][] = shown.map((s) => [ms(s.t), s.F / 1000]);
  const fTruck: [number, number][] = shown.map((s) => [ms(s.t), -s.F / 1000]);
  const aCar: [number, number][] = shown.map((s) => [ms(s.t), s.F / params.mc / G]);
  const aTruck: [number, number][] = shown.map((s) => [ms(s.t), -s.F / params.mt / G]);
  const ghostTruck: [number, number][] | null =
    predictionId === 'truck-harder'
      ? shown.map((s) => [ms(s.t), (-s.F / 1000) * (params.mc / params.mt)])
      : predictionId === 'no-pushback'
        ? shown.map((s) => [ms(s.t), 0])
        : predictionId === 'equal'
          ? fTruck
          : null;
  const fMax = niceCeil(((result?.peakF ?? 250_000) / 1000) * 1.1);
  const aMax = niceCeil((result ? result.peakAc / G : 25) * 1.1);
  const xMax = graph?.msMax ?? 200;
  const cursorMs = done && scrubMs !== null ? scrubMs : undefined;

  /* ── scene geometry ── */
  // Narrow screens zoom in (the truck's tail may start just off-frame and roll in).
  const viewL = W >= 640 ? -21 : W >= 480 ? -17 : -12.5;
  const viewR = W >= 640 ? 17 : W >= 480 ? 13 : 9.5;
  const sc = W / (viewR - viewL);
  const insetW = Math.min(W - 16, 460);
  const insetH = W < 480 ? 112 : 118;
  const H = Math.round(insetH + (W < 480 ? 34 : 22) + 3.7 * sc + 34);
  const roadY = H - 30;
  // If the car is flung toward the right edge, pan just enough to keep it in frame (truck front stays visible).
  const Lc0 = carLength(params.mc);
  const pan = clamp(smp.xc + Lc0 + 0.6 - viewR, 0, Math.max(0, smp.xt + CRASH.bumper - viewL - 3));
  const X = (m: number) => (m - viewL - pan) * sc;
  const Y = (h: number) => roadY - h * sc;
  const Lt = truckLength(params.mt);
  const Lc = Lc0;
  const start0 = crashStart(params);
  const truckPlate = smp.xt + CRASH.bumper - smp.s / 2;
  const carPlate = smp.xc - CRASH.bumper + smp.s / 2;
  const contactX = inContact ? truckPlate : (truckPlate + carPlate) / 2;
  const afterCrash = tS !== undefined && tDisp >= tS;

  const sceneLabel = `Side view of a ${fmtInt(params.mt)} kilogram truck and a ${fmtInt(params.mc)} kilogram car with spring bumpers. ${inContact ? `Bumpers in contact; each sensor reads ${fmtInt(smp.F / 1000)} kilonewtons.` : 'Bumpers not touching.'}`;

  const predictedText = (v: number) => (predict ? '?' : `${fmtInt(v / 1000)} kN`);

  return (
    <div className="pa-lab">
      <SimStage
        caption={
          <span className="pa-caption">
            <span className="pa-caption__item">
              <svg width="26" height="12" aria-hidden="true">
                <Arrow x1={2} y1={6} x2={24} y2={6} color={CAR} width={5} />
              </svg>
              force on the car (from the truck)
            </span>
            <span className="pa-caption__item">
              <svg width="26" height="12" aria-hidden="true">
                <Arrow x1={24} y1={6} x2={2} y2={6} color={TRUCK} width={5} />
              </svg>
              force on the truck (from the car)
            </span>
          </span>
        }
      >
        <div ref={sceneRef} className="pa-scene">
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={sceneLabel}>
            <defs>
              <clipPath id={`${uid}-inset`}>
                <rect x={(W - insetW) / 2} y={10} width={insetW} height={insetH} rx={12} />
              </clipPath>
            </defs>
            {/* backdrop grid (1 m) */}
            {Array.from({ length: Math.ceil(viewR - viewL) + 2 }, (_, i) => Math.ceil(viewL + pan) + i).map((m) => (
              <line key={m} x1={X(m)} x2={X(m)} y1={0} y2={roadY} stroke={PAL.line} strokeWidth={m % 5 === 0 ? 1.3 : 0.7} opacity={0.7} />
            ))}
            {Array.from({ length: Math.floor((roadY - 4) / sc) }, (_, i) => roadY - (i + 1) * sc).map((y, i) => (
              <line key={`h${i}`} x1={0} x2={W} y1={y} y2={y} stroke={PAL.line} strokeWidth={0.7} opacity={0.7} />
            ))}
            {/* road */}
            <rect x={0} y={roadY} width={W} height={H - roadY} fill={PAL.ink} opacity={0.9} />
            <line x1={0} x2={W} y1={roadY + 0.5} y2={roadY + 0.5} stroke={PAL.inkSoft} strokeWidth={1} />
            {Array.from({ length: Math.ceil((viewR - viewL) / 3) + 2 }, (_, i) => Math.floor((viewL + pan) / 3) * 3 + i * 3).map((m) => (
              <rect key={m} x={X(m)} y={roadY + (H - roadY) / 2 - 1.5} width={1.4 * sc} height={3} fill={PAL.paper} opacity={0.5} rx={1} />
            ))}
            {[start0.xt + CRASH.bumper, start0.xc - CRASH.bumper].map((m, i) => (
              <line key={i} x1={X(m)} x2={X(m)} y1={roadY} y2={roadY + 6} stroke={PAL.fragile} strokeWidth={2} />
            ))}
            {running && scaleNow < 0.9 && (
              <text x={10} y={H - 9} fontSize={10.5} fontWeight={700} letterSpacing="0.08em" fill={PAL.paper} fontFamily="var(--font-body)">
                {`◷ SLOW MOTION · ${Math.round(1 / scaleNow)}× SLOWER`}
              </text>
            )}

            {/* vehicles */}
            <Truck X={X} Y={Y} sc={sc} xf={smp.xt} L={Lt} mt={params.mt} head={smp.headT} roll={smp.xt - start0.xt} />
            <Car X={X} Y={Y} sc={sc} xf={smp.xc} L={Lc} mc={params.mc} head={smp.headC} roll={smp.xc - start0.xc} showMass={W >= 420} />
            <Bumper X={X} Y={Y} sc={sc} from={smp.xt} to={truckPlate} color={TRUCK} />
            <Bumper X={X} Y={Y} sc={sc} from={smp.xc} to={carPlate} color={CAR} />

            {/* impact flash */}
            {inContact && !reduced && (
              <g opacity={0.75 * (smp.F / peakRef)}>
                {Array.from({ length: 8 }, (_, k) => {
                  const a = (k / 8) * Math.PI * 2 + 0.2;
                  const r0 = 0.6 * sc;
                  const r1 = (0.6 + 0.9 * (smp.F / peakRef)) * sc;
                  return (
                    <line
                      key={k}
                      x1={X(contactX) + Math.cos(a) * r0}
                      y1={Y(0.75) + Math.sin(a) * r0}
                      x2={X(contactX) + Math.cos(a) * r1}
                      y2={Y(0.75) + Math.sin(a) * r1}
                      stroke={PAL.fragile}
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  );
                })}
              </g>
            )}
            {/* post-crash jolts */}
            {afterCrash && result && (
              <>
                <HaloText
                  x={X(smp.xt - Lt / 2 - 1.1)}
                  y={W >= 480 ? Y(0.9 + truckBoxH(params.mt) * 0.36) : Y(0.9 + truckBoxH(params.mt)) - 5}
                  size={W >= 480 ? 11.5 : 10}
                  color={TRUCK}
                >
                  {W >= 480 ? `peak jolt ${fmt(result.peakAt / G, 1)} g` : `${fmt(result.peakAt / G, 1)} g`}
                </HaloText>
                <HaloText x={clamp(X(smp.xc + Lc / 2), 70, W - 70)} y={Y(1.48) - (W >= 420 ? 24 : 8)} size={11.5} color={PAL.red}>
                  {W >= 480 ? `peak jolt ${fmt(result.peakAc / G, 1)} g` : `${fmt(result.peakAc / G, 1)} g`}
                </HaloText>
              </>
            )}

            {/* sensor close-up */}
            <Inset
              x={(W - insetW) / 2}
              y={10}
              w={insetW}
              h={insetH}
              clipId={`${uid}-inset`}
              sample={smp}
              truckPlate={truckPlate}
              carPlate={carPlate}
              center={contactX}
              peakRef={peakRef}
              hidden={predict}
              peak={afterCrash && result ? result.peakF : undefined}
            />
          </svg>
        </div>
        {predict && (
          <div className="pa-veil-low">
            <PredictVeil />
          </div>
        )}
      </SimStage>

      <SimControls>
        <div className="pa-btnrow">
          <SimButton primary onClick={crash} disabled={!canCrash} title={predict ? 'Make your prediction first' : p.vt + p.vc === 0 ? 'Give at least one vehicle some speed' : 'Run the crash'}>
            {result && !running ? 'Crash again' : 'Crash'}
          </SimButton>
          <SimButton onClick={reset} disabled={predict || !result}>
            Reset
          </SimButton>
          {!predict && (
            <button
              type="button"
              className="sk-btn"
              aria-pressed={mirror}
              onClick={() => setMirror((m) => !m)}
              disabled={!result || tC === undefined || tDisp < tC}
              title="Flip the truck’s force curve over to compare it with the car’s"
            >
              {mirror ? 'Unflip' : 'Mirror'} the truck’s curve
            </button>
          )}
        </div>
        <div className="pa-presets" role="group" aria-label="Scenarios">
          <span className="pa-presets__label">Try</span>
          {PRESETS.map((pr) => (
            <button
              key={pr.id}
              type="button"
              className="pa-chip"
              aria-pressed={same(p, pr.p)}
              onClick={() => update(pr.p)}
              disabled={predict || running}
            >
              {pr.label}
            </button>
          ))}
        </div>
      </SimControls>
      <SimControls>
        <SimSlider label="Truck mass" value={p.mt} min={1000} max={20000} step={500} onChange={(v) => update({ mt: v })} format={(v) => `${fmtInt(v)} kg`} disabled={predict || running} />
        <SimSlider label="Truck speed →" value={p.vt} min={0} max={20} step={1} onChange={(v) => update({ vt: v })} format={(v) => `${v} m/s`} disabled={predict || running} />
        <SimSlider label="Car mass" value={p.mc} min={600} max={2500} step={100} onChange={(v) => update({ mc: v })} format={(v) => `${fmtInt(v)} kg`} disabled={predict || running} />
        <SimSlider label="Car speed ←" value={p.vc} min={0} max={15} step={1} onChange={(v) => update({ vc: v })} format={(v) => (v === 0 ? 'parked' : `${v} m/s`)} disabled={predict || running} />
      </SimControls>
      {!predict && p.vt + p.vc === 0 && <p className="pa-finding">Give at least one vehicle some speed to make them collide.</p>}

      <div className="pa-panel pa-panel--even">
        <div className="pa-card">
          <div className="pa-card__head">
            <h4 className="pa-card__title">Forces during the crash</h4>
            <span className="pa-card__sub">bumper sensors · 0 ms = first touch</span>
          </div>
          <PaChart
            ariaLabel={
              result
                ? `Force against time. Force on the car peaks at plus ${fmtInt(result.peakF / 1000)} kilonewtons; force on the truck peaks at minus ${fmtInt(result.peakF / 1000)} kilonewtons. The curves are mirror images.`
                : 'Force against time — no data yet.'
            }
            height={W < 420 ? 180 : 210}
            x={{ min: -15, max: xMax, label: 'time (ms)', format: (v) => String(Math.round(v)) }}
            y={{ min: -fMax, max: fMax, label: 'force (kN)', ticks: niceTicks(-fMax, fMax, 4), format: (v) => (v > 0 ? `+${v}` : String(v)) }}
            series={[
              ...(ghostTruck ? [{ id: 'ghost', points: ghostTruck, color: PAL.inkSoft, width: 2.2, dash: '6 5', endLabel: shown.length > 2 && W >= 420 ? GHOST_LABEL : undefined } as ChartSeries] : []),
              { id: 'car', points: fCar, color: CAR, width: 3 },
            ]}
            cursorX={cursorMs}
            empty={predict ? 'Which curve will be bigger?' : 'Sensor readings appear here when the bumpers touch.'}
            overlay={(sx, sy) => {
              const y0 = sy(0);
              return fTruck.length > 1 ? (
                <g
                  className="pa-mirror"
                  style={{ transform: mirror ? `translateY(${2 * y0}px) scaleY(-1)` : 'translateY(0px) scaleY(1)' }}
                >
                  <polyline
                    points={fTruck.map(([a, b]) => `${sx(a).toFixed(1)},${sy(b).toFixed(1)}`).join(' ')}
                    fill="none"
                    stroke={TRUCK}
                    strokeWidth={mirror ? 2.2 : 3}
                    strokeDasharray={mirror ? '7 4' : undefined}
                    strokeLinejoin="round"
                  />
                </g>
              ) : null;
            }}
          />
          <Legend
            items={[
              { label: 'on the car (+, pushed →)', color: CAR },
              { label: 'on the truck (−, pushed ←)', color: TRUCK, dash: mirror },
              ...(ghostTruck ? [{ label: `${GHOST_LABEL} (truck)`, color: PAL.inkSoft, dash: true }] : []),
            ]}
          />
        </div>
        <div className="pa-card">
          <div className="pa-card__head">
            <h4 className="pa-card__title">Accelerations</h4>
            <span className="pa-card__sub">a = F ÷ m, in g (1 g = 9.8 m/s²)</span>
          </div>
          <PaChart
            ariaLabel={result ? `Acceleration against time. The car's peaks at ${fmt(result.peakAc / G, 1)} g, the truck's at ${fmt(result.peakAt / G, 1)} g.` : 'Acceleration against time — no data yet.'}
            height={W < 420 ? 180 : 210}
            x={{ min: -15, max: xMax, label: 'time (ms)', format: (v) => String(Math.round(v)) }}
            y={{ min: -aMax, max: aMax, label: 'acceleration (g)', ticks: niceTicks(-aMax, aMax, 4), format: (v) => (v > 0 ? `+${v}` : String(v)) }}
            series={[
              { id: 'acar', points: aCar, color: CAR, width: 3 },
              { id: 'atruck', points: aTruck, color: TRUCK, width: 3 },
            ]}
            cursorX={cursorMs}
            empty={predict ? 'Who gets the bigger jolt?' : 'Accelerations appear here during the crash.'}
          />
          <Legend
            items={[
              { label: 'car', color: CAR },
              { label: 'truck', color: TRUCK },
            ]}
          />
        </div>
      </div>

      {done && result && tC !== undefined && tS !== undefined && (
        <div className="pa-card">
          <label className="pa-scrub">
            <span className="sk-slider__label">
              Scrub through the crash{' '}
              <b className="mono">{scrubMs === null ? '— drag to replay' : `${fmt(scrubMs, 1)} ms after first touch`}</b>
            </span>
            <input
              type="range"
              min={-15}
              max={Math.round((tS - tC) * 1000 + 25)}
              step={0.5}
              value={clamp(scrubMs ?? (tS - tC) * 1000 + 25, -15, (tS - tC) * 1000 + 25)}
              onChange={(e) => setScrubMs(Number(e.target.value))}
              aria-valuetext={`${fmt(scrubMs ?? 0, 1)} milliseconds after first touch: each sensor reads ${fmtInt(smp.F / 1000)} kilonewtons`}
            />
          </label>
          <p className="pa-finding">
            <b>At every instant the two sensors read the same force</b> — {fmtInt(result.peakF / 1000)} kN each at the peak.{' '}
            {params.mt === params.mc ? (
              <>Same force on equal masses, so the two accelerations match as well.</>
            ) : (
              <>
                Yet the {params.mc < params.mt ? 'car' : 'truck'}’s acceleration was{' '}
                <b>{fmt(Math.max(result.peakAc, result.peakAt) / Math.min(result.peakAc, result.peakAt), 1)}×</b> the {params.mc < params.mt ? 'truck' : 'car'}’s, because the{' '}
                {params.mc < params.mt ? 'truck' : 'car'} has {fmt(Math.max(params.mt, params.mc) / Math.min(params.mt, params.mc), 1)}× the mass. Same force, smaller mass, bigger jolt.
              </>
            )}
          </p>
        </div>
      )}

      <div className="pa-vehicles" aria-label="Readouts for each vehicle">
        <VehicleCard
          name="Truck"
          color={TRUCK}
          dir="←"
          force={predict ? '?' : predictedText(smp.F)}
          peakForce={result && afterCrash ? `${fmtInt(result.peakF / 1000)} kN` : undefined}
          mass={params.mt}
          accel={predict ? '?' : `${fmt(smp.F / params.mt / G, 1)} g`}
          peakAccel={result && afterCrash ? `${fmt(result.peakAt / G, 1)} g` : undefined}
          v={smp.vt}
          vBefore={params.vt}
          jolt={result ? result.peakAt / result.peakAc : 0}
          showJolt={afterCrash}
        />
        <VehicleCard
          name="Car"
          color={CAR}
          dir="→"
          force={predict ? '?' : predictedText(smp.F)}
          peakForce={result && afterCrash ? `${fmtInt(result.peakF / 1000)} kN` : undefined}
          mass={params.mc}
          accel={predict ? '?' : `${fmt(smp.F / params.mc / G, 1)} g`}
          peakAccel={result && afterCrash ? `${fmt(result.peakAc / G, 1)} g` : undefined}
          v={smp.vc}
          vBefore={-params.vc}
          jolt={result ? 1 : 0}
          showJolt={afterCrash}
        />
      </div>
      <LiveNote text={note} />
    </div>
  );
}

/* ───────── pieces ───────── */

function VehicleCard({
  name,
  color,
  dir,
  force,
  peakForce,
  mass,
  accel,
  peakAccel,
  v,
  vBefore,
  jolt,
  showJolt,
}: {
  name: string;
  color: string;
  dir: string;
  force: string;
  peakForce?: string;
  mass: number;
  accel: string;
  peakAccel?: string;
  v: number;
  vBefore: number;
  jolt: number;
  showJolt: boolean;
}) {
  const vel = (x: number) => (Math.abs(x) < 0.05 ? '0.0 m/s' : `${fmt(Math.abs(x), 1)} m/s ${x > 0 ? '→' : '←'}`);
  return (
    <div className="pa-veh" style={{ '--pa-veh': color } as React.CSSProperties}>
      <p className="pa-veh__name">
        {name}
        <span className="mono" style={{ fontSize: 'var(--fs-xs)', color: 'var(--muted)', whiteSpace: 'nowrap' }}>
          {fmtInt(mass)} kg
        </span>
      </p>
      <dl>
        <dt>Force on it</dt>
        <dd>
          {force} {force !== '?' && <span aria-hidden="true">{dir}</span>}
          {peakForce && (
            <>
              <br />
              <small>peak {peakForce}</small>
            </>
          )}
        </dd>
        <dt>Acceleration</dt>
        <dd>
          {accel}
          {peakAccel && (
            <>
              <br />
              <small>peak {peakAccel}</small>
            </>
          )}
        </dd>
        <dt>Velocity</dt>
        <dd>
          {vel(v)}
          {showJolt && (
            <>
              <br />
              <small>was {vel(vBefore)}</small>
            </>
          )}
        </dd>
      </dl>
      {showJolt && (
        <div className="pa-veh__jolt" role="img" aria-label={`Relative jolt: ${Math.round(jolt * 100)} percent of the bigger one`}>
          <span style={{ width: `${Math.max(3, jolt * 100)}%` }} />
        </div>
      )}
    </div>
  );
}

type Sx = (m: number) => number;

function Wheel({ cx, cy, r, roll }: { cx: number; cy: number; r: number; roll: number }) {
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${roll})`}>
      <circle r={r} fill={PAL.ink} />
      <circle r={r * 0.5} fill={PAL.lineStrong} />
      <line x1={-r * 0.5} x2={r * 0.5} y1={0} y2={0} stroke={PAL.inkSoft} strokeWidth={1.2} />
      <line y1={-r * 0.5} y2={r * 0.5} x1={0} x2={0} stroke={PAL.inkSoft} strokeWidth={1.2} />
    </g>
  );
}

function DummyHead({ X, Y, sc, x, h, head }: { X: Sx; Y: Sx; sc: number; x: number; h: number; head: number }) {
  const o = 0.33 * Math.tanh(head / 0.33);
  const r = Math.max(2.5, 0.2 * sc);
  const hx = X(x + o);
  const hy = Y(h);
  return (
    <g>
      <line x1={X(x)} y1={Y(h - 0.55)} x2={hx} y2={hy} stroke={PAL.fragile} strokeWidth={Math.max(2, r * 0.9)} strokeLinecap="round" />
      <circle cx={hx} cy={hy} r={r} fill={PAL.fragile} stroke={PAL.ink} strokeWidth={0.8} />
      <path d={`M${hx} ${hy - r} A${r} ${r} 0 0 1 ${hx + r} ${hy} L${hx} ${hy} Z M${hx} ${hy + r} A${r} ${r} 0 0 1 ${hx - r} ${hy} L${hx} ${hy} Z`} fill={PAL.ink} />
    </g>
  );
}

function Target({ cx, cy, r }: { cx: number; cy: number; r: number }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill={PAL.fragile} stroke={PAL.ink} strokeWidth={0.8} />
      <path d={`M${cx} ${cy - r} A${r} ${r} 0 0 1 ${cx + r} ${cy} L${cx} ${cy} Z M${cx} ${cy + r} A${r} ${r} 0 0 1 ${cx - r} ${cy} L${cx} ${cy} Z`} fill={PAL.ink} />
    </g>
  );
}

const truckBoxH = (mt: number) => 2.7 + (0.8 * (mt - 1000)) / 19000;

function Truck({ X, Y, sc, xf, L, mt, head, roll }: { X: Sx; Y: Sx; sc: number; xf: number; L: number; mt: number; head: number; roll: number }) {
  const boxH = truckBoxH(mt);
  const wr = 0.5;
  const axles = [xf - 1.15, xf - L + 1.25, ...(L > 7.8 ? [xf - L + 2.35] : [])];
  const rollDeg = ((roll / wr) * 180) / Math.PI;
  const cab = [
    [xf - 2.25, 0.85],
    [xf - 2.25, 2.75],
    [xf - 0.95, 2.75],
    [xf - 0.12, 1.8],
    [xf, 1.7],
    [xf, 0.85],
  ];
  const win = [
    [xf - 2.0, 1.78],
    [xf - 2.0, 2.5],
    [xf - 1.05, 2.5],
    [xf - 0.42, 1.78],
  ];
  const poly = (pts: number[][]) => pts.map(([a, b]) => `${X(a).toFixed(1)},${Y(b).toFixed(1)}`).join(' ');
  const fs = clamp(0.55 * sc, 9, 15);
  return (
    <g>
      <ellipse cx={X(xf - L / 2)} cy={Y(0) + 1} rx={(L / 2) * sc} ry={3} fill={PAL.soil} opacity={0.25} />
      <rect x={X(xf - L)} y={Y(0.95)} width={L * sc} height={0.45 * sc} fill={PAL.ink} rx={2} />
      <rect x={X(xf - L + 0.1)} y={Y(boxH + 0.9)} width={(L - 2.45) * sc} height={boxH * sc} fill={PAL.surface} stroke={PAL.inkSoft} strokeWidth={1.2} rx={Math.max(1.5, 0.12 * sc)} />
      <rect x={X(xf - L + 0.1)} y={Y(1.75)} width={(L - 2.45) * sc} height={Math.max(2, 0.28 * sc)} fill={TRUCK} opacity={0.9} />
      <text x={X(xf - L / 2 - 1.1)} y={Y(0.9 + boxH * 0.68)} fontSize={fs} fontWeight={700} textAnchor="middle" fill={PAL.ink} fontFamily="var(--font-mono)">
        {fmtInt(mt)} kg
      </text>
      <polygon points={poly(cab)} fill={TRUCK} stroke={PAL.forest} strokeWidth={1} strokeLinejoin="round" />
      <polygon points={poly(win)} fill={PAL.surface} opacity={0.88} />
      <DummyHead X={X} Y={Y} sc={sc} x={xf - 1.45} h={2.15} head={head} />
      <Target cx={X(xf - 1.65)} cy={Y(1.3)} r={Math.max(2.5, 0.22 * sc)} />
      <rect x={X(xf) - Math.max(2, 0.12 * sc)} y={Y(1.45)} width={Math.max(2, 0.12 * sc)} height={Math.max(2, 0.22 * sc)} fill={PAL.fragile} />
      {axles.map((a, i) => (
        <Wheel key={i} cx={X(a)} cy={Y(wr)} r={wr * sc} roll={rollDeg} />
      ))}
    </g>
  );
}

function Car({ X, Y, sc, xf, L, mc, head, roll, showMass }: { X: Sx; Y: Sx; sc: number; xf: number; L: number; mc: number; head: number; roll: number; showMass: boolean }) {
  const wr = 0.34;
  const rollDeg = ((roll / wr) * 180) / Math.PI;
  const P = (a: number, b: number) => `${X(a).toFixed(1)} ${Y(b).toFixed(1)}`;
  const body = `M${P(xf, 0.32)} L${P(xf, 0.78)} Q${P(xf + 0.05, 0.92)} ${P(xf + 0.35, 0.95)} L${P(xf + 1.15, 1.0)} L${P(xf + 1.7, 1.48)} L${P(xf + L - 1.25, 1.48)} L${P(xf + L - 0.55, 1.02)} L${P(xf + L - 0.05, 0.95)} Q${P(xf + L, 0.9)} ${P(xf + L, 0.75)} L${P(xf + L, 0.32)} Z`;
  const win = `M${P(xf + 1.32, 1.04)} L${P(xf + 1.75, 1.39)} L${P(xf + L - 1.3, 1.39)} L${P(xf + L - 0.8, 1.04)} Z`;
  const fs = clamp(0.55 * sc, 9, 14);
  return (
    <g>
      <ellipse cx={X(xf + L / 2)} cy={Y(0) + 1} rx={(L / 2) * sc} ry={2.5} fill={PAL.soil} opacity={0.25} />
      <path d={body} fill={CAR} stroke={PAL.soil} strokeWidth={1} strokeLinejoin="round" />
      <path d={win} fill={PAL.surface} opacity={0.88} />
      <line x1={X(xf + L / 2 + 0.15)} x2={X(xf + L / 2 + 0.15)} y1={Y(1.04)} y2={Y(1.39)} stroke={CAR} strokeWidth={Math.max(1.5, 0.08 * sc)} />
      <DummyHead X={X} Y={Y} sc={sc} x={xf + 2.0} h={1.2} head={head} />
      <Target cx={X(xf + L - 1.25)} cy={Y(0.62)} r={Math.max(2.2, 0.17 * sc)} />
      <rect x={X(xf)} y={Y(0.82)} width={Math.max(2, 0.1 * sc)} height={Math.max(2, 0.16 * sc)} fill={PAL.fragile} />
      {[xf + 0.85, xf + L - 0.85].map((a, i) => (
        <Wheel key={i} cx={X(a)} cy={Y(wr)} r={wr * sc} roll={rollDeg} />
      ))}
      {showMass && (
        <HaloText x={X(xf + L / 2)} y={Y(1.48) - 6} size={fs} color={PAL.ink} mono weight={700}>
          {fmtInt(mc)} kg
        </HaloText>
      )}
    </g>
  );
}

function coilPath(x0: number, x1: number, y: number, amp: number, n = 8) {
  const pts = [`${x0.toFixed(1)},${y.toFixed(1)}`];
  const lead = (x1 - x0) * 0.08;
  const a = x0 + lead;
  const b = x1 - lead;
  pts.push(`${a.toFixed(1)},${y.toFixed(1)}`);
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n;
    pts.push(`${(a + (b - a) * u).toFixed(1)},${(y + (i % 2 ? amp : -amp)).toFixed(1)}`);
  }
  pts.push(`${b.toFixed(1)},${y.toFixed(1)}`, `${x1.toFixed(1)},${y.toFixed(1)}`);
  return pts.join(' ');
}

/** A spring bumper from the vehicle front (`from`) to its plate (`to`), in world metres. */
function Bumper({ X, Y, sc, from, to, color }: { X: Sx; Y: Sx; sc: number; from: number; to: number; color: string }) {
  const y = Y(0.75);
  const amp = Math.max(2.5, 0.17 * sc);
  const plateW = Math.max(2.5, 0.12 * sc);
  const plateH = Math.max(10, 0.8 * sc);
  const dir = Math.sign(to - from) || 1;
  return (
    <g>
      <polyline points={coilPath(X(from), X(to) - dir * plateW * 0.5, y, amp)} fill="none" stroke={PAL.inkSoft} strokeWidth={Math.max(1.2, 0.07 * sc)} strokeLinejoin="round" />
      <rect x={dir > 0 ? X(to) - plateW : X(to)} y={y - plateH / 2} width={plateW} height={plateH} rx={1} fill={color} stroke={PAL.ink} strokeWidth={0.8} />
    </g>
  );
}

function Inset({
  x,
  y,
  w,
  h,
  clipId,
  sample,
  truckPlate,
  carPlate,
  center,
  peakRef,
  hidden,
  peak,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  clipId: string;
  sample: CrashSample;
  truckPlate: number;
  carPlate: number;
  center: number;
  peakRef: number;
  hidden: boolean;
  peak?: number;
}) {
  const zs = (w - 24) / 4.8;
  const IX = (m: number) => x + w / 2 + (m - center) * zs;
  const small = w < 380;
  const axisY = y + h - (small ? 17 : 24);
  const amp = small ? 6 : 8;
  const plateH = small ? 22 : 30;
  const blockH = small ? 26 : 38;
  const F = sample.F;
  const len = (F / peakRef) * w * 0.17;
  const val = (v: number) => (hidden ? '?' : `${fmtInt(v / 1000)} kN`);
  const big = w >= 380;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={12} fill={PAL.surface} stroke={PAL.lineStrong} strokeWidth={1.2} />
      <g clipPath={`url(#${clipId})`}>
        {/* truck front + spring + plate */}
        <rect x={IX(sample.xt) - 200} y={axisY - blockH / 2} width={200} height={blockH} fill={TRUCK} />
        <polyline points={coilPath(IX(sample.xt), IX(truckPlate) - 3, axisY, amp, 9)} fill="none" stroke={PAL.inkSoft} strokeWidth={2} strokeLinejoin="round" />
        <rect x={IX(truckPlate) - 6} y={axisY - plateH / 2} width={6} height={plateH} rx={1.5} fill={TRUCK} stroke={PAL.ink} strokeWidth={1} />
        {/* car front + spring + plate */}
        <rect x={IX(sample.xc)} y={axisY - blockH / 2} width={200} height={blockH} fill={CAR} />
        <polyline points={coilPath(IX(sample.xc), IX(carPlate) + 3, axisY, amp, 9)} fill="none" stroke={PAL.inkSoft} strokeWidth={2} strokeLinejoin="round" />
        <rect x={IX(carPlate)} y={axisY - plateH / 2} width={6} height={plateH} rx={1.5} fill={CAR} stroke={PAL.ink} strokeWidth={1} />
        {carPlate - truckPlate > 4.4 && (
          <text x={x + w / 2} y={axisY + 4} fontSize={10.5} textAnchor="middle" fill={PAL.muted} fontFamily="var(--font-body)">
            bumpers apart
          </text>
        )}
        {/* force arrows on each plate */}
        {F > 0 && (
          <>
            <Arrow x1={IX(carPlate) + 2} y1={axisY - plateH / 2 - 8} x2={IX(carPlate) + 2 + len} y2={axisY - plateH / 2 - 8} color={CAR} width={small ? 5 : 6} />
            <Arrow x1={IX(truckPlate) - 2} y1={axisY - plateH / 2 - 8} x2={IX(truckPlate) - 2 - len} y2={axisY - plateH / 2 - 8} color={TRUCK} width={small ? 5 : 6} />
          </>
        )}
      </g>
      <text x={x + 12} y={y + 17} fontSize={10} fontWeight={700} letterSpacing="0.08em" fill={PAL.muted} fontFamily="var(--font-body)">
        {big ? 'BUMPER FORCE SENSORS · CLOSE-UP' : 'FORCE SENSORS'}
      </text>
      <g fontFamily="var(--font-mono)">
        <text x={x + w * 0.27} y={y + (big ? 40 : 36)} fontSize={big ? 17 : 14} fontWeight={700} textAnchor="middle" fill={TRUCK}>
          {val(F)}
        </text>
        <text x={x + w * 0.27} y={y + (big ? 53 : 48)} fontSize={9.5} textAnchor="middle" fill={PAL.inkSoft} fontFamily="var(--font-body)">
          {peak !== undefined ? `on the truck · peak ${fmtInt(peak / 1000)}` : 'on the truck ←'}
        </text>
        <text x={x + w * 0.73} y={y + (big ? 40 : 36)} fontSize={big ? 17 : 14} fontWeight={700} textAnchor="middle" fill={CAR}>
          {val(F)}
        </text>
        <text x={x + w * 0.73} y={y + (big ? 53 : 48)} fontSize={9.5} textAnchor="middle" fill={PAL.inkSoft} fontFamily="var(--font-body)">
          {peak !== undefined ? `on the car · peak ${fmtInt(peak / 1000)}` : 'on the car →'}
        </text>
        <text x={x + w / 2} y={y + (big ? 41 : 37)} fontSize={big ? 20 : 16} fontWeight={700} textAnchor="middle" fill={hidden ? PAL.muted : PAL.leaf}>
          {hidden ? 'vs' : '='}
        </text>
      </g>
    </g>
  );
}

export const collisionLab: LabDefinition = {
  id: 'lab.phys.collision',
  domain: 'physics',
  title: 'Truck vs. car',
  tagline: 'In a crash, does the big truck push harder than the small car? Put force sensors on both and find out.',
  misconceptionIds: ['phys.mc.bigger-pushes-harder'],
  setup:
    'A 9,000 kg truck rolls toward a parked 1,200 kg car on a test track. Both carry **identical spring bumpers that work as force sensors**: the more a bumper is squashed, the harder it is pushing.',
  prediction: {
    prompt: 'While they are touching, how does the truck’s push on the car compare with the car’s push on the truck?',
    options: [
      { id: 'truck-harder', text: 'The truck pushes on the car much harder than the car pushes on the truck.', correct: false, misconceptionId: 'phys.mc.bigger-pushes-harder' },
      { id: 'equal', text: 'They push on each other equally hard — at every instant of the crash.', correct: true },
      { id: 'no-pushback', text: 'The parked car doesn’t push back at all — it just gets in the way.', correct: false, misconceptionId: 'phys.mc.passive-surfaces' },
    ],
  },
  observeInstructions:
    'Run the crash and watch both force sensors. Then change the masses and speeds — try a speeding car hitting a parked truck — and see if you can ever make one force bigger than the other.',
  reveal:
    'The two force curves are perfect mirror images: **the truck pushes on the car exactly as hard as the car pushes on the truck, at every instant** — forces always come in equal and opposite pairs (Newton’s third law). So why does the car come off worse? The same force acting on a much smaller mass produces a much bigger acceleration (**a = F/m**): the car’s velocity changes violently, while the truck barely feels a jolt.',
  explainPrompt: 'If the forces are equal, why do the car and its passengers come off so much worse than the truck?',
  Simulation: CollisionSim,
};
