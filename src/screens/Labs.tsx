/**
 * Labs gallery — /labs. Every Conflict Lab, grouped by domain, with filter chips.
 * Renders whatever the registry contains (labs are built in parallel) and handles an
 * empty registry gracefully.
 */
import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { DOMAINS, findMisconception } from '../content';
import type { Domain, DomainId } from '../content/schema';
import { LABS } from '../labs/registry';
import type { LabDefinition } from '../labs/types';
import { ButtonLink, DOMAIN_COLOR, useDocumentTitle } from '../components/ui';
import LabArt from '../components/repair/LabArt';
import SproutAvatar from '../components/repair/SproutAvatar';
import { IconArrowRight, IconEye, IconFlask, IconPencil, IconSparkle } from '../components/repair/icons';
import '../components/repair/labs.css';

type Filter = 'all' | DomainId;

export default function Labs() {
  const [filter, setFilter] = useState<Filter>('all');

  useDocumentTitle('Conflict Labs · Taproot');

  const groups = useMemo(() => DOMAINS.map((d) => ({ domain: d, labs: LABS.filter((l) => l.domain === d.id) })), []);
  const confronted = useMemo(() => new Set(LABS.flatMap((l) => l.misconceptionIds)).size, []);
  const planned = useMemo(() => new Set(DOMAINS.flatMap((d) => d.misconceptions.map((m) => m.labId).filter(Boolean))).size, []);
  const shown = groups.filter((g) => filter === 'all' || g.domain.id === filter);

  return (
    <div className="rpr-labs">
      <div className="container">
        <header className="rpr-labs__hero">
          <div className="rpr-labs__hero-text">
            <span className="eyebrow">Conflict labs</span>
            <h1>Experiments that argue back.</h1>
            <p className="rpr-labs__lead">
              Each lab asks you to commit to a prediction <em>before</em> you run the experiment. When the result surprises you, that’s the moment an idea can
              actually change — the heart of conceptual-change teaching (Posner et al., 1982).
            </p>
            <ol className="rpr-labs__poe" aria-label="How a lab works">
              <li>
                <IconSparkle size={16} /> Predict
              </li>
              <li>
                <IconFlask size={16} /> Observe
              </li>
              <li>
                <IconEye size={16} /> Compare
              </li>
              <li>
                <IconPencil size={16} /> Explain
              </li>
            </ol>
          </div>
          {LABS.length > 0 && (
            <dl className="rpr-labs__stats">
              <div>
                <dt>Labs</dt>
                <dd>{LABS.length}</dd>
              </div>
              <div>
                <dt>Subjects</dt>
                <dd>{groups.filter((g) => g.labs.length).length}</dd>
              </div>
              <div>
                <dt>Ideas tested</dt>
                <dd>{confronted}</dd>
              </div>
            </dl>
          )}
        </header>

        {LABS.length === 0 ? (
          <section className="rpr-labs__empty" aria-label="No labs yet">
            <SproutAvatar growth={0} expression="curious" size={140} label="" />
            <div>
              <h2>The labs are still sprouting.</h2>
              <p className="soft">
                {planned > 0 ? `${planned} experiments are being planted right now. ` : ''}
                In the meantime, the diagnostic will show you which ideas are worth testing first.
              </p>
              <ButtonLink to="/diagnose">
                Find your roots <IconArrowRight size={17} />
              </ButtonLink>
            </div>
          </section>
        ) : (
          <>
            <div className="rpr-labs__filters" role="group" aria-label="Filter labs by subject">
              <FilterChip active={filter === 'all'} onClick={() => setFilter('all')} label="All subjects" count={LABS.length} />
              {groups.map((g) => (
                <FilterChip
                  key={g.domain.id}
                  active={filter === g.domain.id}
                  onClick={() => setFilter(g.domain.id)}
                  label={g.domain.subject}
                  count={g.labs.length}
                  color={DOMAIN_COLOR[g.domain.id]}
                />
              ))}
            </div>

            {shown.map(({ domain, labs }) => (
              <DomainSection key={domain.id} domain={domain} labs={labs} />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function FilterChip({ active, onClick, label, count, color }: { active: boolean; onClick: () => void; label: string; count: number; color?: string }) {
  return (
    <button
      type="button"
      className={`rpr-labs__chip ${active ? 'is-active' : ''}`}
      aria-pressed={active}
      onClick={onClick}
      style={color ? ({ '--chip': color } as CSSProperties) : undefined}
    >
      {color && <span className="rpr-labs__chip-dot" aria-hidden="true" />}
      {label}
      <span className="rpr-labs__chip-count">
        <span className="sr-only">, </span>
        {count}
        <span className="sr-only"> {count === 1 ? 'lab' : 'labs'}</span>
      </span>
    </button>
  );
}

function DomainSection({ domain, labs }: { domain: Domain; labs: LabDefinition[] }) {
  const accent = DOMAIN_COLOR[domain.id] ?? 'var(--leaf)';
  return (
    <section className="rpr-labs__group" aria-labelledby={`rpr-labs-${domain.id}`} style={{ '--rpr-lab-accent': accent } as CSSProperties}>
      <header className="rpr-labs__group-head">
        <span className="rpr-labs__group-emoji" aria-hidden="true">
          {domain.emoji}
        </span>
        <div>
          <h2 id={`rpr-labs-${domain.id}`}>{domain.name}</h2>
          <p className="muted">
            {domain.subject} · {labs.length} lab{labs.length === 1 ? '' : 's'}
          </p>
        </div>
      </header>
      {labs.length === 0 ? (
        <p className="rpr-labs__none">The {domain.subject.toLowerCase()} labs are still growing — check back soon.</p>
      ) : (
        <ul className="rpr-labs__grid">
          {labs.map((lab) => (
            <li key={lab.id}>
              <LabCard lab={lab} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function LabCard({ lab }: { lab: LabDefinition }) {
  const names = lab.misconceptionIds.map((id) => findMisconception(id)?.misconception.name).filter((n): n is string => !!n);
  return (
    <article className="rpr-labcard">
      <div className="rpr-labcard__art">
        <LabArt id={lab.id} domain={lab.domain} />
      </div>
      <div className="rpr-labcard__body">
        <h3 className="rpr-labcard__title">
          <Link to={`/labs/${lab.id}`} className="rpr-labcard__link">
            {lab.title}
          </Link>
        </h3>
        <p className="rpr-labcard__tagline">{lab.tagline}</p>
        {names.length > 0 && (
          <div className="rpr-labcard__confronts">
            <span className="rpr-labcard__label">Puts to the test</span>
            <ul>
              {names.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          </div>
        )}
        <span className="rpr-labcard__cta" aria-hidden="true">
          Run the lab <IconArrowRight size={16} />
        </span>
      </div>
    </article>
  );
}
