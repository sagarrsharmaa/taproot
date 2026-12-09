/**
 * (f) Item analysis: questions most often answered right for the wrong reason (false positives)
 * and questions that most often surfaced a misconception. Each row expands to show how the
 * class split across answers and reasons.
 */
import type { Option } from '../../content/schema';
import type { ClassAnalysis, ItemStat } from './classData';
import { pct, rankItems, truncate } from './classData';

export default function ItemAnalysis({ a }: { a: ClassAnalysis }) {
  const fp = rankItems(a.items, 'fpRate', a.n);
  const mc = rankItems(a.items, 'mcRate', a.n);
  return (
    <div className="td-items">
      <section className="td-items__col" aria-labelledby="td-items-fp">
        <h3 id="td-items-fp" className="td-items__h">
          <span className="td-items__dot td-items__dot--fp" aria-hidden="true" />
          Right answer, wrong reason
        </h3>
        <p className="soft td-items__sub">Share of correct answers whose reason was wrong — a normal test marks these right.</p>
        {fp.length ? (
          <ol className="td-items__list">
            {fp.map((it) => (
              <ItemRow key={it.item.id} it={it} by="fpRate" a={a} />
            ))}
          </ol>
        ) : (
          <p className="muted">No false positives yet.</p>
        )}
      </section>
      <section className="td-items__col" aria-labelledby="td-items-mc">
        <h3 id="td-items-mc" className="td-items__h">
          <span className="td-items__dot td-items__dot--mc" aria-hidden="true" />
          Most misconception-driven
        </h3>
        <p className="soft td-items__sub">Share of all answers whose answer or reason matched a known misconception.</p>
        {mc.length ? (
          <ol className="td-items__list">
            {mc.map((it) => (
              <ItemRow key={it.item.id} it={it} by="mcRate" a={a} />
            ))}
          </ol>
        ) : (
          <p className="muted">No misconception signatures yet.</p>
        )}
      </section>
    </div>
  );
}

function ItemRow({ it, by, a }: { it: ItemStat; by: 'fpRate' | 'mcRate'; a: ClassAnalysis }) {
  const rate = it[by];
  const num = by === 'fpRate' ? it.falsePositives : it.misconceptionHits;
  const den = by === 'fpRate' ? it.correct : it.n;
  return (
    <li className="td-item">
      <details>
        <summary>
          <span className="td-item__stem">{truncate(it.item.stem, 120)}</span>
          <span className="td-item__meta">
            <span className={`td-item__bar td-item__bar--${by === 'fpRate' ? 'fp' : 'mc'}`} aria-hidden="true">
              <span style={{ width: `${Math.max(3, rate * 100)}%` }} />
            </span>
            <strong className="td-item__rate">{pct(rate)}</strong>
            <span className="muted td-item__n">
              {num} of {den}
            </span>
          </span>
          <span className="td-item__tags">
            {it.concept && <span className="td-tag">{it.concept.name}</span>}
            {it.topMisconception && <span className="td-tag td-tag--mc">Mostly: {it.topMisconception.mc.name}</span>}
            <span className="td-tag">
              {it.n} answered · {pct(it.correctRate)} right
            </span>
          </span>
        </summary>
        <div className="td-item__detail">
          <Dist title="Answers" options={it.item.answers} counts={it.answerCounts} total={it.n} a={a} />
          <Dist title="Reasons" options={it.item.reasons} counts={it.reasonCounts} total={it.n} a={a} other />
        </div>
      </details>
    </li>
  );
}

function Dist({ title, options, counts, total, a, other = false }: { title: string; options: Option[]; counts: Record<string, number>; total: number; a: ClassAnalysis; other?: boolean }) {
  const otherCount = other ? (counts.other ?? 0) : 0;
  return (
    <div className="td-dist">
      <h4 className="td-dist__h">{title}</h4>
      <ul>
        {options.map((o) => {
          const c = counts[o.id] ?? 0;
          const mc = o.misconceptionId ? a.domain.misconceptions.find((m) => m.id === o.misconceptionId) : undefined;
          return (
            <li key={o.id} className={o.correct ? 'is-correct' : mc ? 'is-mc' : ''}>
              <span className="td-dist__bar" aria-hidden="true">
                <span style={{ width: `${total ? (c / total) * 100 : 0}%` }} />
              </span>
              <span className="td-dist__pct">{total ? pct(c / total) : '–'}</span>
              <span className="td-dist__text">
                {truncate(o.text, 110)}
                {o.correct && <span className="td-dist__flag td-dist__flag--ok"> ✓ correct</span>}
                {mc && <span className="td-dist__flag td-dist__flag--mc"> {mc.name}</span>}
              </span>
            </li>
          );
        })}
        {otherCount > 0 && (
          <li>
            <span className="td-dist__bar" aria-hidden="true">
              <span style={{ width: `${(otherCount / total) * 100}%` }} />
            </span>
            <span className="td-dist__pct">{pct(otherCount / total)}</span>
            <span className="td-dist__text">Wrote their own reason</span>
          </li>
        )}
      </ul>
    </div>
  );
}
