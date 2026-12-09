/**
 * Local import of student export files ("taproot-session/v1", docs/CONTRACTS.md §5).
 * Everything is parsed in the browser: nothing is uploaded, nothing is persisted.
 *
 * A file may contain one export object or an array of them (handy for a bulk export).
 * Stored diagnoses are used as-is when well-formed (so the teacher sees exactly what the
 * student saw); a missing or malformed diagnosis is recomputed from the responses.
 */
import { getDomain } from '../../content';
import type { DomainId } from '../../content/schema';
import { diagnose } from '../../engine';
import type { Confidence, Diagnosis, ItemResponse } from '../../engine/types';
import type { ClassStudent } from './classData';

export const EXPORT_FORMAT = 'taproot-session/v1';
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_STUDENTS = 400;

export type ImportIssueKind = 'error' | 'warning';

export interface ImportIssue {
  kind: ImportIssueKind;
  file: string;
  message: string;
}

export interface ParsedFile {
  students: ClassStudent[];
  issues: ImportIssue[];
}

type Json = unknown;

const isObj = (v: Json): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Validates one response; returns a cleaned copy or null. */
function cleanResponse(v: Json): ItemResponse | null {
  if (!isObj(v)) return null;
  const { itemId, answerId, reasonId, confidence } = v;
  if (typeof itemId !== 'string' || typeof answerId !== 'string' || typeof reasonId !== 'string') return null;
  if (!isNum(confidence) || ![1, 2, 3, 4].includes(confidence)) return null;
  const out: ItemResponse = { itemId, answerId, reasonId, confidence: confidence as Confidence };
  if (typeof v.reasonText === 'string') out.reasonText = v.reasonText.slice(0, 2000);
  if (typeof v.reasonMisconceptionId === 'string') out.reasonMisconceptionId = v.reasonMisconceptionId;
  if (isNum(v.timeMs)) out.timeMs = v.timeMs;
  return out;
}

function isDiagnosis(v: Json): v is Diagnosis {
  if (!isObj(v)) return false;
  return (
    isObj(v.concepts) &&
    isObj(v.misconceptions) &&
    Object.values(v.misconceptions).every(isNum) &&
    Array.isArray(v.rootCauses) &&
    v.rootCauses.every((r) => isObj(r) && (r.kind === 'misconception' || r.kind === 'gap') && typeof r.id === 'string' && isNum(r.probability)) &&
    Array.isArray(v.classified) &&
    v.classified.every((c) => isObj(c) && typeof c.itemId === 'string' && typeof c.cls === 'string') &&
    isNum(v.traditionalScore) &&
    isNum(v.understandingScore)
  );
}

function cleanName(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined;
  // Strip control characters; keep the name short.
  const s = v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 80);
  return s || undefined;
}

let anonCounter = 0;

/** Parses one export payload (already JSON-decoded). */
function parsePayload(raw: Json, file: string, index: number | null): { student?: ClassStudent; issue?: ImportIssue } {
  const where = index === null ? file : `${file} (entry ${index + 1})`;
  const fail = (message: string) => ({ issue: { kind: 'error' as const, file: where, message } });
  if (!isObj(raw)) return fail('Not a Taproot export — expected a JSON object.');
  if (raw.format !== EXPORT_FORMAT) {
    if (typeof raw.format === 'string') return fail(`Unsupported format “${raw.format.slice(0, 40)}”. Expected “${EXPORT_FORMAT}”.`);
    if (isObj(raw.session) || Array.isArray(raw.responses)) return fail(`Missing the “format” field. Ask the student to use “Export for teacher” on their report.`);
    return fail('Not a Taproot export — use the file from a student’s “Export for teacher” button.');
  }
  const session = raw.session;
  if (!isObj(session)) return fail('The export has no session data.');
  const domainId = session.domainId;
  const domain = typeof domainId === 'string' ? getDomain(domainId) : undefined;
  if (!domain) return fail(`Unknown subject “${String(domainId ?? '').slice(0, 30)}”.`);
  if (!Array.isArray(session.responses)) return fail('The session has no answers.');
  const responses = session.responses.map(cleanResponse);
  const valid = responses.filter((r): r is ItemResponse => r !== null);
  if (!valid.length) return fail('The session has no valid answers.');
  const itemIds = new Set(domain.items.map((i) => i.id));
  const known = valid.filter((r) => itemIds.has(r.itemId));
  if (!known.length) return fail(`None of the answers match the current ${domain.name} questions (the file may come from an older version).`);

  let diagnosis: Diagnosis;
  let note: string | undefined;
  if (isDiagnosis(session.diagnosis)) {
    diagnosis = session.diagnosis;
  } else {
    try {
      diagnosis = diagnose(domain, known, { seed: 1 });
      note = 'Diagnosis was missing or damaged, so it was recomputed from the answers.';
    } catch {
      return fail('Could not re-diagnose this session.');
    }
  }
  const dropped = valid.length - known.length + (responses.length - valid.length);
  const name = cleanName(raw.studentName);
  const id = typeof session.id === 'string' ? session.id.slice(0, 120) : undefined;
  const createdAt = isNum(session.createdAt) ? session.createdAt : undefined;
  anonCounter += 1;
  const student: ClassStudent = {
    key: `imp-${id ?? `anon-${anonCounter}`}`,
    name: name ?? '',
    domainId: domain.id as DomainId,
    responses: known,
    diagnosis,
    source: 'imported',
    fileName: file,
    createdAt,
  };
  const warnings: string[] = [];
  if (note) warnings.push(note);
  if (dropped > 0) warnings.push(`${dropped} answer${dropped === 1 ? '' : 's'} skipped (unknown or malformed question ids).`);
  return { student, issue: warnings.length ? { kind: 'warning', file: where, message: warnings.join(' ') } : undefined };
}

