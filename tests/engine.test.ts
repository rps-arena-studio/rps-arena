import { describe, expect, it } from 'vitest';
import { isSuddenDeath, newGame, resolveRound, startRound, timeLeft } from '../src/engine/engine';
import { aiChoose } from '../src/engine/ai';
import { ROUND_SECONDS, TIMING, type GameState, type Side } from '../src/engine/types';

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
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].hp).toBe(22 - 7);
    expect(g.players[0].hp).toBe(22);
    expect(g.players[0].ult).toBe(20);
    expect(g.players[1].ult).toBe(10);
  });

  it('égalité : aucun dégât, +15 ultime', () => {
    const g = game();
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }]);
    expect(g.players[0].hp).toBe(22);
    expect(g.players[1].hp).toBe(22);
    expect(g.players[0].ult).toBe(15);
  });

  it('Feinte transforme une égalité en victoire', () => {
    const g = game();
    g.players[1].hand = ['feinte'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    expect(g.players[0].hp).toBe(22 - 5);
  });

  it('la Sentinelle intercepte les attaques sur le héros', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    startRound(g);
    resolveRound(g, [{ sym: 'S', target: hero }, { sym: 'P', target: hero }]);
    expect(g.players[1].hp).toBe(22);
    expect(g.players[1].units.length).toBe(0); // 5 PV, 5 dégâts
  });

  it('la Sentinelle ne bloque pas les sorts (Éclair)', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    startRound(g);
    g.players[0].hand = ['eclair'];
    resolveRound(g, [{ sym: 'P', target: hero, card: 0 }, { sym: 'P', target: hero }]);
    expect(g.players[1].hp).toBe(22 - 2);
  });

  it('Écrasement : le surplus d\'une victoire Pierre du Colosse passe au héros', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    startRound(g);
    // 7 dégâts (5 + affinité) sur la Sentinelle à 5 PV : 2 de surplus au héros.
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].units.length).toBe(0);
    expect(g.players[1].hp).toBe(22 - 2);
  });

  it('Écrasement : pas de surplus sans Pierre ni pour un autre héros', () => {
    const g = newGame(['assassin', 'colosse'], 42);
    g.players[0].hand = [];
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    startRound(g);
    // L'Assassin gagne avec Pierre : 5 dégâts sur 5 PV, rien ne passe.
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].units.length).toBe(0);
    expect(g.players[1].hp).toBe(22);
  });

  it('Embuscade posée se déclenche plus tard', () => {
    const g = game();
    g.players[0].hand = ['embuscade'];
    resolveRound(g, [{ sym: 'R', target: hero, card: 0, trapSym: 'P' }, { sym: 'R', target: hero }]);
    expect(g.players[0].trap).toBe('P');
    startRound(g);
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }]);
    expect(g.players[1].hp).toBe(22 - 3);
    expect(g.players[0].trap).toBeNull();
  });

  it('mort subite multiplie les dégâts (3 dernières manches)', () => {
    const g = game();
    g.round = 13;
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].hp).toBe(22 - 11);
  });

  it('pas de mort subite avant la manche 13', () => {
    const g = game();
    g.round = 12;
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].hp).toBe(22 - 7);
  });

  it('fin du chrono : le héros avec le moins de PV perd', () => {
    const g = game();
    g.round = 15;
    g.players[0].hp = 10;
    g.players[1].hp = 20;
    const steps = resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }]);
    expect(g.winner).toBe(1);
    expect(steps.map(x => x.ev)).toContainEqual({ t: 'timeout', hp: [10, 20] });
  });

  it('KO à la dernière manche : le KO compte, pas le chrono', () => {
    const g = game();
    g.round = 15;
    g.players[0].hp = 30;
    g.players[1].hp = 5;
    g.players[0].maxHp = 30;
    const steps = resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.winner).toBe(0);
    expect(steps.some(x => x.ev.t === 'timeout')).toBe(false);
  });

  it('fin du chrono à PV égaux : match nul', () => {
    const g = game();
    g.round = 15;
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }]);
    expect(g.winner).toBe('draw');
  });

  it('une partie dure au plus 15 manches de 12 s, soit 3:00', () => {
    expect(ROUND_SECONDS * TIMING.rounds).toBe(180);
    expect(timeLeft(1)).toBe(180);
    expect(timeLeft(13, 6)).toBe(30);
    expect(isSuddenDeath(12)).toBe(false);
    expect(isSuddenDeath(13)).toBe(true);
  });

  it('deck vide : les sorts joués sont remélangés, pas les unités', () => {
    const g = game();
    g.players[0].deck = [];
    g.players[0].hand = ['golem', 'eclair'];
    g.players[0].energy = 5;
    resolveRound(g, [{ sym: 'P', target: hero, card: 0 }, { sym: 'P', target: hero }]);
    expect(g.players[0].discard).toEqual([]);
    startRound(g);
    resolveRound(g, [{ sym: 'P', target: hero, card: 0 }, { sym: 'P', target: hero }]);
    expect(g.players[0].discard).toEqual(['eclair']);
    startRound(g);
    expect(g.players[0].hand).toEqual(['eclair']);
    expect(g.players[0].deck).toEqual([]);
    expect(g.players[0].discard).toEqual([]);
  });

  it('une carte trop chère est ignorée', () => {
    const g = game();
    g.players[0].hand = ['golem'];
    g.players[0].energy = 1;
    resolveRound(g, [{ sym: 'R', target: hero, card: 0 }, { sym: 'R', target: hero }]);
    expect(g.players[0].units.length).toBe(0);
    expect(g.players[0].hand).toEqual(['golem']);
  });
});

describe('simulation', () => {
  it('bot contre bot : les parties se terminent toujours', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const g = newGame(['druide', 'assassin'], seed);
      const rng = { seed: seed * 7 };
      while (g.winner === null) {
        const c0 = aiChoose(g, 0 as Side, 'normal', rng);
        const c1 = aiChoose(g, 1 as Side, 'difficile', rng);
        resolveRound(g, [c0, c1]);
        if (g.winner === null) startRound(g);
      }
      expect(g.winner).not.toBeNull();
      expect(g.round).toBeLessThanOrEqual(TIMING.rounds);
    }
  });
});
