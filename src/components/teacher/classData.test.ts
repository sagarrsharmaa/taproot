import { describe, expect, it } from 'vitest';
import { forcesFixture } from '../../engine/fixtures';
import { createSession, createSimulatedStudent, probeItems, simulateClass } from '../../engine';
import { getDomain } from '../../content';
import { analyzeClass, classCsv, csvCell, fromSimulated, HELD_THRESHOLD, PASSING_GRADE, suggestGroup } from './classData';
import { EXPORT_FORMAT, mergeStudents, parseExportText } from './importer';

describe('suggestGroup', () => {
  it('maps counts to sensible groupings', () => {
    expect(suggestGroup(0, 28).kind).toBe('none');
    expect(suggestGroup(1, 28).kind).toBe('one');
    expect(suggestGroup(5, 28)).toMatchObject({ kind: 'small', size: 5 });
    expect(suggestGroup(9, 28)).toMatchObject({ kind: 'split', label: '2 groups of ~5' });
    expect(suggestGroup(15, 28).kind).toBe('whole');
  });
});

describe('csvCell', () => {
  it('quotes and neutralises formula injection', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell('+1')).toBe("'+1");
    expect(csvCell(-0.5)).toBe('-0.5');
    expect(csvCell(undefined)).toBe('');
  });
});

