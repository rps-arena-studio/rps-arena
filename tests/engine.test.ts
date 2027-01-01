import { describe, expect, it } from 'vitest';
import { deckProblems, isSuddenDeath, mulligan, newGame, resolveRound, sanitizeChoice, startRound, timeLeft } from '../src/engine/engine';
import { RANK_IDS, RANK_MIN, RANKED, rankOf } from '../src/engine/ranks';
import { aiChoose } from '../src/engine/ai';
import { HEROES } from '../src/engine/data';
import { TUTORIAL } from '../src/ui/tutorial';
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
    expect(g.players[1].hp).toBe(23 - 7);
    expect(g.players[0].hp).toBe(22);
    expect(g.players[0].ult).toBe(20);
    expect(g.players[1].ult).toBe(10);
  });

  it('égalité : aucun dégât, +15 ultime', () => {
    const g = game();
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero }]);
    expect(g.players[0].hp).toBe(22);
    expect(g.players[1].hp).toBe(23);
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
    expect(g.players[1].hp).toBe(23);
    expect(g.players[1].units.length).toBe(0); // 5 PV, 5 dégâts
  });

  it('la Sentinelle ne bloque pas les sorts (Éclair)', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    startRound(g);
    g.players[0].hand = ['eclair'];
    resolveRound(g, [{ sym: 'P', target: hero, card: 0 }, { sym: 'P', target: hero }]);
    expect(g.players[1].hp).toBe(23 - 2);
  });

  it('Écrasement : le surplus d\'une victoire Pierre du Colosse passe au héros', () => {
    const g = game();
    g.players[1].hand = ['sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: hero, card: 0 }]);
    startRound(g);
    // 7 dégâts (5 + affinité) sur la Sentinelle à 5 PV : 2 de surplus au héros.
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].units.length).toBe(0);
    expect(g.players[1].hp).toBe(23 - 2);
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
    expect(g.players[1].hp).toBe(23 - 3);
    expect(g.players[0].trap).toBeNull();
  });

  it('mort subite multiplie les dégâts (3 dernières manches)', () => {
    const g = game();
    g.round = 13;
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].hp).toBe(23 - 11);
  });

  it('pas de mort subite avant la manche 13', () => {
    const g = game();
    g.round = 12;
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[1].hp).toBe(23 - 7);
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
    g.players[0].hp = g.players[1].hp = 10;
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

describe('effets chiffrés des cartes', () => {
  const unit = (uid: number, hp: number) =>
    ({ uid, defId: 'golem', name: 'Golem', sym: 'R' as const, hp, maxHp: hp, ability: 'golem' as const, slot: uid });

  it('la Dague inflige 4 dégâts à l’unité ciblée', () => {
    const g = game();
    g.players[1].hand = ['dague'];
    g.players[0].units = [unit(1, 5)];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'P', target: { type: 'unit', uid: 1 }, card: 0 }]);
    expect(g.players[0].units[0].hp).toBe(1);
  });

  it('le Faucheur inflige 3 dégâts à l’unité la plus faible quand on gagne avec Ciseaux', () => {
    const g = game();
    g.players[1].units = [{ ...unit(0, 4), defId: 'faucheur', sym: 'S', ability: 'faucheur' }];
    g.players[0].units = [unit(1, 5), unit(2, 4)];
    resolveRound(g, [{ sym: 'P', target: hero }, { sym: 'S', target: hero }]);
    expect(g.players[0].units.map(u => u.hp)).toEqual([5, 1]);
  });

  it('Floraison soigne 5 PV et invoque une Dryade', () => {
    const g = newGame(['druide', 'colosse'], 42);
    g.players[0].hp = 10;
    g.players[0].ult = 100;
    resolveRound(g, [{ sym: 'P', target: hero, ult: true }, { sym: 'S', target: hero }]);
    expect(g.players[0].hp).toBe(10 + 5 - 5);
    expect(g.players[0].units.map(u => u.defId)).toEqual(['dryade']);
  });
});

