import { instinctSym, readOpponent } from './ai-read';
import { winChance } from './ai-value';
import { CARDS, HEROES } from './data';
import { cardBlockReason, resolveRound } from './engine';
import { nextRandom, shuffle } from './rng';
import {
  RULES, SYMS, other,
  type Choice, type GameState, type PlayerState, type Side, type Sym, type Target,
} from './types';

export type Difficulty = 'facile' | 'normal' | 'difficile';

export interface Level {
  /** Nombre de mains adverses plausibles imaginées avant de choisir. */
  worlds: number;
  /** Part des lectures prise en compte (0 = ne lit pas les habitudes de l'adversaire). */
  reading: number;
  /** Chance de jouer la manche à l'instinct : symbole peu réfléchi, coup approximatif. */
  instinct: number;
  /** À l'instinct, chance de suivre son habitude (que le joueur peut apprendre à lire), sinon hasard. */
  habit: number;
  /** Imprécision du coup joué à l'instinct (en chances de victoire). */
  blur: number;
  /** Chance d'oublier de jouer ses cartes cette manche. */
  forget: number;
}

export const LEVELS: Record<Difficulty, Level> = {
  facile: { worlds: 1, reading: 0, instinct: 1, habit: 0.6, blur: 0.12, forget: 0.45 },
  normal: { worlds: 2, reading: 0.4, instinct: 0.6, habit: 0.5, blur: 0.06, forget: 0.15 },
  difficile: { worlds: 6, reading: 1, instinct: 0, habit: 0, blur: 0, forget: 0 },
};

const clonePlayer = (p: PlayerState): PlayerState => ({
  ...p,
  deck: [...p.deck], hand: [...p.hand], relics: [...p.relics], discard: [...p.discard], history: [...p.history],
  units: p.units.map(u => ({ ...u })),
});
const clone = (g: GameState): GameState => ({ ...g, players: [clonePlayer(g.players[0]), clonePlayer(g.players[1])] });

/**
 * Une situation plausible vue par `side`. Le bot ne triche pas : la main, la pioche et le symbole
 * piégé de l'adversaire sont remplacés par un tirage au sort à partir de ce qui est public (le deck
 * de base du héros, moins les cartes vues). La pioche du bot est remélangée, il n'en connaît pas l'ordre.
 */
function imagine(g: GameState, side: Side, rng: { seed: number }): GameState {
  const w = clone(g);
  const me = w.players[side], foe = w.players[other(side)];
  const pool = [...HEROES[foe.hero].deck];
  for (const id of [...foe.discard, ...foe.relics, ...foe.units.map(u => u.defId)]) {
    const i = pool.indexOf(id);
    if (i >= 0) pool.splice(i, 1);
  }
  const unknown = shuffle(pool, rng);
  foe.hand = unknown.slice(0, foe.hand.length);
  foe.deck = unknown.slice(foe.hand.length);
  if (foe.trap) foe.trap = SYMS[Math.floor(nextRandom(rng) * 3)];
  me.deck = shuffle([...me.deck].sort(), rng);
  w.seed = 0;
  return w;
}

/** Tous les coups utiles de `side` : symbole, cible, unité, autre carte, symbole piégé, ultime. */
function options(g: GameState, side: Side): Choice[] {
  const p = g.players[side];
  const first = (kind: (id: string) => boolean) =>
    p.hand.map((id, i) => ({ id, i })).filter((c, k) => p.hand.indexOf(c.id) === k && kind(c.id));
  const units = first(id => CARDS[id].kind === 'unit');
  const cards = first(id => CARDS[id].kind !== 'unit');
  const targets: Target[] = [
    { type: 'hero' },
    ...g.players[other(side)].units.map(u => ({ type: 'unit' as const, uid: u.uid })),
  ];
  const out: Choice[] = [];
  for (const target of targets) {
    const playable = (c: { i: number }) => cardBlockReason(g, side, c.i, target) === null;
    for (const unit of [undefined, ...units.filter(playable)]) {
      const left = p.energy - (unit ? CARDS[unit.id].cost : 0);
      for (const card of [undefined, ...cards.filter(c => playable(c) && CARDS[c.id].cost <= left)]) {
        const traps = card && CARDS[card.id].needsSym ? SYMS : [undefined];
        for (const trapSym of traps) for (const ult of p.ult >= RULES.ultMax ? [false, true] : [false]) {
          for (const sym of SYMS) out.push({ sym, target, unit: unit?.i, card: card?.i, trapSym, ult });
        }
      }
    }
  }
  return out;
}

/** Chances de victoire de `side` si ces deux coups sont joués. */
function outcome(g: GameState, side: Side, mine: Choice, his: Choice): number {
  const w = clone(g);
  resolveRound(w, side === 0 ? [mine, his] : [his, mine], false);
  return winChance(w, side);
}

