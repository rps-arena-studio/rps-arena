import { HEROES } from './data';
import { BEATS, COUNTER, SYMS, type GameState, type Side, type Sym, other } from './types';

// Lecture de l'adversaire à partir des symboles déjà révélés, comme le ferait un humain attentif.

export type Dist = Record<Sym, number>;

const peak = (s: Sym | undefined, strength = 0.6): Dist => {
  const rest = s ? (1 - strength) / 2 : 1 / 3;
  return { R: s === 'R' ? strength : rest, P: s === 'P' ? strength : rest, S: s === 'S' ? strength : rest };
};

const fromCounts = (syms: Sym[]): Dist => {
  const n: Dist = { R: 1, P: 1, S: 1 };
  for (const s of syms) n[s]++;
  const t = n.R + n.P + n.S;
  return { R: n.R / t, P: n.P / t, S: n.S / t };
};

/** `his` : symboles de celui qu'on lit ; `mine` : ceux de son adversaire, mêmes manches. */
type Habit = (his: Sym[], mine: Sym[]) => Dist;

const last = <T>(a: T[]): T | undefined => a[a.length - 1];

/** Réflexe humain classique : on rejoue un symbole gagnant, sinon on joue ce qui bat le dernier symbole adverse. */
const reflex = (his: Sym[], mine: Sym[]): Sym | undefined => {
  const h = last(his), m = last(mine);
  return h && m && (BEATS[h] === m ? h : COUNTER[m]);
};

/** Le symbole que `side` joue par réflexe (le symbole de son héros à la 1re manche). */
export function instinctSym(g: GameState, side: Side): Sym {
  const p = g.players[side];
  return reflex(p.history, g.players[other(side)].history) ?? HEROES[p.hero].sym;
}

const HABITS: Habit[] = [
  (his, mine) => peak(reflex(his, mine)),
  // Il a un symbole préféré.
  his => fromCounts(his),
  // Après un symbole donné, il enchaîne souvent avec le même.
  his => fromCounts(his.slice(1).filter((_, i) => his[i] === last(his))),
  // Il réagit à ce que l'autre vient de jouer.
  (his, mine) => fromCounts(his.slice(1).filter((_, i) => mine[i] === last(mine))),
  // Il rejoue le même symbole.
  his => peak(last(his)),
  // Il joue ce qui aurait battu son propre dernier symbole, ou celui de l'autre.
  his => peak(his.length ? COUNTER[last(his)!] : undefined),
  (_, mine) => peak(mine.length ? COUNTER[last(mine)!] : undefined),
  // Il contre le symbole préféré de l'autre.
  (_, mine) => {
    const d = fromCounts(mine);
    return { P: d.R, S: d.P, R: d.S };
  },
];

/**
 * Prédit le prochain symbole de `side`. Chaque habitude possible est notée sur les manches déjà
 * jouées ; celles qui ont bien prédit pèsent plus. `trust` (0 à 1) dit à quel point le joueur est
 * lisible : proche de 0 tant que rien ne prédit mieux que le hasard.
 */
export function readOpponent(g: GameState, side: Side): { dist: Dist; trust: number } {
  const his = g.players[side].history;
  const mine = g.players[other(side)].history;
  const fav: Habit = () => peak(HEROES[g.players[side].hero].sym, 0.5);
  const habits = [...HABITS, fav];
  // Départ prudent : on suppose un joueur imprévisible jusqu'à preuve du contraire.
  let wRandom = 0.6;
  const w = habits.map(() => 0.4 / habits.length);
  for (let i = 0; i < his.length; i++) {
    const h = his.slice(0, i), m = mine.slice(0, i);
    wRandom *= 1 / 3;
    habits.forEach((f, k) => { w[k] *= f(h, m)[his[i]]; });
  }
  const readable = w.reduce((a, b) => a + b, 0);
  const dist: Dist = { R: 0, P: 0, S: 0 };
  habits.forEach((f, k) => {
    const d = f(his, mine);
    for (const s of SYMS) dist[s] += (w[k] / readable) * d[s];
  });
  return { dist, trust: readable / (readable + wRandom) };
}