describe('tutoriel', () => {
  it('les coups demandés sont jouables et mènent au KO à la 4e manche', () => {
    const g = newGame([TUTORIAL.hero, TUTORIAL.foe], 1);
    for (const s of [0, 1] as Side[]) { g.players[s].hand = [...TUTORIAL.hands[s]]; g.players[s].deck = [...TUTORIAL.decks[s]]; }
    const hand = (id: string) => g.players[0].hand.indexOf(id);
    const me = [
      () => ({ sym: 'R' as const, target: hero, unit: hand('sentinelle') }),
      () => ({ sym: 'R' as const, target: { type: 'unit' as const, uid: g.players[1].units[0].uid }, unit: hand('golem'), card: hand('eclair') }),
      () => ({ sym: 'R' as const, target: hero, card: hand('embuscade'), trapSym: 'S' as const }),
      () => ({ sym: 'R' as const, target: hero, ult: true }),
    ];
    TUTORIAL.rounds.forEach((r, i) => {
      expect(g.winner).toBeNull();
      r.setup?.(g);
      const c = me[i](), ok = sanitizeChoice(g, 0, c);
      expect([ok.unit, ok.card]).toEqual(['unit' in c ? c.unit : undefined, 'card' in c ? c.card : undefined]);
      resolveRound(g, [c, r.bot(g)]);
      if (g.winner === null) startRound(g);
    });
    expect(g.winner).toBe(0);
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
  }, 60000);
});

describe('mulligan', () => {
  it('remplace les cartes choisies, garde la taille de la main, renvoie les autres dans le deck', () => {
    const g = newGame(['colosse', 'assassin'], 7);
    const p = g.players[0];
    const before = [...p.hand];
    const deckTop = p.deck.slice(0, 2);
    const done = mulligan(g, 0, [0, 2]);
    expect(done).toEqual([0, 2]);
    expect(p.hand).toEqual([deckTop[0], before[1], deckTop[1]]);
    expect(p.deck.length).toBe(12 - 3);
    expect([...p.hand, ...p.deck].sort()).toEqual([...HEROES.colosse.deck].sort());
  });

  it('une seule fois, et pas après la 1re manche', () => {
    const g = newGame(['colosse', 'assassin'], 7);
    mulligan(g, 0, []);
    expect(mulligan(g, 0, [0])).toEqual([]);
    resolveRound(g, [{ sym: 'R', target: hero }, { sym: 'R', target: hero }]);
    expect(mulligan(g, 1, [0])).toEqual([]);
  });

  it('ignore les index invalides ou en double', () => {
    const g = newGame(['druide', 'assassin'], 3);
    expect(mulligan(g, 1, [1, 1, 9, -1])).toEqual([1]);
  });

  it('même graine, même mulligan', () => {
    const a = newGame(['druide', 'colosse'], 11);
    const b = newGame(['druide', 'colosse'], 11);
    mulligan(a, 0, [0, 1, 2]);
    mulligan(b, 0, [0, 1, 2]);
    expect(a.players[0].deck).toEqual(b.players[0].deck);
  });
});

describe('Decks construits', () => {
  it('les decks de départ des héros sont valides', () => {
    for (const h of ['colosse', 'assassin', 'druide'] as const) expect(deckProblems(h, HEROES[h].deck)).toEqual([]);
  });

  it('refuse mauvaise taille, 3 exemplaires et carte d’un autre héros', () => {
    expect(deckProblems('colosse', HEROES.colosse.deck.slice(0, 11)).length).toBe(1);
    const triple = [...HEROES.colosse.deck.slice(0, 9), 'eclair', 'eclair', 'eclair'];
    expect(deckProblems('colosse', triple).some(p => p.includes('maximum'))).toBe(true);
    const voleur = [...HEROES.colosse.deck.slice(0, 11), 'dague'];
    expect(deckProblems('colosse', voleur).some(p => p.includes('réservée'))).toBe(true);
    expect(deckProblems('colosse', [...HEROES.colosse.deck.slice(0, 11), 'inconnue']).length).toBe(1);
  });

  it('newGame utilise le deck construit, et retombe sur le deck du héros s’il est invalide', () => {
    const perso = ['eclair', 'eclair', 'bouclier', 'bouclier', 'feinte', 'feinte', 'golem', 'golem', 'dryade', 'dryade', 'charge', 'charge'];
    const g = newGame(['colosse', 'druide'], 5, [perso]);
    const p = g.players[0];
    expect([...p.hand, ...p.deck].sort()).toEqual([...perso].sort());
    const h = newGame(['colosse', 'druide'], 5, [['eclair']]);
    expect([...h.players[0].hand, ...h.players[0].deck].sort()).toEqual([...HEROES.colosse.deck].sort());
  });
});