/** Pour chaque symbole, le meilleur coup de l'adversaire face à un joueur imprévisible. */
function bestReplies(g: GameState, foe: Side): Choice[] {
  const basic = SYMS.map((sym): Choice => ({ sym, target: { type: 'hero' } }));
  const best = new Map<Sym, { c: Choice; v: number }>();
  for (const c of options(g, foe)) {
    const v = basic.reduce((s, b) => s + outcome(g, foe, c, b), 0);
    const cur = best.get(c.sym);
    if (!cur || v > cur.v) best.set(c.sym, { c, v });
  }
  return SYMS.map(s => best.get(s)!.c);
}

/**
 * Stratégie mixte d'équilibre du jeu `m` (lignes : mes coups, colonnes : symboles adverses),
 * par appariement des regrets. C'est elle qui rend le bot imprévisible : aucun symbole adverse
 * ne doit le battre à coup sûr.
 */
function equilibrium(m: number[][], iterations = 400): number[] {
  const rows = m.length, cols = m[0].length;
  const rRow = new Array<number>(rows).fill(0), rCol = new Array<number>(cols).fill(0);
  const sum = new Array<number>(rows).fill(0);
  const mix = (r: number[]) => {
    const t = r.reduce((a, b) => a + b, 0);
    return t > 0 ? r.map(x => x / t) : r.map(() => 1 / r.length);
  };
  for (let it = 1; it <= iterations; it++) {
    const x = mix(rRow);
    const vCol = new Array<number>(cols).fill(0);
    for (let i = 0; i < rows; i++) if (x[i] > 0) for (let j = 0; j < cols; j++) vCol[j] += x[i] * m[i][j];
    const yOld = mix(rCol);
    const v0 = vCol.reduce((a, v, j) => a + v * yOld[j], 0);
    for (let j = 0; j < cols; j++) rCol[j] = Math.max(0, rCol[j] + v0 - vCol[j]);
    const y = mix(rCol);
    const vRow = m.map(r => r.reduce((a, v, j) => a + v * y[j], 0));
    const v = vRow.reduce((a, b, i) => a + b * x[i], 0);
    for (let i = 0; i < rows; i++) {
      rRow[i] = Math.max(0, rRow[i] + vRow[i] - v);
      sum[i] += it * x[i]; // les dernières itérations comptent plus
    }
  }
  return mix(sum);
}

function draw<T>(items: T[], weights: number[], rng: { seed: number }): T {
  let x = nextRandom(rng) * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((x -= weights[i]) <= 0) return items[i];
  return items[items.length - 1];
}

/** Mulligan du bot : il renvoie les cartes chères (3+), qu'il ne pourra pas jouer tôt. */
export function aiMulligan(g: GameState, side: Side): number[] {
  return g.players[side].hand.map((id, i) => (CARDS[id].cost >= 3 ? i : -1)).filter(i => i >= 0);
}

/**
 * Choix du bot : il simule ses coups possibles contre les meilleures réponses adverses dans
 * plusieurs situations plausibles, puis joue un mélange de coups difficile à contrer, orienté
 * par ce qu'il a lu des habitudes de l'adversaire.
 */
export function aiChoose(g: GameState, side: Side, diff: Difficulty | Level, rng: { seed: number }): Choice {
  const level = typeof diff === 'string' ? LEVELS[diff] : diff;
  const foe = other(side);
  let mine = options(g, side);
  if (nextRandom(rng) < level.forget) mine = mine.filter(c => c.unit === undefined && c.card === undefined);

  const value = mine.map(() => [0, 0, 0]);
  for (let k = 0; k < level.worlds; k++) {
    const world = imagine(g, side, rng);
    const replies = bestReplies(world, foe);
    mine.forEach((c, i) => replies.forEach((h, j) => { value[i][j] += outcome(world, side, c, h) / level.worlds; }));
  }

  if (nextRandom(rng) < level.instinct) {
    const sym = nextRandom(rng) < level.habit ? instinctSym(g, side) : SYMS[Math.floor(nextRandom(rng) * 3)];
    const mean = value.map(r => (r[0] + r[1] + r[2]) / 3);
    const top = Math.max(...mean.filter((_, i) => mine[i].sym === sym));
    return draw(mine, mean.map((v, i) => (mine[i].sym === sym ? Math.exp((v - top) / level.blur) : 0)), rng);
  }

  // L'adversaire joue selon ses habitudes avec la probabilité `trust`, sinon au pire pour nous.
  const { dist, trust } = readOpponent(g, foe);
  const t = trust * level.reading;
  const game = value.map(r => {
    const read = r[0] * dist.R + r[1] * dist.P + r[2] * dist.S;
    return r.map(v => t * read + (1 - t) * v);
  });
  return draw(mine, equilibrium(game), rng);
}
