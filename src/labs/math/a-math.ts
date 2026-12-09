/**
 * Pure math for the labs-math-a Conflict Labs (fraction-compare, fraction-add, decimal-zoom).
 * Everything here is exact integer arithmetic where it matters (no float comparisons for ordering),
 * so the simulations and the prediction options are computed from one source of truth.
 */

/* ───────── integers & fractions ───────── */

export function gcd(a: number, b: number): number {
  a = Math.abs(Math.round(a));
  b = Math.abs(Math.round(b));
  while (b) [a, b] = [b, a % b];
  return a || 1;
}

export function lcm(a: number, b: number): number {
  return Math.abs(Math.round(a * b)) / gcd(a, b);
}

export interface Fraction {
  n: number;
  d: number;
}

export const frac = (n: number, d: number): Fraction => ({ n, d });
export const value = (f: Fraction) => f.n / f.d;
export const fracText = (f: Fraction) => `${f.n}/${f.d}`;

export function simplify(f: Fraction): Fraction {
  const g = gcd(f.n, f.d);
  return { n: f.n / g, d: f.d / g };
}

/** Exact comparison: negative if a < b, 0 if equal, positive if a > b. */
export function compareFractions(a: Fraction, b: Fraction): number {
  return a.n * b.d - b.n * a.d;
}

/** a − b over the least common denominator, simplified. */
export function difference(a: Fraction, b: Fraction): Fraction {
  const d = lcm(a.d, b.d);
  return simplify({ n: Math.abs(a.n * (d / a.d) - b.n * (d / b.d)), d });
}

/** a + b expressed over the least common denominator (NOT simplified, so the "re-cut" pieces are visible). */
export function sumOverLcd(a: Fraction, b: Fraction): { lcd: number; aParts: number; bParts: number; sum: Fraction } {
  const lcd = lcm(a.d, b.d);
  const aParts = a.n * (lcd / a.d);
  const bParts = b.n * (lcd / b.d);
  return { lcd, aParts, bParts, sum: { n: aParts + bParts, d: lcd } };
}

/** The "add the tops, add the bottoms" answer — mathematically the mediant. */
export function addAcross(a: Fraction, b: Fraction): Fraction {
  return { n: a.n + b.n, d: a.d + b.d };
}

/** Mixed-number text for an improper fraction, e.g. 7/6 → "1 1/6". */
export function mixedText(f: Fraction): string {
  const s = simplify(f);
  if (s.n < s.d) return fracText(s);
  const whole = Math.floor(s.n / s.d);
  const rest = s.n % s.d;
  return rest ? `${whole} ${rest}/${s.d}` : String(whole);
}

const DENOM_WORDS: Record<number, [string, string]> = {
  1: ['whole', 'wholes'],
  2: ['half', 'halves'],
  3: ['third', 'thirds'],
  4: ['fourth', 'fourths'],
  5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'],
  7: ['seventh', 'sevenths'],
  8: ['eighth', 'eighths'],
  9: ['ninth', 'ninths'],
  10: ['tenth', 'tenths'],
  11: ['eleventh', 'elevenths'],
  12: ['twelfth', 'twelfths'],
  14: ['fourteenth', 'fourteenths'],
  15: ['fifteenth', 'fifteenths'],
  16: ['sixteenth', 'sixteenths'],
  18: ['eighteenth', 'eighteenths'],
  20: ['twentieth', 'twentieths'],
  21: ['twenty-first', 'twenty-firsts'],
  24: ['twenty-fourth', 'twenty-fourths'],
  28: ['twenty-eighth', 'twenty-eighths'],
  30: ['thirtieth', 'thirtieths'],
  35: ['thirty-fifth', 'thirty-fifths'],
  40: ['fortieth', 'fortieths'],
  42: ['forty-second', 'forty-seconds'],
  56: ['fifty-sixth', 'fifty-sixths'],
};

/** "sixths", "twelfths", … (falls back to "56ths" style for anything unusual). */
export function denomName(d: number, plural = true): string {
  const w = DENOM_WORDS[d];
  if (w) return plural ? w[1] : w[0];
  return `${d}${plural ? 'ths' : 'th'}`;
}

