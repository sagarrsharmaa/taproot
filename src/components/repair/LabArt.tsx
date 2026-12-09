/**
 * LabArt — a small decorative header illustration for lab cards. The motif is picked from
 * the lab id (puck, cart, collision, drop, toss, curve, fraction bars, number line, scaling,
 * balance, tree, population) and varied deterministically, so no two cards look identical.
 */
import type { ReactNode } from 'react';
import { mulberry32 } from '../../labs/shared/SimKit';

const DOMAIN_HEX: Record<string, string> = { physics: '#2f6fdb', math: '#d9822b', biology: '#2a9d8f' };
const INK = '#1d2a22';
const PAPER = '#fffdf8';
const ROOT = '#c8924f';
const MIS = '#d1495b';

type Motif = 'slide' | 'cart' | 'collide' | 'drop' | 'arc' | 'curve' | 'bars' | 'line' | 'scale' | 'balance' | 'tree' | 'dots' | 'necks' | 'petri';

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function motifFor(id: string, domain: string): Motif {
  const k = id.toLowerCase();
  const table: [string, Motif][] = [
    ['puck', 'slide'],
    ['cart', 'cart'],
    ['collision', 'collide'],
    ['drop', 'drop'],
    ['toss', 'arc'],
    ['curved', 'curve'],
    ['decimal', 'line'],
    ['fraction', 'bars'],
    ['scaling', 'scale'],
    ['stretch', 'scale'],
    ['balance', 'balance'],
    ['tree', 'tree'],
    ['giraffe', 'necks'],
    ['antibiotic', 'petri'],
    ['chance', 'dots'],
    ['beetle', 'dots'],
  ];
  for (const [kw, m] of table) if (k.includes(kw)) return m;
  const fallback: Record<string, Motif[]> = { physics: ['arc', 'slide', 'drop'], math: ['bars', 'line'], biology: ['dots', 'tree'] };
  const list = fallback[domain] ?? ['dots'];
  return list[hash(id) % list.length];
}

const Ground = ({ y = 84 }: { y?: number }) => (
  <g>
    <path d={`M0 ${y} H320`} stroke={INK} strokeOpacity="0.28" strokeWidth="2" />
    {Array.from({ length: 16 }, (_, i) => (
      <path key={i} d={`M${i * 22 + 6} ${y} l-7 8`} stroke={INK} strokeOpacity="0.1" strokeWidth="1.5" />
    ))}
  </g>
);

