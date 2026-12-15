import { describe, expect, it } from 'vitest';
import { CARDS } from '../src/engine/data';
import { nextRandom } from '../src/engine/rng';
import { addPack, canBeFull, emptyCollection, has, PACKS, PITY, progress, RANK, REFUND, rollPack, shownFinish, type Pull } from '../src/ui/packs';
import { credit, spend } from '../src/ui/wallet';

const seeded = (seed: number) => { const s = { seed }; return () => nextRandom(s); };

describe('paquets : contenu', () => {
  it('chaque paquet a la bonne taille et des cartes qui existent, la plus rare en dernier', () => {
    const rng = seeded(1);
    for (const id of ['basic', 'hero', 'mega'] as const) {
      for (let i = 0; i < 50; i++) {
        const p = rollPack(id, rng, 0, 'druide');
        expect(p).toHaveLength(PACKS[id].size);
        for (const c of p) expect(CARDS[c.id]).toBeDefined();
        for (let k = 1; k < p.length; k++) expect(RANK[p[k].finish]).toBeGreaterThanOrEqual(RANK[p[k - 1].finish]);
      }
    }
  });

  it('le paquet héros contient toujours une carte exclusive du héros choisi', () => {
    const rng = seeded(2);
    for (let i = 0; i < 100; i++) expect(rollPack('hero', rng, 0, 'assassin').some(c => CARDS[c.id].hero === 'assassin')).toBe(true);
  });

  it('le méga paquet contient au moins une Rayée', () => {
    const rng = seeded(3);
    for (let i = 0; i < 200; i++) expect(rollPack('mega', rng, 0).some(c => RANK[c.finish] >= RANK.stripe)).toBe(true);
  });

  it('jamais de Full art sur un sort, un piège ou une relique commune', () => {
    const rng = seeded(4);
    for (let i = 0; i < 3000; i++) for (const c of rollPack('basic', rng, 0)) if (c.finish === 'full') expect(canBeFull(c.id)).toBe(true);
  });

  it('les chances affichées sont respectées (sur 50 000 cartes)', () => {
    const rng = seeded(5);
    const n = { normal: 0, stripe: 0, holo: 0, full: 0 };
    // sinceHolo à 0 à chaque fois : on mesure le tirage brut, sans le filet anti-malchance.
    for (let i = 0; i < 10_000; i++) for (const c of rollPack('basic', rng, 0)) n[c.finish]++;
    expect(n.normal / 50_000).toBeGreaterThan(0.85);
    expect(n.normal / 50_000).toBeLessThan(0.89);
    expect(n.stripe / 50_000).toBeGreaterThan(0.09);
    expect(n.stripe / 50_000).toBeLessThan(0.11);
    expect((n.holo + n.full) / 50_000).toBeGreaterThan(0.024);
    expect((n.holo + n.full) / 50_000).toBeLessThan(0.036);
  });
});

describe('paquets : filet anti-malchance', () => {
  it(`au plus tard au ${PITY}e paquet, une Holographique est garantie`, () => {
    const rng = seeded(6);
    let col = emptyCollection();
    let worst = 0, dry = 0;
    for (let i = 0; i < 2000; i++) {
      const pulls = rollPack('basic', rng, col.sinceHolo);
      const lucky = pulls.some(p => RANK[p.finish] >= RANK.holo);
      dry = lucky ? 0 : dry + 1;
      worst = Math.max(worst, dry);
      col = addPack(col, pulls).col;
      expect(col.sinceHolo).toBe(dry);
    }
    expect(worst).toBeLessThan(PITY);
  });
});

describe('paquets : collection', () => {
  const p = (id: string, finish: Pull['finish']): Pull => ({ id, finish });

  it('une nouvelle finition est gardée, un doublon rend des billets', () => {
    const a = addPack(emptyCollection(), [p('golem', 'normal'), p('golem', 'holo'), p('golem', 'holo'), p('eclair', 'stripe')]);
    expect(a.results.map(r => r.isNew)).toEqual([false, true, false, true]);
    expect(a.refund).toBe(REFUND.normal + REFUND.holo);
    expect(a.col.owned.golem.holo).toBe(2);
    expect(has(a.col, 'eclair', 'stripe')).toBe(true);
    expect(has(a.col, 'eclair', 'holo')).toBe(false);
    expect(a.col.opened).toBe(1);
    expect(a.col.sinceHolo).toBe(0);
  });

  it('en jeu : la finition choisie si on la possède, sinon la plus rare', () => {
    let col = addPack(emptyCollection(), [p('golem', 'stripe'), p('golem', 'holo')]).col;
    expect(shownFinish(col, 'golem')).toBe('holo');
    col = { ...col, equip: { golem: 'stripe' } };
    expect(shownFinish(col, 'golem')).toBe('stripe');
    col = { ...col, equip: { golem: 'full' } };
    expect(shownFinish(col, 'golem')).toBe('holo');
    expect(shownFinish(col, 'eclair')).toBe('normal');
  });

  it("l'avancement compte les finitions spéciales possibles", () => {
    const { got, total } = progress(addPack(emptyCollection(), [p('golem', 'full'), p('eclair', 'holo')]).col);
    expect(got).toBe(2);
    const ids = Object.keys(CARDS);
    expect(total).toBe(ids.length * 2 + ids.filter(canBeFull).length);
  });
});

describe('billets', () => {
  it('on ne dépense que ce qu’on a', () => {
    const w = { cash: 120, day: '', today: 0 };
    expect(spend(w, 100)?.cash).toBe(20);
    expect(spend(w, 150)).toBeNull();
    expect(credit(w, 30).cash).toBe(150);
    expect(credit(w, -5).cash).toBe(120);
  });
});