/** Parses the text of one file. */
export function parseExportText(text: string, file: string): ParsedFile {
  let json: Json;
  try {
    json = JSON.parse(text);
  } catch {
    return { students: [], issues: [{ kind: 'error', file, message: 'This file isn’t valid JSON.' }] };
  }
  const list = Array.isArray(json) ? json : [json];
  if (!list.length) return { students: [], issues: [{ kind: 'error', file, message: 'The file is an empty list.' }] };
  const students: ClassStudent[] = [];
  const issues: ImportIssue[] = [];
  list.slice(0, MAX_STUDENTS).forEach((raw, i) => {
    const r = parsePayload(raw, file, Array.isArray(json) ? i : null);
    if (r.student) students.push(r.student);
    if (r.issue) issues.push(r.issue);
  });
  if (list.length > MAX_STUDENTS) issues.push({ kind: 'warning', file, message: `Only the first ${MAX_STUDENTS} entries were read.` });
  return { students, issues };
}

/** Reads and parses browser File objects (entirely local). */
export async function parseFiles(files: File[]): Promise<ParsedFile> {
  const students: ClassStudent[] = [];
  const issues: ImportIssue[] = [];
  for (const f of files) {
    if (f.size > MAX_FILE_BYTES) {
      issues.push({ kind: 'error', file: f.name, message: `Too large (${(f.size / 1024 / 1024).toFixed(1)} MB). Student exports are a few KB.` });
      continue;
    }
    if (!/\.json$/i.test(f.name) && f.type && !/json/i.test(f.type)) {
      issues.push({ kind: 'error', file: f.name, message: 'Not a .json file. Student exports are named like taproot-physics-2026-12-09.json.' });
      continue;
    }
    let text: string;
    try {
      text = await f.text();
    } catch {
      issues.push({ kind: 'error', file: f.name, message: 'Could not read the file.' });
      continue;
    }
    const r = parseExportText(text, f.name);
    students.push(...r.students);
    issues.push(...r.issues);
  }
  return { students, issues };
}

/**
 * Merges newly parsed students into an existing imported class:
 * the same session id is skipped as a duplicate; the same named student in the same subject
 * keeps only their most recent session (a retake replaces the older one). Unnamed students
 * get stable "Student N" labels.
 */
export function mergeStudents(existing: ClassStudent[], incoming: ClassStudent[]): { students: ClassStudent[]; issues: ImportIssue[] } {
  const out = [...existing];
  const issues: ImportIssue[] = [];
  for (const s of incoming) {
    if (out.some((e) => e.key === s.key)) {
      issues.push({ kind: 'warning', file: s.fileName ?? 'file', message: `Already imported${s.name ? ` (${s.name})` : ''} — skipped the duplicate.` });
      continue;
    }
    if (s.name) {
      const norm = s.name.toLowerCase().replace(/\s+/g, ' ');
      const j = out.findIndex((e) => e.domainId === s.domainId && e.name.toLowerCase().replace(/\s+/g, ' ') === norm);
      if (j >= 0) {
        const older = (out[j].createdAt ?? 0) <= (s.createdAt ?? 0);
        issues.push({
          kind: 'warning',
          file: s.fileName ?? 'file',
          message: older ? `${s.name} had an earlier session — kept the newer one.` : `${s.name} already has a newer session — kept that one.`,
        });
        if (older) out[j] = s;
        continue;
      }
    }
    out.push(s);
  }
  // Stable labels for unnamed students, per subject.
  const counters = new Map<string, number>();
  for (const s of out) {
    if (s.name && !/^Student \d+$/.test(s.name)) continue;
    const k = (counters.get(s.domainId) ?? 0) + 1;
    counters.set(s.domainId, k);
    s.name = `Student ${k}`;
  }
  return { students: out, issues };
}
