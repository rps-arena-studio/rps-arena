import { describe, expect, it } from 'vitest';
import { aiChoose, type Difficulty } from '../src/engine/ai';
import { readOpponent } from '../src/engine/ai-read';
import { newGame, resolveRound, sanitizeChoice, startRound } from '../src/engine/engine';
import type { GameState, HeroId, Sym, Unit } from '../src/engine/types';

const LEVELS: Difficulty[] = ['facile', 'normal', 'difficile'];

const unit = (uid: number, hp: number, sym: Sym = 'R'): Unit =>
  ({ uid, defId: 'golem', name: 'Golem', sym, hp, maxHp: 6, ability: 'golem', slot: uid % 3 });

/** Une partie avancée de quelques manches, avec des cartes en main des deux côtés. */
function midGame(seed: number, bot: HeroId = 'druide'): GameState {
  const g = newGame(['colosse', bot], seed);
  const rng = { seed };
  for (let i = 0; i < 4 && g.winner === null; i++) {
    resolveRound(g, [aiChoose(g, 0, 'normal', rng), aiChoose(g, 1, 'normal', rng)]);
    if (g.winner === null) startRound(g);
  }
  return g;
}

describe('bot', () => {
  it('ne triche pas : changer ce qui lui est caché ne change pas son choix', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const g = midGame(seed);
      if (g.winner !== null) continue;
      g.players[0].trap = 'R';
      const h = structuredClone(g);
      h.players[0].hand = h.players[0].hand.map(() => 'charge');
      h.players[0].deck = h.players[0].deck.map(() => 'eclair');
      h.players[0].trap = 'S';
      h.players[1].deck.reverse();
      h.seed = 999;
      for (const d of LEVELS) {
        expect(aiChoose(h, 1, d, { seed })).toEqual(aiChoose(g, 1, d, { seed }));
      }
    }
  });

  it('ne modifie pas la partie et ne propose que des coups valides', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const g = midGame(seed);
      if (g.winner !== null) continue;
      const before = structuredClone(g);
      for (const d of LEVELS) {
        const c = aiChoose(g, 1, d, { seed });
        const ok = sanitizeChoice(g, 1, c);
        expect([ok.target, ok.unit, ok.card]).toEqual([c.target, c.unit, c.card]);
      }
      expect(g).toEqual(before);
    }
  });

  // L'Assassin est le héros qui chasse les unités (Dague, Lames jumelles).
  it('vise régulièrement les unités avec l\'Assassin, mais le héros quand il peut l\'achever', () => {
    let aimed = 0, seen = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const g = midGame(seed, 'assassin');
      if (g.winner !== null || g.players[0].units.length === 0) continue;
      seen++;
      if (aiChoose(g, 1, 'difficile', { seed }).target.type === 'unit') aimed++;
      g.players[0].hp = 2;
      g.players[0].units = [unit(50, 5), unit(51, 5)];
      expect(aiChoose(g, 1, 'difficile', { seed }).target.type).toBe('hero');
    }
    expect(seen).toBeGreaterThan(20);
    expect(aimed / seen).toBeGreaterThan(0.15);
  });

  it('repère un joueur qui répète le même symbole, et se méfie d\'un joueur imprévisible', () => {
    const g = newGame(['colosse', 'assassin'], 1);
    g.players[0].history = ['P', 'P', 'P', 'P', 'P', 'P'];
    g.players[1].history = ['R', 'S', 'P', 'R', 'S', 'P'];
    const r = readOpponent(g, 0);
    expect(r.dist.P).toBeGreaterThan(0.5);
    expect(r.trust).toBeGreaterThan(0.8);
    expect(readOpponent(newGame(['colosse', 'assassin'], 1), 0).trust).toBeLessThan(0.5);
  });
});
