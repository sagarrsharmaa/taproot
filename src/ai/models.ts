import { DEFAULT_MODEL } from '../state/store';

export interface AiModelOption {
  id: string;
  label: string;
  /** One or two words for compact UIs (e.g. a select option). */
  short: string;
  blurb: string;
}

/** Models offered in Settings. All support structured outputs + `output_config.effort`. */
export const AI_MODELS: AiModelOption[] = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5', short: 'recommended', blurb: 'Opus gives Sprout the most thoughtful, natural teach-back' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5', short: 'balanced', blurb: 'Sonnet balances speed and depth' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5', short: 'fastest', blurb: 'Haiku is the fastest and lowest-cost option' },
];

export function resolveModel(model: string | undefined): string {
  const m = (model ?? '').trim();
  return m || DEFAULT_MODEL;
}

export function modelLabel(id: string | undefined): string {
  const m = resolveModel(id);
  return AI_MODELS.find((x) => x.id === m)?.label ?? m;
}
