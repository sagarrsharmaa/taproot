/**
 * (a) The Taproot pipeline as an interactive SVG: diagnose above ground (probe → network →
 * adaptive selection → root causes), repair underground at the root (Conflict Lab → bridge →
 * transfer check → teach-back), with the two feedback loops. Desktop: a 4×2 "snake";
 * phones: a single column. Each stage is a button that opens its explanation below.
 */
import { useId, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { HEX, useWidth } from './chart';

interface Stage {
  id: string;
  lines: [string, string?];
  title: string;
  phase: 'diagnose' | 'repair';
  body: string;
  cite?: string;
  to?: string;
  toLabel?: string;
}

const STAGES: Stage[] = [
  {
    id: 'probe',
    lines: ['Three-tier', 'probe'],
    title: 'Three-tier probe',
    phase: 'diagnose',
    body: 'Every question asks for an answer, then the reason, then how sure you are. A right answer with a wrong reason is a false positive: a normal test marks it correct, and Taproot doesn’t.',
    cite: 'Treagust 1988 (two-tier) · Caleon & Subramaniam 2010 (three-tier)',
    to: '/diagnose',
    toLabel: 'Try a diagnosis',
  },
  {
    id: 'network',
    lines: ['Bayesian', 'network'],
    title: 'Bayesian network over the knowledge graph',
    phase: 'diagnose',
    body: 'Hidden variables for every concept (mastered or not, gated by its prerequisites) and every misconception. Each answer updates all of them at once, by Gibbs sampling, entirely in your browser.',
    cite: 'Doignon & Falmagne 1985 · Corbett & Anderson 1994',
  },
  {
    id: 'adaptive',
    lines: ['Adaptive', 'questions'],
    title: 'Adaptive question selection',
    phase: 'diagnose',
    body: 'The next question is the one expected to teach the engine the most (expected information gain). It stops when nothing left is worth asking, typically after 8 to 12 questions.',
    cite: 'Lindley 1956',
  },
  {
    id: 'roots',
    lines: ['Root-cause', 'ranking'],
    title: 'Root-cause ranking',
    phase: 'diagnose',
    body: 'Causes are ranked by probability × how many later concepts they block: “fixing this unlocks 4 concepts”. A foundational root outranks a slightly likelier leaf-level slip.',
    to: '/sessions',
    toLabel: 'See a sample report',
  },
  {
    id: 'lab',
    lines: ['Conflict Lab', '(P → O → E)'],
    title: 'Conflict Lab: Predict → Observe → Explain',
    phase: 'repair',
    body: 'An interactive simulation where the learner commits to a prediction, then watches the old idea meet evidence it can’t explain. Conceptual change starts with dissatisfaction, not a lecture.',
    cite: 'Posner et al. 1982 · White & Gunstone 1992',
    to: '/labs',
    toLabel: 'Open the labs',
  },
  {
    id: 'bridge',
    lines: ['Bridging', 'analogy'],
    title: 'Bridging analogy',
    phase: 'repair',
    body: 'Start from an intuition the learner already trusts, such as a spring pushing back on your hand, and step toward the target case, such as a table pushing up on a book.',
    cite: 'Clement 1993',
  },
  {
    id: 'transfer',
    lines: ['Transfer', 'check'],
    title: 'Transfer check',
    phase: 'repair',
    body: 'Fresh three-tier questions in a new context. Did the repair hold, or did it only work for the lab? The answers flow back into the network as new evidence.',
  },
  {
    id: 'teach',
    lines: ['Teach-back', 'to Sprout'],
    title: 'Teach-back to Sprout',
    phase: 'repair',
    body: 'The learner explains the idea to Sprout, a curious novice who still holds the misconception. Sprout grows as each key idea is covered. Explaining it is how the idea takes root.',
    cite: 'Chase et al. 2009',
  },
];

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export default function PipelineDiagram() {
  const [wrapRef, width] = useWidth<HTMLDivElement>(900);
  const [active, setActive] = useState(0);
  const uid = useId().replace(/:/g, '');
  const vertical = width < 700;

  // ---- layout
  let H: number;
  let boxes: Box[];
  let soilTop: number;
  if (!vertical) {
    const padX = 16;
    const colW = (width - padX * 2) / 4;
    const w = Math.min(176, colW - 30);
    const h = 66;
    const row1 = 70;
    const row2 = 250;
    H = 350;
    soilTop = 172;
    boxes = STAGES.map((_, i) => {
      const col = i < 4 ? i : 7 - i;
      const cx = padX + colW * col + colW / 2;
      return { x: cx - w / 2, y: i < 4 ? row1 : row2, w, h };
    });
  } else {
    const w = Math.min(260, width - 96);
    const h = 54;
    const gap = 30;
    const top = 40;
    const cx = width / 2;
    boxes = STAGES.map((_, i) => ({ x: cx - w / 2, y: top + i * (h + gap) + (i >= 4 ? 64 : 0), w, h }));
    soilTop = boxes[4].y - 58;
    H = boxes[7].y + h + 30;
  }

  const c = (b: Box) => ({ x: b.x + b.w / 2, y: b.y + b.h / 2 });

  // ---- connectors (forward flow)
  const flow: string[] = [];
  for (let i = 0; i < 7; i++) {
    const a = boxes[i];
    const b = boxes[i + 1];
    if (vertical) {
      flow.push(`M${c(a).x} ${a.y + a.h} L${c(b).x} ${b.y - 6}`);
    } else if (i === 3) {
      // Down from the 4th stage into the soil.
      flow.push(`M${c(a).x} ${a.y + a.h} C${c(a).x} ${a.y + a.h + 50} ${c(b).x} ${b.y - 50} ${c(b).x} ${b.y - 6}`);
    } else if (i < 3) {
      flow.push(`M${a.x + a.w} ${c(a).y} L${b.x - 6} ${c(b).y}`);
    } else {
      flow.push(`M${a.x} ${c(a).y} L${b.x + b.w + 6} ${c(b).y}`);
    }
  }

  // ---- feedback loops
  let loopAdaptive: string;
  let loopEvidence: string;
  let labelAdaptive: { x: number; y: number; anchor: 'middle' | 'start' | 'end'; rotate?: number };
  let labelEvidence: { x: number; y: number; anchor: 'middle' | 'start' | 'end'; rotate?: number };
  if (!vertical) {
    const b0 = boxes[0];
    const b2 = boxes[2];
    const top = b0.y - 34;
    loopAdaptive = `M${c(b2).x} ${b2.y} C${c(b2).x} ${top} ${c(b0).x} ${top} ${c(b0).x} ${b0.y - 6}`;
    labelAdaptive = { x: (c(b0).x + c(b2).x) / 2, y: top + 2, anchor: 'middle' };
    const b6 = boxes[6];
    const b1 = boxes[1];
    loopEvidence = `M${c(b6).x} ${b6.y} L${c(b1).x} ${b1.y + b1.h + 6}`;
    labelEvidence = { x: c(b1).x + 8, y: (b1.y + b1.h + b6.y) / 2 + 22, anchor: 'start' };
  } else {
    const b0 = boxes[0];
    const b2 = boxes[2];
    const rx = b0.x + b0.w + 26;
    loopAdaptive = `M${b2.x + b2.w} ${c(b2).y} C${rx + 8} ${c(b2).y} ${rx + 8} ${c(b0).y} ${b0.x + b0.w + 6} ${c(b0).y}`;
    labelAdaptive = { x: rx + 16, y: (c(b0).y + c(b2).y) / 2, anchor: 'middle', rotate: 90 };
    const b6 = boxes[6];
    const b1 = boxes[1];
    const lx = b1.x - 26;
    loopEvidence = `M${b6.x} ${c(b6).y} C${lx - 8} ${c(b6).y} ${lx - 8} ${c(b1).y} ${b1.x - 6} ${c(b1).y}`;
    labelEvidence = { x: lx - 16, y: (c(b1).y + soilTop) / 2, anchor: 'middle', rotate: -90 };
  }

  const onKey = (e: KeyboardEvent<SVGGElement>, i: number) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      setActive(i);
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      focusStage((i + 1) % STAGES.length);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      focusStage((i + STAGES.length - 1) % STAGES.length);
    }
  };
  const focusStage = (i: number) => {
    setActive(i);
    document.getElementById(`${uid}-st-${i}`)?.focus();
  };

  const st = STAGES[active];

  return (
    <div className="ev-pipe">
      <div ref={wrapRef} className="ev-pipe__plot">
        <svg width={width} height={H} viewBox={`0 0 ${width} ${H}`} role="group" aria-label="The Taproot pipeline, eight stages. Select a stage to read about it." className="ev-pipe__svg">
          <defs>
            <marker id={`${uid}-arrow`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill={HEX.inkSoft} />
            </marker>
            <marker id={`${uid}-arrow-soil`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill={HEX.rootLight} />
            </marker>
            <marker id={`${uid}-arrow-loop`} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill={HEX.leaf} />
            </marker>
            <linearGradient id={`${uid}-soil`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={HEX.soil2} />
              <stop offset="1" stopColor={HEX.soil} />
            </linearGradient>
          </defs>

          {/* Soil band with a grassy, wavy top edge */}
          <clipPath id={`${uid}-soilclip`}>
            <rect x={0} y={soilTop - 12} width={width} height={H - soilTop + 12} rx={18} />
          </clipPath>
          <g clipPath={`url(#${uid}-soilclip)`}>
            <path
              d={`M0 ${soilTop + 8} Q ${width * 0.25} ${soilTop - 8} ${width * 0.5} ${soilTop + 4} T ${width} ${soilTop + 2} L ${width} ${H} L 0 ${H} Z`}
              fill={`url(#${uid}-soil)`}
            />
            <path
              d={`M0 ${soilTop + 8} Q ${width * 0.25} ${soilTop - 8} ${width * 0.5} ${soilTop + 4} T ${width} ${soilTop + 2}`}
              fill="none"
              stroke={HEX.leaf}
              strokeWidth={3}
              strokeLinecap="round"
            />
          </g>

          {/* Phase labels */}
          <text x={vertical ? boxes[0].x : 16} y={22} className="ev-pipe__phase">
            {vertical ? 'DIAGNOSE' : 'DIAGNOSE · find the root'}
          </text>
          <text x={vertical ? boxes[0].x : 16} y={soilTop + 30} className="ev-pipe__phase ev-pipe__phase--soil">
            {vertical ? 'REPAIR' : 'REPAIR · regrow understanding'}
          </text>

          {/* Flow connectors */}
          {flow.map((d, i) => (
            <path
              key={i}
              d={d}
              className={`ev-pipe__flow ${i >= 4 ? 'is-soil' : ''}`}
              stroke={i >= 4 ? HEX.rootLight : HEX.inkSoft}
              markerEnd={`url(#${uid}-${i >= 4 ? 'arrow-soil' : 'arrow'})`}
            />
          ))}

          {/* Loops */}
          <path d={loopAdaptive} className="ev-pipe__loop" stroke={HEX.leaf} markerEnd={`url(#${uid}-arrow-loop)`} />
          <text
            transform={`translate(${labelAdaptive.x} ${labelAdaptive.y})${labelAdaptive.rotate ? ` rotate(${labelAdaptive.rotate})` : ''}`}
            textAnchor={labelAdaptive.anchor}
            dominantBaseline={vertical ? 'middle' : undefined}
            className="ev-pipe__looplabel ck-halo"
          >
            repeat until confident
          </text>
          <path d={loopEvidence} className="ev-pipe__loop" stroke={HEX.leaf} markerEnd={`url(#${uid}-arrow-loop)`} />
          <text
            transform={`translate(${labelEvidence.x} ${labelEvidence.y})${labelEvidence.rotate ? ` rotate(${labelEvidence.rotate})` : ''}`}
            textAnchor={labelEvidence.anchor}
            dominantBaseline={vertical ? 'middle' : undefined}
            className={`ev-pipe__looplabel ${vertical ? 'ck-halo' : 'ev-pipe__looplabel--soil'}`}
          >
            new evidence updates the network
          </text>

          {/* Stages */}
          {STAGES.map((s, i) => {
            const b = boxes[i];
            const soil = s.phase === 'repair';
            const on = i === active;
            const two = !!s.lines[1];
            return (
              <g
                key={s.id}
                id={`${uid}-st-${i}`}
                role="button"
                tabIndex={0}
                aria-pressed={on}
                aria-controls={`${uid}-detail`}
                aria-label={`Stage ${i + 1}: ${s.title}`}
                className={`ev-pipe__stage ${on ? 'is-on' : ''} ${soil ? 'is-soil' : ''}`}
                onClick={() => setActive(i)}
                onKeyDown={(e) => onKey(e, i)}
              >
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={14} className="ev-pipe__box" />
                <circle cx={b.x + 22} cy={b.y + b.h / 2} r={12} className="ev-pipe__num" />
                <text x={b.x + 22} y={b.y + b.h / 2 + 4.5} textAnchor="middle" className="ev-pipe__numtext">
                  {i + 1}
                </text>
                <text x={b.x + 42} y={b.y + b.h / 2 + (two ? -3 : 5)} className="ev-pipe__title">
                  {s.lines[0]}
                </text>
                {two && (
                  <text x={b.x + 42} y={b.y + b.h / 2 + 14} className="ev-pipe__title ev-pipe__title--2">
                    {s.lines[1]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      <div id={`${uid}-detail`} className={`ev-pipe__detail ${st.phase === 'repair' ? 'is-soil' : ''}`} aria-live="polite">
        <div className="ev-pipe__detail-num" aria-hidden="true">
          {active + 1}
        </div>
        <div>
          <div className="ev-pipe__detail-phase">{st.phase === 'diagnose' ? 'Diagnose' : 'Repair'} · stage {active + 1} of 8</div>
          <h3 className="ev-pipe__detail-title">{st.title}</h3>
          <p>{st.body}</p>
          <div className="ev-pipe__detail-foot">
            {st.cite && <span className="ev-pipe__cite">{st.cite}</span>}
            {st.to && (
              <Link to={st.to} className="ev-pipe__try">
                {st.toLabel} →
              </Link>
            )}
          </div>
        </div>
        <div className="ev-pipe__nav">
          <button type="button" className="ev-pipe__navbtn" onClick={() => setActive((active + 7) % 8)} aria-label="Previous stage">
            ←
          </button>
          <button type="button" className="ev-pipe__navbtn" onClick={() => setActive((active + 1) % 8)} aria-label="Next stage">
            →
          </button>
        </div>
      </div>
    </div>
  );
}
