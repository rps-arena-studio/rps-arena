import { describe, expect, it } from 'vitest';
import { FINISHES, rollFinish } from '../src/ui/cosmetics';
import { nextRandom } from '../src/engine/rng';

describe('finitions de cartes', () => {
  it('les chances font 100 % et vont du plus commun au plus rare', () => {
    expect(FINISHES.reduce((a, f) => a + f.chance, 0)).toBeCloseTo(1, 9);
    for (let i = 1; i < FINISHES.length; i++) expect(FINISHES[i].chance).toBeLessThan(FINISHES[i - 1].chance);
    expect(FINISHES.at(-1)!.chance).toBeLessThanOrEqual(0.005);
  });

  it('le Full art est réservé aux unités, et reste très rare sur un grand tirage', () => {
    expect(rollFinish(() => 0.9999, false)).toBe('holo');
    expect(rollFinish(() => 0.9999, true)).toBe('full');
    const st = { seed: 42 }; const rng = () => nextRandom(st);
    const n = { normal: 0, stripe: 0, holo: 0, full: 0 };
    for (let i = 0; i < 100000; i++) n[rollFinish(rng, true)]++;
    expect(n.normal / 1e5).toBeGreaterThan(0.85);
    expect(n.full).toBeGreaterThan(100);
    expect(n.full).toBeLessThan(320);
  });
});
