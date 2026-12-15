import { describe, expect, it } from 'vitest';
import { CASH, leftToday, rewardWin, type Wallet } from '../src/ui/wallet';

describe('monnaie', () => {
  const empty: Wallet = { cash: 0, day: '', today: 0 };

  it('une victoire rapporte 25', () => {
    const { wallet, gained } = rewardWin(empty, '2026-12-15');
    expect(gained).toBe(CASH.perWin);
    expect(wallet).toEqual({ cash: 25, day: '2026-12-15', today: 25 });
  });

  it('les gains sont plafonnés à 100 par jour', () => {
    let w = empty;
    const gains: number[] = [];
    for (let i = 0; i < 6; i++) { const r = rewardWin(w, '2026-12-15'); w = r.wallet; gains.push(r.gained); }
    expect(gains).toEqual([25, 25, 25, 25, 0, 0]);
    expect(w.cash).toBe(100);
    expect(leftToday(w, '2026-12-15')).toBe(0);
  });

  it('le plafond repart à zéro le lendemain, le solde reste', () => {
    const full: Wallet = { cash: 340, day: '2026-12-15', today: 100 };
    expect(leftToday(full, '2026-12-16')).toBe(100);
    const { wallet, gained } = rewardWin(full, '2026-12-16');
    expect(gained).toBe(25);
    expect(wallet).toEqual({ cash: 365, day: '2026-12-16', today: 25 });
  });
});