function draw(m: Motif, rnd: () => number, c: string): ReactNode {
  switch (m) {
    case 'slide': {
      const x = 170 + rnd() * 70;
      return (
        <g>
          <rect x="0" y="62" width="320" height="22" fill={PAPER} opacity="0.7" />
          <Ground />
          {[0, 1, 2, 3].map((i) => (
            <path key={i} d={`M${x - 70 + i * 6} ${66 + i * 4} h${36 - i * 6}`} stroke={c} strokeOpacity={0.25 + i * 0.12} strokeWidth="2.5" strokeLinecap="round" />
          ))}
          <ellipse cx={x} cy="77" rx="16" ry="6" fill={INK} />
          <rect x={x - 16} y="70" width="32" height="7" fill={INK} />
          <ellipse cx={x} cy="70" rx="16" ry="6" fill="#46564c" />
          <path d={`M${x + 26} 70 h34 M${x + 52} 63 l8 7 -8 7`} stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    }
    case 'cart': {
      const x = 110 + rnd() * 80;
      return (
        <g>
          <Ground y={86} />
          <rect x={x} y="56" width="62" height="22" rx="5" fill={c} stroke={INK} strokeWidth="2" />
          <circle cx={x + 14} cy="81" r="5" fill={PAPER} stroke={INK} strokeWidth="2" />
          <circle cx={x + 48} cy="81" r="5" fill={PAPER} stroke={INK} strokeWidth="2" />
          <path d={`M${x - 6} 67 h-14`} stroke={INK} strokeWidth="2" />
          <circle cx={x - 26} cy="67" r="8" fill={PAPER} stroke={INK} strokeWidth="2" />
          <path d={`M${x - 26} 59 v16 M${x - 34} 67 h16`} stroke={INK} strokeWidth="1.5" />
          <path d={`M${x + 70} 67 h${40 + rnd() * 30}`} stroke="#3f8f5a" strokeWidth="3.5" strokeLinecap="round" />
          <path d={`M${x + 104 + rnd() * 6} 60 l9 7 -9 7`} stroke="#3f8f5a" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {[0, 1, 2].map((i) => (
            <path key={i} d={`M${x - 70 + i * 4} ${58 + i * 9} h22`} stroke={INK} strokeOpacity="0.18" strokeWidth="2" strokeLinecap="round" />
          ))}
        </g>
      );
    }
    case 'collide': {
      const gap = 150 + rnd() * 20;
      return (
        <g>
          <Ground y={86} />
          <rect x={gap - 86} y="38" width="84" height="44" rx="6" fill={c} stroke={INK} strokeWidth="2" />
          <rect x={gap + 2} y="60" width="40" height="22" rx="5" fill={ROOT} stroke={INK} strokeWidth="2" />
          <path d={`M${gap - 2} 24 l4 8 -4 8 4 8`} stroke={MIS} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d={`M${gap - 40} 30 h30 M${gap - 18} 24 l8 6 -8 6`} stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M${gap + 52} 30 h-30 M${gap + 30} 24 l-8 6 8 6`} stroke={INK} strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    }
    case 'drop': {
      const x1 = 120 + rnd() * 20;
      const x2 = 196 + rnd() * 20;
      return (
        <g>
          <Ground y={90} />
          {[0, 1, 2, 3].map((i) => (
            <g key={i} opacity={0.15 + i * 0.22}>
              <circle cx={x1} cy={14 + i * i * 4.6} r="9" fill={c} />
              <circle cx={x2} cy={14 + i * i * 4.6} r="5" fill={ROOT} />
            </g>
          ))}
          <circle cx={x1} cy="70" r="9" fill={c} stroke={INK} strokeWidth="2" />
          <circle cx={x2} cy="70" r="5" fill={ROOT} stroke={INK} strokeWidth="2" />
          <path d={`M${x1 - 30} 70 h${x2 - x1 + 60}`} stroke={INK} strokeOpacity="0.35" strokeDasharray="4 5" strokeWidth="1.5" />
        </g>
      );
    }
    case 'arc': {
      const x = 150 + rnd() * 20;
      const ys = [80, 60, 45, 34];
      return (
        <g>
          <Ground y={92} />
          <path d={`M${x - 14} 86 V30 M${x - 20} 38 l6 -8 6 8`} stroke={c} strokeOpacity="0.5" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <path d={`M${x + 30} 30 V86 M${x + 24} 78 l6 8 6 -8`} stroke={c} strokeOpacity="0.5" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          {ys.map((y, i) => (
            <circle key={i} cx={x + 8} cy={y} r="8" fill={c} opacity={0.12 + i * 0.12} />
          ))}
          <circle cx={x + 8} cy="22" r="9" fill={c} stroke={INK} strokeWidth="2" />
          <path d={`M${x + 22} 22 h14`} stroke={INK} strokeOpacity="0.45" strokeWidth="1.5" strokeDasharray="3 4" />
          <text x={x + 42} y="26" fontFamily="JetBrains Mono Variable, monospace" fontSize="11" fill={INK} opacity="0.6">
            v = 0, a = ?
          </text>
        </g>
      );
    }
    case 'curve': {
      const r = 46 + rnd() * 8;
      return (
        <g>
          <path d={`M60 90 A${r} ${r} 0 0 1 ${60 + r} ${90 - r}`} stroke={INK} strokeOpacity="0.6" strokeWidth="12" fill="none" strokeLinecap="round" />
          <path d={`M60 90 A${r} ${r} 0 0 1 ${60 + r} ${90 - r}`} stroke={PAPER} strokeWidth="7" fill="none" strokeLinecap="round" />
          <path d={`M${60 + r} ${90 - r} h${150}`} stroke={c} strokeWidth="2.5" strokeDasharray="6 6" />
          <path d={`M${60 + r} ${90 - r} q60 0 110 40`} stroke={MIS} strokeOpacity="0.45" strokeWidth="2" strokeDasharray="3 5" fill="none" />
          <circle cx={60 + r + 110} cy={90 - r} r="8" fill={c} stroke={INK} strokeWidth="2" />
        </g>
      );
    }
    case 'bars': {
      const rows = [2 + Math.floor(rnd() * 4), 3 + Math.floor(rnd() * 5), 2 + Math.floor(rnd() * 7)];
      return (
        <g>
          {rows.map((n, r) => {
            const y = 14 + r * 26;
            const w = 210;
            const x = 46 + (r % 2) * 16;
            const shaded = 1 + Math.floor(rnd() * (n - 1));
            return (
              <g key={r}>
                <rect x={x} y={y} width={w} height="18" rx="5" fill={PAPER} stroke={INK} strokeOpacity="0.35" strokeWidth="1.5" />
                <rect x={x} y={y} width={(w * shaded) / n} height="18" rx="5" fill={c} opacity={0.35 + r * 0.2} />
                {Array.from({ length: n - 1 }, (_, i) => (
                  <path key={i} d={`M${x + ((i + 1) * w) / n} ${y} v18`} stroke={INK} strokeOpacity="0.4" strokeWidth="1.5" />
                ))}
                <text x={x + w + 12} y={y + 14} fontFamily="JetBrains Mono Variable, monospace" fontSize="12" fill={INK} opacity="0.6">
                  {shaded}/{n}
                </text>
              </g>
            );
          })}
        </g>
      );
    }
    case 'line': {
      const p = 0.2 + rnd() * 0.5;
      return (
        <g>
          <path d="M30 40 H290" stroke={INK} strokeOpacity="0.5" strokeWidth="2" />
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} d={`M${30 + i * 26} ${i % 5 === 0 ? 32 : 35} V${i % 5 === 0 ? 48 : 45}`} stroke={INK} strokeOpacity="0.5" strokeWidth="1.5" />
          ))}
          <circle cx={30 + p * 260} cy="40" r="6" fill={c} stroke={INK} strokeWidth="1.8" />
          <path d={`M${30 + p * 260 - 13} 48 L60 70 M${30 + p * 260 + 13} 48 L260 70`} stroke={c} strokeOpacity="0.5" strokeWidth="1.5" />
          <path d="M60 78 H260" stroke={INK} strokeOpacity="0.5" strokeWidth="2" />
          {Array.from({ length: 11 }, (_, i) => (
            <path key={i} d={`M${60 + i * 20} 73 V83`} stroke={INK} strokeOpacity="0.4" strokeWidth="1.2" />
          ))}
          <text x="20" y="22" fontFamily="JetBrains Mono Variable, monospace" fontSize="11" fill={INK} opacity="0.55">
            0.{Math.round(p * 10)}{Math.floor(rnd() * 9)}
          </text>
        </g>
      );
    }
    case 'scale': {
      const k = 1.5 + rnd() * 0.6;
      return (
        <g>
          <rect x="60" y={84 - 30} width="40" height="30" rx="3" fill={c} opacity="0.55" stroke={INK} strokeWidth="1.8" />
          <rect x="140" y={84 - 30 * k} width={40 * k} height={30 * k} rx="3" fill={c} opacity="0.85" stroke={INK} strokeWidth="1.8" />
          <rect x="140" y={84 - 30 - 20} width={40 + 20} height={30 + 20} rx="3" fill="none" stroke={MIS} strokeOpacity="0.5" strokeDasharray="4 4" strokeWidth="1.8" />
          <path d="M106 66 h26 M126 60 l6 6 -6 6" stroke={INK} strokeOpacity="0.5" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <text x="108" y="56" fontFamily="JetBrains Mono Variable, monospace" fontSize="11" fill={INK} opacity="0.6">
            ×{k.toFixed(1)}
          </text>
          <path d="M40 86 H290" stroke={INK} strokeOpacity="0.25" strokeWidth="1.5" />
        </g>
      );
    }
    case 'balance': {
      const tilt = (rnd() - 0.5) * 6;
      return (
        <g>
          <path d="M160 88 l-16 0 16 -24 16 24 z" fill={ROOT} stroke={INK} strokeWidth="1.8" />
          <g transform={`rotate(${tilt} 160 62)`}>
            <path d="M70 62 H250" stroke={INK} strokeWidth="3" strokeLinecap="round" />
            <path d="M80 62 v10 M240 62 v10" stroke={INK} strokeWidth="1.5" />
            <rect x="56" y="72" width="48" height="8" rx="3" fill={c} stroke={INK} strokeWidth="1.5" />
            <rect x="216" y="72" width="48" height="8" rx="3" fill={c} stroke={INK} strokeWidth="1.5" />
            <rect x="62" y="56" width="16" height="16" rx="2" fill={c} opacity="0.7" stroke={INK} strokeWidth="1.2" />
            <rect x="80" y="60" width="12" height="12" rx="2" fill={c} opacity="0.5" stroke={INK} strokeWidth="1.2" />
            <rect x="222" y="58" width="14" height="14" rx="2" fill={PAPER} stroke={INK} strokeWidth="1.2" strokeDasharray="2 2" />
            <rect x="238" y="60" width="12" height="12" rx="2" fill={c} opacity="0.5" stroke={INK} strokeWidth="1.2" />
          </g>
          <text x="54" y="32" fontFamily="JetBrains Mono Variable, monospace" fontSize="13" fill={INK} opacity="0.65">
            8 + 4 = □ + 5
          </text>
        </g>
      );
    }
    case 'tree': {
      const branches: string[] = [];
      const tips: { x: number; y: number }[] = [];
      const grow = (x: number, y: number, len: number, ang: number, depth: number) => {
        const x2 = x + Math.cos(ang) * len;
        const y2 = y - Math.sin(ang) * len;
        branches.push(`M${x.toFixed(1)} ${y.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)}`);
        if (depth === 0) {
          tips.push({ x: x2, y: y2 });
          return;
        }
        const spread = 0.35 + rnd() * 0.3;
        grow(x2, y2, len * (0.68 + rnd() * 0.12), ang + spread, depth - 1);
        grow(x2, y2, len * (0.68 + rnd() * 0.12), ang - spread, depth - 1);
      };
      grow(160, 96, 30, Math.PI / 2, 3);
      return (
        <g>
          <path d="M40 96 H280" stroke={INK} strokeOpacity="0.2" strokeWidth="2" />
          <path d={branches.join(' ')} stroke={INK} strokeOpacity="0.55" strokeWidth="2" strokeLinecap="round" fill="none" />
          {tips.map((t, i) => (
            <circle key={i} cx={t.x} cy={t.y} r="5" fill={i % 3 === 0 ? ROOT : c} opacity={0.6 + (i % 2) * 0.3} stroke={INK} strokeWidth="1.2" />
          ))}
        </g>
      );
    }
    case 'necks': {
      const hs = Array.from({ length: 7 }, () => 18 + rnd() * 46);
      return (
        <g>
          <Ground y={90} />
          <ellipse cx="262" cy="22" rx="44" ry="16" fill="#3f8f5a" opacity="0.55" />
          <path d="M262 34 V90" stroke={ROOT} strokeWidth="5" />
          {hs.map((h, i) => {
            const x = 34 + i * 30;
            return (
              <g key={i}>
                <path d={`M${x} 90 V${90 - h}`} stroke={i % 3 === 1 ? ROOT : c} strokeWidth="7" strokeLinecap="round" />
                <ellipse cx={x + 5} cy={88 - h} rx="7" ry="4.5" fill={i % 3 === 1 ? ROOT : c} stroke={INK} strokeWidth="1.2" />
              </g>
            );
          })}
        </g>
      );
    }
    case 'petri': {
      const bugs = Array.from({ length: 26 }, () => {
        const a = rnd() * Math.PI * 2;
        const r = 14 + rnd() * 26;
        return { x: 160 + Math.cos(a) * r * 2.2, y: 50 + Math.sin(a) * r, rot: rnd() * 180, tough: rnd() < 0.2 };
      });
      return (
        <g>
          <ellipse cx="160" cy="50" rx="132" ry="44" fill={PAPER} stroke={INK} strokeOpacity="0.4" strokeWidth="2" />
          <ellipse cx="160" cy="50" rx="34" ry="14" fill={c} opacity="0.12" />
          <rect x="146" y="44" width="28" height="12" rx="6" fill={PAPER} stroke={INK} strokeWidth="1.5" />
          <path d="M160 44 v12" stroke={INK} strokeWidth="1.2" />
          {bugs.map((b, i) => (
            <rect key={i} x="-6" y="-3" width="12" height="6" rx="3" transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) rotate(${b.rot.toFixed(0)})`} fill={b.tough ? MIS : c} opacity={b.tough ? 0.85 : 0.6} stroke={INK} strokeWidth="0.8" />
          ))}
        </g>
      );
    }
    case 'dots':
    default: {
      const dots = Array.from({ length: 34 }, () => ({ x: 24 + rnd() * 272, y: 14 + rnd() * 72, a: rnd() * 180, light: rnd() < 0.62 }));
      return (
        <g>
          {dots.map((d, i) => (
            <g key={i} transform={`translate(${d.x.toFixed(1)} ${d.y.toFixed(1)}) rotate(${d.a.toFixed(0)})`}>
              <ellipse rx="6.5" ry="4.5" fill={d.light ? c : ROOT} opacity={d.light ? 0.75 : 0.9} stroke={INK} strokeWidth="1" />
              <path d="M0 -4.5 V4.5" stroke={INK} strokeOpacity="0.5" strokeWidth="0.8" />
            </g>
          ))}
        </g>
      );
    }
  }
}

export default function LabArt({ id, domain }: { id: string; domain: string }) {
  const rnd = mulberry32(hash(id));
  const c = DOMAIN_HEX[domain] ?? '#3f8f5a';
  return (
    <svg className="rpr-labart" viewBox="0 0 320 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      {draw(motifFor(id, domain), rnd, c)}
    </svg>
  );
}
