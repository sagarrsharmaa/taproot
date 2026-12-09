import { describe, expect, it } from 'vitest';
import {
  addAcross,
  coins,
  compareFractions,
  decimal,
  denomName,
  difference,
  inversions,
  lcm,
  longerIsLargerOrder,
  mixedText,
  orderText,
  padded,
  parseDecimal,
  shorterIsLargerOrder,
  simplify,
  sumOverLcd,
  trueOrder,
  value,
} from './a-math';

describe('fractions', () => {
  it('compares exactly', () => {
    expect(compareFractions({ n: 1, d: 6 }, { n: 1, d: 8 })).toBeGreaterThan(0);
    expect(compareFractions({ n: 2, d: 4 }, { n: 1, d: 2 })).toBe(0);
    expect(compareFractions({ n: 3, d: 8 }, { n: 2, d: 5 })).toBeLessThan(0);
  });
  it('differences and sums over the LCD', () => {
    expect(difference({ n: 1, d: 6 }, { n: 1, d: 8 })).toEqual({ n: 1, d: 24 });
    expect(sumOverLcd({ n: 1, d: 2 }, { n: 1, d: 3 })).toEqual({ lcd: 6, aParts: 3, bParts: 2, sum: { n: 5, d: 6 } });
    expect(sumOverLcd({ n: 3, d: 4 }, { n: 1, d: 2 }).sum).toEqual({ n: 5, d: 4 });
    expect(lcm(7, 8)).toBe(56);
    expect(simplify({ n: 6, d: 8 })).toEqual({ n: 3, d: 4 });
    expect(mixedText({ n: 7, d: 6 })).toBe('1 1/6');
    expect(mixedText({ n: 4, d: 4 })).toBe('1');
  });
  it('add-across (the mediant) always lands between the two addends, so below the larger one', () => {
    for (let b = 2; b <= 8; b++)
      for (let a = 1; a < b; a++)
        for (let d = 2; d <= 8; d++)
          for (let c = 1; c < d; c++) {
            const m = value(addAcross({ n: a, d: b }, { n: c, d }));
            const lo = Math.min(a / b, c / d);
            const hi = Math.max(a / b, c / d);
            expect(m).toBeGreaterThanOrEqual(lo - 1e-12);
            expect(m).toBeLessThanOrEqual(hi + 1e-12);
            expect(m).toBeLessThan(a / b + c / d);
          }
  });
  it('names denominators', () => {
    expect(denomName(6)).toBe('sixths');
    expect(denomName(12, false)).toBe('twelfth');
    expect(denomName(63)).toBe('63ths');
  });
});

describe('decimals', () => {
  const set = ['0.5', '0.125', '0.45', '0.3'].map(decimal);
  it('parses only 0–1 with ≤ 3 places', () => {
    expect(parseDecimal('.5')?.milli).toBe(500);
    expect(parseDecimal('0.50')?.digits).toBe(2);
    expect(parseDecimal('1')?.milli).toBe(1000);
    expect(parseDecimal('1.000')?.milli).toBe(1000);
    expect(parseDecimal('1.5')).toBeNull();
    expect(parseDecimal('0.1234')).toBeNull();
    expect(parseDecimal('abc')).toBeNull();
    expect(parseDecimal('.')).toBeNull();
    expect(parseDecimal('0,25')?.milli).toBe(250);
  });
  it('produces the three orders used by the prediction options', () => {
    expect(orderText(trueOrder(set))).toBe('0.125 < 0.3 < 0.45 < 0.5');
    expect(orderText(longerIsLargerOrder(set))).toBe('0.3 < 0.5 < 0.45 < 0.125');
    expect(orderText(shorterIsLargerOrder(set))).toBe('0.125 < 0.45 < 0.3 < 0.5');
    expect(inversions(trueOrder(set))).toBe(0);
    expect(inversions(longerIsLargerOrder(set))).toBeGreaterThan(0);
    expect(inversions(shorterIsLargerOrder(set))).toBe(1);
  });
  it('pads and makes change', () => {
    expect(padded(decimal('0.3'))).toBe('0.300');
    expect(coins(decimal('0.125'))).toEqual({ dollars: 0, dimes: 1, pennies: 2, tenthsOfPenny: 5 });
    expect(coins(decimal('1'))).toEqual({ dollars: 1, dimes: 0, pennies: 0, tenthsOfPenny: 0 });
  });
});