describe('une unité et une autre carte par manche', () => {
  it('pose une unité sur l’emplacement choisi et joue un sort dans la même manche', () => {
    const g = game();
    g.players[0].energy = 5;
    g.players[0].hand = ['golem', 'eclair'];
    resolveRound(g, [{ sym: 'P', target: hero, unit: 0, slot: 2, card: 1 }, { sym: 'P', target: hero }]);
    expect(g.players[0].units.map(u => [u.defId, u.slot])).toEqual([['golem', 2]]);
    expect(g.players[1].hp).toBe(23 - 2);
    expect(g.players[0].hand).toEqual([]);
    expect(g.players[0].energy).toBe(5 - 2 - 1);
  });

  it('refuse une deuxième unité passée comme « autre carte »', () => {
    const g = game();
    g.players[0].energy = 6;
    g.players[0].hand = ['dryade', 'sentinelle'];
    resolveRound(g, [{ sym: 'P', target: hero, unit: 0, card: 1 }, { sym: 'P', target: hero }]);
    expect(g.players[0].units.map(u => u.defId)).toEqual(['dryade']);
    expect(g.players[0].hand).toEqual(['sentinelle']);
  });

  it('ignore l’autre carte si l’énergie ne suffit pas pour les deux', () => {
    const g = game();
    g.players[0].energy = 2;
    g.players[0].hand = ['golem', 'eclair'];
    resolveRound(g, [{ sym: 'P', target: hero, unit: 0, card: 1 }, { sym: 'P', target: hero }]);
    expect(g.players[0].units.length).toBe(1);
    expect(g.players[1].hp).toBe(23);
    expect(g.players[0].hand).toEqual(['eclair']);
  });

  it('un emplacement déjà pris envoie l’unité sur le premier libre', () => {
    const g = game();
    g.players[0].energy = 9;
    g.players[0].hand = ['dryade', 'dryade'];
    resolveRound(g, [{ sym: 'P', target: hero, unit: 0, slot: 1 }, { sym: 'P', target: hero }]);
    g.players[0].energy = 9;
    resolveRound(g, [{ sym: 'P', target: hero, unit: 0, slot: 1 }, { sym: 'P', target: hero }]);
    expect(g.players[0].units.map(u => u.slot)).toEqual([0, 1]);
  });
});

describe('rangs du mode Classé', () => {
  it('8 rangs dans l’ordre, du Bronze au Gladiateur, à seuils croissants', () => {
    expect(RANK_IDS).toEqual(['bronze', 'silver', 'gold', 'platinum', 'diamond', 'centurion', 'champion', 'gladiator']);
    for (let i = 1; i < RANK_IDS.length; i++) expect(RANK_MIN[RANK_IDS[i]]).toBeGreaterThanOrEqual(RANK_MIN[RANK_IDS[i - 1]]);
  });
  it('Bronze à Diamant ont 3 divisions, de III à I', () => {
    expect(rankOf(0)).toEqual({ id: 'bronze', division: 3 });
    expect(rankOf(1099)).toEqual({ id: 'bronze', division: 1 });
    expect(rankOf(1100)).toEqual({ id: 'silver', division: 3 });
    expect(rankOf(1249)).toEqual({ id: 'silver', division: 1 });
    expect(rankOf(RANKED.startRating).id).toBe('silver');
    expect(rankOf(1699)).toEqual({ id: 'diamond', division: 1 });
  });
  it('Centurion et Champion sans division ; Gladiateur = cote de Champion + top du classement', () => {
    expect(rankOf(1700)).toEqual({ id: 'centurion', division: 0 });
    expect(rankOf(1900)).toEqual({ id: 'champion', division: 0 });
    expect(rankOf(1900, 1).id).toBe('gladiator');
    expect(rankOf(1900, RANKED.gladiatorSpots + 1).id).toBe('champion');
    expect(rankOf(1800, 1).id).toBe('centurion');
  });
});