describe('analyzeClass on a simulated class', () => {
  const domain = forcesFixture();
  const students = fromSimulated(domain, simulateClass(domain, 14, 3));
  const a = analyzeClass(domain, students);

  it('computes class-level summary statistics', () => {
    expect(a.n).toBe(14);
    expect(a.avgUnd).toBeLessThanOrEqual(a.avgTrad + 1e-9);
    expect(a.fpShare).toBeGreaterThanOrEqual(0);
    expect(a.fpShare).toBeLessThanOrEqual(1);
    expect(a.correctCount).toBeGreaterThanOrEqual(a.fpCount);
  });

  it('flags hidden strugglers exactly by the definition', () => {
    for (const sv of a.students) {
      const expected = sv.trad >= PASSING_GRADE && sv.held.length > 0;
      expect(sv.hidden).toBe(expected);
      // A held misconception always has direct evidence and P ≥ threshold.
      for (const id of sv.held) {
        expect(sv.probed.has(id)).toBe(true);
        expect(sv.p[id]).toBeGreaterThanOrEqual(HELD_THRESHOLD);
      }
    }
    expect(a.hiddenCount).toBe(a.students.filter((s) => s.hidden).length);
  });

  it('sorts prevalence descending and counts holders', () => {
    for (let i = 1; i < a.prevalence.length; i++) expect(a.prevalence[i - 1].count).toBeGreaterThanOrEqual(a.prevalence[i].count);
    for (const row of a.prevalence) expect(row.count).toBe(a.students.filter((s) => s.held.includes(row.mc.id)).length);
  });

  it('puts every student in exactly one of at most five small groups, each with a plan', () => {
    for (const w of a.wholeClass) expect(w.members.length / a.n).toBeGreaterThanOrEqual(0.5);
    expect(a.groups.length).toBeGreaterThan(0);
    expect(a.groups.length).toBeLessThanOrEqual(5);
    const keys = a.groups.flatMap((g) => g.members.map((m) => m.s.key));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys.length).toBe(a.n);
    for (const g of a.groups) {
      expect(g.plan.length).toBeGreaterThan(0);
      if (g.kind === 'misconception' || g.kind === 'gap') expect(g.members.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('reports an honesty check against the hidden truth', () => {
    expect(a.truthCheck).toBeDefined();
    expect(a.truthCheck!.precision).toBeGreaterThan(0.5);
    expect(a.truthCheck!.recall).toBeGreaterThan(0.5);
  });

  it('exports one CSV row per student with a column per misconception', () => {
    const lines = classCsv(a).trim().split('\r\n');
    expect(lines.length).toBe(a.n + 1);
    expect(lines[0].split(',').length).toBe(10 + domain.misconceptions.length);
  });

  it('item analysis rates are proportions', () => {
    for (const it of a.items) {
      expect(it.fpRate).toBeGreaterThanOrEqual(0);
      expect(it.fpRate).toBeLessThanOrEqual(1);
      expect(it.mcRate).toBeLessThanOrEqual(1);
      expect(it.falsePositives).toBeLessThanOrEqual(it.correct);
    }
  });
});

describe('importer', () => {
  const physics = getDomain('physics')!;
  const item = probeItems(physics)[0];

  const makeExport = (name: string | undefined, id: string, createdAt = 1) => {
    const student = createSimulatedStudent(physics, { id, name: name ?? 'x', seed: 5 });
    const session = createSession(physics, { seed: 5 });
    const next = session.nextItem();
    if (next) session.record(student.respond(next));
    return {
      format: EXPORT_FORMAT,
      ...(name ? { studentName: name } : {}),
      session: { id, domainId: 'physics', createdAt, responses: [...session.responses], diagnosis: session.diagnosis(), repairs: {} },
    };
  };

  it('rejects invalid files with helpful messages', () => {
    expect(parseExportText('{', 'a.json').issues[0].message).toMatch(/valid JSON/);
    expect(parseExportText(JSON.stringify({ format: 'x/v9' }), 'b.json').issues[0].message).toMatch(/Unsupported format/);
    expect(parseExportText(JSON.stringify({ format: EXPORT_FORMAT, session: { domainId: 'chem', responses: [] } }), 'c.json').issues[0].message).toMatch(
      /Unknown subject/,
    );
    const noAnswers = { format: EXPORT_FORMAT, session: { domainId: 'physics', responses: [{ itemId: 'nope', answerId: 'a', reasonId: 'a', confidence: 3 }] } };
    expect(parseExportText(JSON.stringify(noAnswers), 'd.json').issues[0].kind).toBe('error');
  });

  it('accepts a single export and an array of exports', () => {
    const one = parseExportText(JSON.stringify(makeExport('Sam', 's1')), 'one.json');
    expect(one.students).toHaveLength(1);
    expect(one.students[0].name).toBe('Sam');
    const many = parseExportText(JSON.stringify([makeExport('A', 'a1'), makeExport('B', 'b1')]), 'many.json');
    expect(many.students.map((s) => s.name)).toEqual(['A', 'B']);
  });

  it('recomputes a missing diagnosis and says so', () => {
    const raw = makeExport('Mia', 'm1') as Record<string, unknown> & { session: Record<string, unknown> };
    delete raw.session.diagnosis;
    const r = parseExportText(JSON.stringify(raw), 'nodiag.json');
    expect(r.students).toHaveLength(1);
    expect(typeof r.students[0].diagnosis.traditionalScore).toBe('number');
    expect(r.issues[0]).toMatchObject({ kind: 'warning' });
  });

  it('dedupes by session id, keeps the newest retake, and labels unnamed students', () => {
    const first = parseExportText(JSON.stringify(makeExport('Sam', 's1', 1)), 'f').students;
    const again = parseExportText(JSON.stringify(makeExport('Sam', 's1', 1)), 'g').students;
    const retake = parseExportText(JSON.stringify(makeExport('sam', 's2', 5)), 'h').students;
    const anon = parseExportText(JSON.stringify(makeExport(undefined, 's3')), 'i').students;
    const m1 = mergeStudents([], first);
    const m2 = mergeStudents(m1.students, [...again, ...retake, ...anon]);
    expect(m2.students).toHaveLength(2);
    expect(m2.students.find((s) => s.key === 'imp-s2')).toBeDefined();
    expect(m2.students.some((s) => s.name === 'Student 1')).toBe(true);
    expect(m2.issues.length).toBe(2);
    expect(item).toBeDefined();
  });
});
