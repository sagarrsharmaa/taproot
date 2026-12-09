/**
 * (d) Students × misconceptions heatmap, as a real, sortable <table>: color AND the number in
 * every cell; cells for misconceptions a student was never asked about are marked "not asked".
 * Doubles as the class table that the CSV export writes out.
 */
import { useMemo, useState } from 'react';
import type { ClassAnalysis, StudentView } from './classData';
import { HELD_THRESHOLD, pct } from './classData';
import { STATUS_META } from './GradeScatter';
import { MarkerKey } from '../evidence/chart';

export type SortKey = 'name' | 'trad' | 'und' | 'held' | `mc:${string}`;
export interface SortState {
  key: SortKey;
  dir: 'asc' | 'desc';
}

/** Binned sequential scale (one hue, light → dark). Text color chosen per bin for contrast. */
export const HEAT_BINS = [
  { lo: 0, hi: 0.2, cls: 'td-heat__b0', label: '0–19%' },
  { lo: 0.2, hi: 0.5, cls: 'td-heat__b1', label: '20–49%' },
  { lo: 0.5, hi: 0.7, cls: 'td-heat__b2', label: '50–69%' },
  { lo: 0.7, hi: 0.9, cls: 'td-heat__b3', label: '70–89%' },
  { lo: 0.9, hi: 1.01, cls: 'td-heat__b4', label: '90–100%' },
] as const;

export function heatBin(p: number) {
  return HEAT_BINS.find((b) => p >= b.lo && p < b.hi) ?? HEAT_BINS[HEAT_BINS.length - 1];
}

export function sortStudents(students: StudentView[], sort: SortState): StudentView[] {
  const val = (s: StudentView): number | string => {
    switch (sort.key) {
      case 'name':
        return s.s.name.toLowerCase();
      case 'trad':
        return s.trad;
      case 'und':
        return s.und;
      case 'held':
        return s.held.length + (s.hidden ? 0.5 : 0);
      default: {
        const id = sort.key.slice(3);
        return s.probed.has(id) ? s.p[id] : -1;
      }
    }
  };
  const k = sort.dir === 'asc' ? 1 : -1;
  return [...students].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    const c = typeof va === 'string' ? va.localeCompare(vb as string) : (va as number) - (vb as number);
    return c * k || a.s.name.localeCompare(b.s.name);
  });
}

export default function ClassHeatmap({
  a,
  sort,
  onSort,
  selectedKey,
  onSelect,
}: {
  a: ClassAnalysis;
  sort: SortState;
  onSort: (s: SortState) => void;
  selectedKey: string | null;
  onSelect: (key: string) => void;
}) {
  const rows = useMemo(() => sortStudents(a.students, sort), [a.students, sort]);
  // Columns: most prevalent misconceptions first (matches the prevalence panel).
  const mcs = a.prevalence.map((p) => p.mc);

  const toggle = (key: SortKey) => {
    const defaultDir: SortState['dir'] = key === 'name' ? 'asc' : 'desc';
    onSort(sort.key === key ? { key, dir: sort.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: defaultDir });
  };
  const ariaSort = (key: SortKey): 'ascending' | 'descending' | 'none' => (sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none');
  const arrow = (key: SortKey) => (sort.key === key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕');

  return (
    <div className="td-heat">
      <div className="td-heat__legend" aria-label="Color key: probability the student holds the misconception">
        <span className="td-heat__legend-title">P(holds it):</span>
        {HEAT_BINS.map((b) => (
          <span key={b.label} className="td-heat__key">
            <i className={b.cls} />
            {b.label}
          </span>
        ))}
        <span className="td-heat__key">
          <i className="td-heat__na-swatch" />
          not asked
        </span>
        <span className="td-heat__key">
          <b className="td-heat__heldmark">●</b> held (≥ {Math.round(HELD_THRESHOLD * 100)}%, with evidence)
        </span>
      </div>
      <div className="td-heat__scroll" role="region" aria-label="Class table, scrolls sideways" tabIndex={0}>
        <table className="td-heat__table">
          <caption className="sr-only">
            Each student’s probability of holding each misconception, with grade and understanding. Column headers sort the table.
          </caption>
          <thead>
            <tr>
              <th scope="col" className="td-heat__sticky td-heat__th-name" aria-sort={ariaSort('name')}>
                <button type="button" onClick={() => toggle('name')}>
                  Student <span aria-hidden="true">{arrow('name')}</span>
                </button>
              </th>
              <th scope="col" className="td-heat__th-num" aria-sort={ariaSort('trad')}>
                <button type="button" onClick={() => toggle('trad')}>
                  Grade <span aria-hidden="true">{arrow('trad')}</span>
                </button>
              </th>
              <th scope="col" className="td-heat__th-num" aria-sort={ariaSort('und')}>
                <button type="button" onClick={() => toggle('und')}>
                  Under&shy;standing <span aria-hidden="true">{arrow('und')}</span>
                </button>
              </th>
              <th scope="col" className="td-heat__th-num" aria-sort={ariaSort('held')}>
                <button type="button" onClick={() => toggle('held')}>
                  Roots <span aria-hidden="true">{arrow('held')}</span>
                </button>
              </th>
              {mcs.map((m) => (
                <th key={m.id} scope="col" className="td-heat__th-mc" aria-sort={ariaSort(`mc:${m.id}`)}>
                  <button type="button" onClick={() => toggle(`mc:${m.id}`)} title={m.name}>
                    <span className="td-heat__vert">{m.name}</span>
                    <span aria-hidden="true" className="td-heat__arrow">
                      {arrow(`mc:${m.id}`)}
                    </span>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((sv) => (
              <tr key={sv.s.key} className={sv.s.key === selectedKey ? 'is-selected' : undefined}>
                <th scope="row" className="td-heat__sticky td-heat__name">
                  <button type="button" onClick={() => onSelect(sv.s.key)} aria-pressed={sv.s.key === selectedKey}>
                    <MarkerKey shape={STATUS_META[sv.status].shape} color={STATUS_META[sv.status].color} />
                    <span className="td-heat__nm">{sv.s.name}</span>
                    {sv.hidden && <span className="sr-only"> (hidden struggler)</span>}
                  </button>
                </th>
                <td className="td-heat__num">{pct(sv.trad)}</td>
                <td className="td-heat__num">{pct(sv.und)}</td>
                <td className="td-heat__num">{sv.held.length}</td>
                {mcs.map((m) => {
                  if (!sv.probed.has(m.id)) {
                    return (
                      <td key={m.id} className="td-heat__cell td-heat__cell--na">
                        <span aria-hidden="true">·</span>
                        <span className="sr-only">not asked</span>
                      </td>
                    );
                  }
                  const p = sv.p[m.id];
                  const b = heatBin(p);
                  const held = sv.held.includes(m.id);
                  return (
                    <td key={m.id} className={`td-heat__cell ${b.cls} ${held ? 'is-held' : ''}`} title={`${sv.s.name} · ${m.name}: ${pct(p)}`}>
                      {Math.round(p * 100)}
                      {held && <span className="sr-only"> percent, held</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
