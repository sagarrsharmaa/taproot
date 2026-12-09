/**
 * BridgeCard — a bridging analogy (Clement 1993) that starts from an intuition the learner
 * already trusts, plus a respectful "why this idea is so common" panel.
 */
import type { Misconception } from '../../content/schema';
import { RichText } from '../ui';
import { IconBridge } from './icons';
import { bareText } from './checks';
import './bridge.css';

export interface LabRecap {
  predicted: string;
  actual: string;
  correct: boolean;
}

function BridgeArt() {
  return (
    <svg className="rpr-bridge__art" viewBox="0 0 220 120" aria-hidden="true" focusable="false">
      <path d="M0 86 C20 80 38 80 56 84 L56 120 L0 120 Z" fill="#c8924f" opacity="0.85" />
      <path d="M164 84 C182 80 200 80 220 86 L220 120 L164 120 Z" fill="#3f8f5a" opacity="0.85" />
      <path d="M48 112 C80 102 140 102 172 112" stroke="#2f6fdb" strokeOpacity="0.25" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path className="rpr-bridge__arc" d="M50 84 C80 42 140 42 170 84" stroke="#1d2a22" strokeWidth="3.2" fill="none" strokeLinecap="round" pathLength={1} />
      <path className="rpr-bridge__deck" d="M50 84 L170 84" stroke="#1d2a22" strokeWidth="3.2" strokeLinecap="round" pathLength={1} />
      {[74, 92, 110, 128, 146].map((x, i) => {
        const y = 84 - Math.sin(((x - 50) / 120) * Math.PI) * 31;
        return <path key={x} className="rpr-bridge__cable" style={{ animationDelay: `${500 + i * 80}ms` }} d={`M${x} ${y} L${x} 84`} stroke="#46564c" strokeWidth="1.6" />;
      })}
      <circle cx="34" cy="70" r="7" fill="#e8c48a" stroke="#1d2a22" strokeWidth="1.8" />
      <path d="M186 74 C186 64 192 60 196 58 C196 64 192 70 186 74 Z M186 74 C186 66 181 62 176 61 C177 67 181 72 186 74 Z" fill="#8fd18a" stroke="#1d2a22" strokeWidth="1.5" />
      <path d="M186 74 L186 84" stroke="#1d2a22" strokeWidth="1.8" />
    </svg>
  );
}

export default function BridgeCard({ misconception, recap }: { misconception: Misconception; recap?: LabRecap }) {
  const sources = misconception.sources.filter((s) => s.label && s.label !== 'TODO');
  return (
    <div className="rpr-bridge">
      {recap && (
        <p className="rpr-bridge__recap">
          {recap.correct ? (
            <>
              In the lab you predicted <strong>{bareText(recap.predicted)}</strong> — and that’s exactly what happened. Now let’s make the reasoning rock-solid.
            </>
          ) : (
            <>
              In the lab you predicted <strong>{bareText(recap.predicted)}</strong>, but the experiment showed <strong>{bareText(recap.actual)}</strong>. Here’s a way
              to make sense of that.
            </>
          )}
        </p>
      )}
      <section className="rpr-bridge__card" aria-labelledby="rpr-bridge-title">
        <div className="rpr-bridge__art-wrap">
          <BridgeArt />
        </div>
        <div className="rpr-bridge__body">
          <span className="eyebrow">
            <IconBridge size={14} /> A bridge to the idea
          </span>
          <h2 id="rpr-bridge-title">Think of it this way</h2>
          <RichText text={misconception.bridge} className="rpr-bridge__text" />
        </div>
      </section>

      <section className="rpr-bridge__why" aria-labelledby="rpr-why-title">
        <span className="eyebrow">Why this idea is so common</span>
        <h2 id="rpr-why-title">{misconception.name}</h2>
        <blockquote className="rpr-bridge__voice">
          <p>“{misconception.studentVoice}”</p>
          <footer>Sound familiar? You’re in very good company.</footer>
        </blockquote>
        <RichText text={misconception.explanation} className="rpr-bridge__explain" />
        {sources.length > 0 && (
          <details className="rpr-bridge__sources">
            <summary>
              Documented by research ({sources.length} source{sources.length === 1 ? '' : 's'})
            </summary>
            <ul>
              {sources.map((s) => (
                <li key={s.label}>{s.label}</li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </div>
  );
}
