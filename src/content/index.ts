import type { Domain, DomainId, Item, Misconception, Concept } from './schema';
import { physics } from './physics';
import { math } from './math';
import { biology } from './biology';

export const DOMAINS: Domain[] = [math, physics, biology];

export function getDomain(id: string): Domain | undefined {
  return DOMAINS.find((d) => d.id === id);
}

export function findMisconception(id: string): { domain: Domain; misconception: Misconception } | undefined {
  for (const domain of DOMAINS) {
    const misconception = domain.misconceptions.find((m) => m.id === id);
    if (misconception) return { domain, misconception };
  }
  return undefined;
}

export function findConcept(id: string): { domain: Domain; concept: Concept } | undefined {
  for (const domain of DOMAINS) {
    const concept = domain.concepts.find((c) => c.id === id);
    if (concept) return { domain, concept };
  }
  return undefined;
}

export function findItem(id: string): { domain: Domain; item: Item } | undefined {
  for (const domain of DOMAINS) {
    const item = domain.items.find((i) => i.id === id);
    if (item) return { domain, item };
  }
  return undefined;
}

/** Items carrying an option tagged with this misconception (useful for transfer checks). */
export function itemsForMisconception(domain: Domain, misconceptionId: string): Item[] {
  return domain.items.filter(
    (it) =>
      it.answers.some((o) => o.misconceptionId === misconceptionId) ||
      it.reasons.some((o) => o.misconceptionId === misconceptionId),
  );
}

export type { Domain, DomainId };
