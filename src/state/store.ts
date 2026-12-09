/**
 * Local persistence. Everything lives in this browser's localStorage —
 * no accounts, no server, no tracking.
 */
import type { DomainId } from '../content/schema';
import type { Diagnosis, ItemResponse } from '../engine/types';
import type { AiSettings } from '../ai/types';

export interface RepairRecord {
  misconceptionId: string;
  /** Prediction option id chosen in the lab (if the lab ran). */
  predictionId?: string;
  predictionCorrect?: boolean;
  /** Learner's own explanation after observing. */
  explanation?: string;
  /** Result of the transfer check items (true = all correct with correct reasons). */
  transferPassed?: boolean;
  transferResponses?: ItemResponse[];
  /** Teach-back with Sprout completed (Sprout "understood"). */
  taughtSprout?: boolean;
  completedAt?: number;
}

export interface SavedSession {
  id: string;
  domainId: DomainId;
  createdAt: number;
  responses: ItemResponse[];
  diagnosis: Diagnosis;
  repairs: Record<string, RepairRecord>;
}

const SESSIONS_KEY = 'taproot.sessions.v1';
const SETTINGS_KEY = 'taproot.settings.v1';

/** Default model for the optional Claude features. */
export const DEFAULT_MODEL = 'claude-opus-5-5';

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or unavailable — ignore */
  }
}

export function newId(prefix = 's'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function listSessions(): SavedSession[] {
  return read<SavedSession[]>(SESSIONS_KEY, []).sort((a, b) => b.createdAt - a.createdAt);
}

export function getSession(id: string | undefined): SavedSession | undefined {
  if (!id) return undefined;
  return listSessions().find((s) => s.id === id);
}

export function saveSession(session: SavedSession): void {
  const all = read<SavedSession[]>(SESSIONS_KEY, []).filter((s) => s.id !== session.id);
  all.push(session);
  write(SESSIONS_KEY, all);
}

export function updateRepair(sessionId: string, record: RepairRecord): SavedSession | undefined {
  const s = getSession(sessionId);
  if (!s) return undefined;
  s.repairs = { ...s.repairs, [record.misconceptionId]: { ...s.repairs[record.misconceptionId], ...record } };
  saveSession(s);
  return s;
}

export function clearAll(): void {
  localStorage.removeItem(SESSIONS_KEY);
}

export function getSettings(): AiSettings {
  return read<AiSettings>(SETTINGS_KEY, { model: DEFAULT_MODEL, enabled: false });
}

export function saveSettings(s: AiSettings): void {
  write(SETTINGS_KEY, s);
}
