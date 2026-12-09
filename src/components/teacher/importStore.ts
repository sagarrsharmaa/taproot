/**
 * In-memory store for imported student results. Deliberately NOT persisted: the data lives only
 * in this tab's memory (it survives navigating to a lab and back, but a reload clears it).
 */
import { useSyncExternalStore } from 'react';
import type { ClassStudent } from './classData';

let students: ClassStudent[] = [];
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

export function getImported(): ClassStudent[] {
  return students;
}

export function setImported(next: ClassStudent[]): void {
  students = next;
  emit();
}

export function clearImported(): void {
  students = [];
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useImported(): ClassStudent[] {
  return useSyncExternalStore(subscribe, getImported, getImported);
}
