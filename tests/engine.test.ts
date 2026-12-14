import { describe, expect, it } from 'vitest';
import { newGame, resolveRound, startRound } from '../src/engine/engine';
import { aiChoose } from '../src/engine/ai';
import type { GameState, Side } from '../src/engine/types';

const hero = { type: 'hero' } as const;

function game(): GameState {
  const g = newGame(['colosse', 'assassin'], 42);
  // Mains vides pour des tests déterministes.
  g.players[0].hand = [];
  g.players[1].hand = [];
  return g;
}

describe('duel', () => {
  it('Pierre bat Ciseaux, avec affinité du Colosse', () => {
    const g = game();
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }], 0);
    expect(g.players[1].hp).toBe(22 - 7);
    expect(g.players[0].hp).toBe(22);
    expect(g.players[0].ult).toBe(20);
    expect(g.players[1].ult).toBe(10);
  });

  it('égalité : aucun dégât, +15 ultime', () => {
    const g = game();
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }], 0);
    expect(g.players[0].hp).toBe(22);
    expect(g.players[1].hp).toBe(22);
    expect(g.players[0].ult).toBe(15);
  });

  it('Feinte transforme une égalité en victoire', () => {
    const g = game();
    g.players[1].hand = ['feinte'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }], 0);
    expect(g.players[0].hp).toBe(22 - 5);
  });

  it('la Sentinelle intercepte les attaques sur le héros', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }], 0);
    startRound(g);
    resolveRound(g, [{ sym: 'S', target: hero }, { sym: 'P', target: hero }], 0);
    expect(g.players[1].hp).toBe(22);
    expect(g.players[1].units.length).toBe(0); // 5 PV, 5 dégâts
  });

  it('la Sentinelle ne bloque pas les sorts (Éclair)', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }], 0);
    startRound(g);
    g.players[0].hand = ['eclair'];
    resolveRound(g, [{ sym: 'P', target: hero, card: 0 }, { sym: 'P', target: hero }], 0);
    expect(g.players[1].hp).toBe(22 - 2);
  });

  it('Écrasement : le surplus d\'une victoire Pierre du Colosse passe au héros', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }], 0);
    startRound(g);
    // 7 dégâts (5 + affinité) sur la Sentinelle à 5 PV : 2 de surplus au héros.
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }], 0);
    expect(g.players[1].units.length).toBe(0);
    expect(g.players[1].hp).toBe(22 - 2);
  });

  it('Écrasement : pas de surplus sans Pierre ni pour un autre héros', () => {
    const g = newGame(['assassin', 'colosse'], 42);
    g.players[0].hand = [];
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }], 0);
    startRound(g);
    // L'Assassin gagne avec Pierre : 5 dégâts sur 5 PV, rien ne passe.
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }], 0);
    expect(g.players[1].units.length).toBe(0);
    expect(g.players[1].hp).toBe(22);
  });

  it('Embuscade posée se déclenche plus tard', () => {
    const g = game();
    g.players[0].hand = ['embuscade'];
    resolveRound(g, [{ sym: 'R', target: hero, card: 0, trapSym: 'P' }, { sym: 'R', target: hero }], 0);
    expect(g.players[0].trap).toBe('P');
    startRound(g);
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }], 0);
    expect(g.players[1].hp).toBe(22 - 3);
    expect(g.players[0].trap).toBeNull();
  });

  it('mort subite multiplie les dégâts', () => {
    const g = game();
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }], 190);
    expect(g.players[1].hp).toBe(22 - 11);
  });

  it('après 4:00, le premier duel non nul est décisif', () => {
    const g = game();
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }], 245);
    expect(g.winner).toBe(0);
  });

  it('une carte trop chère est ignorée', () => {
    const g = game();
    g.players[0].hand = ['golem'];
    g.players[0].energy = 1;
    resolveRound(g, [{ sym: 'R', target: hero, card: 0 }, { sym: 'R', target: hero }], 0);
    expect(g.players[0].units.length).toBe(0);
    expect(g.players[0].hand).toEqual(['golem']);
  });
});

describe('simulation', () => {
  it('bot contre bot : les parties se terminent toujours', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const g = newGame(['druide', 'assassin'], seed);
      const rng = { seed: seed * 7 };
      let t = 0;
      while (g.winner === null && t < 400) {
        const c0 = aiChoose(g, 0 as Side, 'normal', rng);
        const c1 = aiChoose(g, 1 as Side, 'difficile', rng);
        resolveRound(g, [c0, c1], t);
        t += 14;
        if (g.winner === null) startRound(g);
      }
      expect(g.winner).not.toBeNull();
    }
  });
});
