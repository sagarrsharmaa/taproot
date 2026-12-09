/**
 * Regrowth — a small celebratory scene for the end of a repair: the rot on the root fades,
 * the taproot glows healthy, and a new shoot unfolds above ground. Reduced motion shows
 * the healed end state immediately.
 */
import './regrowth.css';

export default function Regrowth({ healed = true, label }: { healed?: boolean; label?: string }) {
  return (
    <svg
      className={`rpr-regrow ${healed ? 'is-healed' : 'is-growing'}`}
      viewBox="0 0 320 210"
      role="img"
      aria-label={label ?? (healed ? 'A repaired root: the rot has cleared and a new shoot is growing.' : 'A root that is regrowing: a new shoot is starting.')}
    >
      {/* sky glow */}
      <ellipse cx="160" cy="96" rx="120" ry="60" fill="#e6f3e4" />
      {/* soil */}
      <path d="M10 98 C70 90 250 90 310 98 L310 196 C310 203 305 208 298 208 L22 208 C15 208 10 203 10 196 Z" fill="#2a2017" />
      <path d="M10 98 C70 90 250 90 310 98" stroke="#4a3a2a" strokeWidth="2.5" fill="none" />
      <g fill="#7d8a82" opacity="0.4">
        <ellipse cx="44" cy="140" rx="4" ry="2.6" />
        <ellipse cx="268" cy="164" rx="3.4" ry="2.2" />
        <ellipse cx="238" cy="120" rx="2.4" ry="1.6" />
        <ellipse cx="70" cy="186" rx="3" ry="2" />
      </g>

      {/* old (weak) root */}
      <g stroke="#8a6a44" strokeLinecap="round" fill="none" opacity="0.9">
        <path d="M160 97 C160 125 158 155 160 196" strokeWidth="6" />
        <path d="M160 122 C146 126 132 128 118 138" strokeWidth="3.2" />
        <path d="M160 132 C176 136 190 139 204 150" strokeWidth="3.2" />
        <path d="M160 158 C150 163 140 168 132 178" strokeWidth="2.6" />
        <path d="M160 166 C170 171 180 176 188 186" strokeWidth="2.6" />
      </g>
      {/* healthy root draws over it */}
      <g className="rpr-regrow__roots" stroke="#e8c48a" strokeLinecap="round" fill="none">
        <path d="M160 97 C160 125 158 155 160 196" strokeWidth="6.5" pathLength={1} />
        <path d="M160 122 C146 126 132 128 118 138" strokeWidth="3.4" pathLength={1} style={{ animationDelay: '900ms' }} />
        <path d="M160 132 C176 136 190 139 204 150" strokeWidth="3.4" pathLength={1} style={{ animationDelay: '1000ms' }} />
        <path d="M160 158 C150 163 140 168 132 178" strokeWidth="2.8" pathLength={1} style={{ animationDelay: '1100ms' }} />
        <path d="M160 166 C170 171 180 176 188 186" strokeWidth="2.8" pathLength={1} style={{ animationDelay: '1200ms' }} />
        <path d="M118 138 C110 142 104 148 100 156" strokeWidth="2" pathLength={1} style={{ animationDelay: '1350ms' }} />
        <path d="M204 150 C212 155 216 161 219 168" strokeWidth="2" pathLength={1} style={{ animationDelay: '1400ms' }} />
      </g>
      {/* rot spots (misconception) fade away */}
      <g className="rpr-regrow__rot">
        <circle cx="160" cy="128" r="9" fill="#d1495b" />
        <circle cx="146" cy="126" r="5" fill="#d1495b" />
        <circle cx="161" cy="162" r="7" fill="#d1495b" />
        <circle cx="176" cy="137" r="4.5" fill="#d1495b" />
      </g>

      {/* new shoot */}
      <g className="rpr-regrow__shoot">
        <path className="rpr-regrow__stem" d="M160 97 C160 82 162 68 160 50" stroke="#3f8f5a" strokeWidth="4.5" fill="none" strokeLinecap="round" pathLength={1} />
        <g className="rpr-regrow__leaf rpr-regrow__leaf--l">
          <path d="M160 74 C150 58 132 56 122 64 C130 76 148 80 160 74 Z" fill="#3f8f5a" stroke="#1d2a22" strokeWidth="2" />
          <path d="M159 73.5 C148 69 138 67.5 129 67" stroke="#8fd18a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
        <g className="rpr-regrow__leaf rpr-regrow__leaf--r">
          <path d="M160 64 C170 48 188 46 198 54 C190 66 172 70 160 64 Z" fill="#3f8f5a" stroke="#1d2a22" strokeWidth="2" />
          <path d="M161 63.5 C172 59 182 57.5 191 57" stroke="#8fd18a" strokeWidth="1.5" fill="none" strokeLinecap="round" />
        </g>
        {healed && (
          <g className="rpr-regrow__bud">
            <path d="M160 50 C153 42 155 33 160 28 C165 33 167 42 160 50 Z" fill="#8fd18a" stroke="#1d2a22" strokeWidth="2" />
          </g>
        )}
      </g>

      {/* sparkles */}
      <g className="rpr-regrow__sparks" fill="#d99a2b">
        <path d="M96 52 l2 6 6 2 -6 2 -2 6 -2 -6 -6 -2 6 -2 z" />
        <path d="M226 36 l1.6 4.8 4.8 1.6 -4.8 1.6 -1.6 4.8 -1.6 -4.8 -4.8 -1.6 4.8 -1.6 z" />
        <path d="M240 82 l1.2 3.6 3.6 1.2 -3.6 1.2 -1.2 3.6 -1.2 -3.6 -3.6 -1.2 3.6 -1.2 z" />
      </g>
    </svg>
  );
}