/* ───────── decimals ───────── */

export interface Decimal {
  /** Canonical text as the learner would write it, e.g. "0.45". */
  text: string;
  /** Exact value in thousandths (0…1000) — all ordering uses this integer. */
  milli: number;
  /** Number of digits after the decimal point (0–3). */
  digits: number;
  value: number;
}

/**
 * Parses a decimal between 0 and 1 with at most three decimal places.
 * Accepts "0.5", ".5", "0.50", "1", "1.0", "0". Returns null for anything else.
 */
export function parseDecimal(raw: string): Decimal | null {
  const s = raw.trim().replace(',', '.');
  const m = /^(0|1)?(?:\.(\d{0,3}))?$/.exec(s);
  if (!m || s === '' || s === '.') return null;
  const whole = m[1] === '1' ? 1 : 0;
  const frac = m[2] ?? '';
  const milli = whole * 1000 + Number((frac + '000').slice(0, 3));
  if (milli > 1000) return null;
  const text = `${whole}${frac ? `.${frac}` : ''}`;
  return { text, milli, digits: frac.length, value: milli / 1000 };
}

export function decimal(text: string): Decimal {
  const d = parseDecimal(text);
  if (!d) throw new Error(`Not a lab decimal: ${text}`);
  return d;
}

/** The digits after the point, read as a whole number ("0.125" → 125, "0.3" → 3). */
export function digitsAsWhole(d: Decimal): number {
  const after = d.text.split('.')[1] ?? '';
  return after ? Number(after) : 0;
}

/** Correct order, smallest first (stable for equal values). */
export function trueOrder(set: Decimal[]): Decimal[] {
  return [...set].sort((a, b) => a.milli - b.milli);
}

/**
 * "Longer decimals are larger" (math.mc.longer-decimal-larger): the digits after the point are
 * read as a whole number, so 0.125 (“125”) beats 0.45 (“45”) beats 0.5 (“5”).
 */
export function longerIsLargerOrder(set: Decimal[]): Decimal[] {
  return [...set].sort((a, b) => digitsAsWhole(a) - digitsAsWhole(b) || a.digits - b.digits);
}

/**
 * "Shorter decimals are larger" (math.mc.shorter-decimal-larger): tenths beat hundredths beat
 * thousandths, so any one-digit decimal beats any two-digit one; within a length, compare digits.
 */
export function shorterIsLargerOrder(set: Decimal[]): Decimal[] {
  return [...set].sort((a, b) => b.digits - a.digits || digitsAsWhole(a) - digitsAsWhole(b));
}

export const orderText = (order: Decimal[]) => order.map((d) => d.text).join(' < ');

/** Number of crossing pairs between a proposed order and the true positions (Kendall inversions). */
export function inversions(order: Decimal[]): number {
  let n = 0;
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) if (order[i].milli > order[j].milli) n++;
  return n;
}

/** Pads to three places: "0.3" → "0.300". */
export function padded(d: Decimal): string {
  const [w, f = ''] = d.text.split('.');
  return `${w}.${(f + '000').slice(0, 3)}`;
}

/** Money breakdown of a value in [0, 1] dollars: dimes, pennies, and tenths of a penny. */
export function coins(d: Decimal): { dollars: number; dimes: number; pennies: number; tenthsOfPenny: number } {
  const dollars = Math.floor(d.milli / 1000);
  const rest = d.milli % 1000;
  return { dollars, dimes: Math.floor(rest / 100), pennies: Math.floor((rest % 100) / 10), tenthsOfPenny: rest % 10 };
}

/** Value in centimetres as text, e.g. 0.125 → "12.5". */
export function cmText(d: Decimal): string {
  const cm = d.milli / 10;
  return Number.isInteger(cm) ? String(cm) : cm.toFixed(1);
}

/** Value in cents as text, e.g. 0.125 → "12.5". */
export const centsText = cmText;
