/**
 * Illustrative mini class view for the Landing "For teachers" teaser.
 * Static, clearly-labelled sample numbers — the real dashboard lives at /teacher.
 */
const ROWS = [
  { name: 'Motion needs a force', pct: 61 },
  { name: 'The bigger object pushes harder', pct: 54 },
  { name: 'Heavier objects fall faster', pct: 39 },
  { name: 'Stopped means no acceleration', pct: 32 },
];

export default function TeacherPreview() {
  return (
    <figure className="lp-tp" aria-labelledby="lp-tp-cap">
      <div className="lp-tp__bar" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <div className="lp-tp__body">
        <div className="lp-tp__head">
          <div>
            <div className="lp-tp__eyebrow">Period 3 · Forces &amp; Motion</div>
            <div className="lp-tp__title">Most common roots</div>
          </div>
          <span className="lp-tp__n">28 students</span>
        </div>
        <ul className="lp-tp__rows">
          {ROWS.map((r) => (
            <li key={r.name} className="lp-tp__row">
              <span className="lp-tp__name">{r.name}</span>
              <span className="lp-tp__track" aria-hidden="true">
                <span className="lp-tp__fill" style={{ width: `${r.pct}%` }} />
              </span>
              <span className="lp-tp__pct">{r.pct}%</span>
            </li>
          ))}
        </ul>
        <div className="lp-tp__hidden">
          <span className="lp-tp__hidden-n">6</span>
          <span>
            <strong>Hidden strugglers</strong> — B grades or better, holding a confident misconception a test can't see.
          </span>
        </div>
      </div>
      <figcaption id="lp-tp-cap" className="lp-tp__cap">
        Illustrative sample class
      </figcaption>
    </figure>
  );
}
