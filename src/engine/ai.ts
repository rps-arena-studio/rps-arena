import { CARDS, HEROES } from './data';
import { cardBlockReason, estimateWinDamage } from './engine';
import { nextRandom } from './rng';
import {
  BEATS, RULES, SYMS, other,
  type Choice, type GameState, type Side, type Sym, type Target,
} from './types';

export type Difficulty = 'facile' | 'normal' | 'difficile';

const NOISE: Record<Difficulty, number> = { facile: 0.6, normal: 0.25, difficile: 0.1 };
const LEVEL2: Record<Difficulty, number> = { facile: 0, normal: 0.2, difficile: 0.35 };
const TEMP: Record<Difficulty, number> = { facile: 1, normal: 0.8, difficile: 0.6 };

/**
 * Prédit la distribution du prochain symbole de `side` à partir de ce qui est public :
 * historique, enchaînements, affinité du héros, unités en jeu. C'est exactement
 * l'information qu'un humain peut « théorycrafter ».
 */
export function predict(g: GameState, side: Side): Record<Sym, number> {
  const p = g.players[side];
  const h = p.history;
  const score: Record<Sym, number> = { R: 1, P: 1, S: 1 };
  score[HEROES[p.hero].sym] += 0.5;
  for (const s of h.slice(-6)) score[s] += 0.35;
  if (h.length >= 2) {
    const last = h[h.length - 1];
    for (let i = 0; i < h.length - 1; i++) if (h[i] === last) score[h[i + 1]] += 0.6;
    // Les joueurs répètent rarement 3 fois de suite.
    if (h.length >= 2 && h[h.length - 2] === last) score[last] *= 0.6;
  }
  for (const u of p.units) if (u.sym) score[u.sym] += 0.4;
  const total = score.R + score.P + score.S;
  return { R: score.R / total, P: score.P / total, S: score.S / total };
}

/** Mulligan du bot : il renvoie les cartes chères (3+), qu'il ne pourra pas jouer tôt. */
export function aiMulligan(g: GameState, side: Side): number[] {
  return g.players[side].hand.map((id, i) => (CARDS[id].cost >= 3 ? i : -1)).filter(i => i >= 0);
}

export function aiChoose(g: GameState, side: Side, diff: Difficulty, rng: { seed: number }): Choice {
  const me = g.players[side];
  const foeSide = other(side);
  const foe = g.players[foeSide];
  const r = () => nextRandom(rng);

  // --- Symbole. Niveau 1 : ce que l'adversaire a l'air de vouloir jouer.
  // Niveau 2 : l'adversaire lit peut-être MES habitudes et va jouer le contre de mon symbole probable.
  const lvl1 = predict(g, foeSide);
  const mine = predict(g, side);
  // Le contre de mon symbole x est celui qui bat x : Feuille bat Pierre, etc.
  const lvl2: Record<Sym, number> = { P: mine.R, S: mine.P, R: mine.S };
  const w2 = LEVEL2[diff];
  const pred: Record<Sym, number> = {
    R: (1 - w2) * lvl1.R + w2 * lvl2.R,
    P: (1 - w2) * lvl1.P + w2 * lvl2.P,
    S: (1 - w2) * lvl1.S + w2 * lvl2.S,
  };
  let sym: Sym;
  if (r() < NOISE[diff]) sym = SYMS[Math.floor(r() * 3)];
  else {
    const ev = (m: Sym) =>
      SYMS.reduce((acc, o) => {
        if (BEATS[m] === o) return acc + pred[o] * estimateWinDamage(g, side, m);
        if (BEATS[o] === m) return acc - pred[o] * estimateWinDamage(g, foeSide, o);
        return acc;
      }, 0);
    // Tirage pondéré (softmax) plutôt que le meilleur coup : un bot déterministe se fait lire.
    const ws = SYMS.map(s => Math.exp(ev(s) / TEMP[diff]));
    let x = r() * (ws[0] + ws[1] + ws[2]);
    sym = SYMS[2];
    for (let i = 0; i < 3; i++) { if ((x -= ws[i]) <= 0) { sym = SYMS[i]; break; } }
  }

  // --- Cible : le héros. Viser les unités dans le duel s'est révélé perdant en simulation ;
  // le bot ne vise une unité que pour la Dague (plus bas).
  let target: Target = { type: 'hero' };

  // --- Carte.
  let card: number | undefined;
  let trapSym: Sym | undefined;
  const lowHp = me.hp <= me.maxHp * 0.4;
  const choices: string[] = [];
  if (lowHp) choices.push('bouclier');
  choices.push('carapace', 'jumelles', 'bosquet');
  if (me.units.length < RULES.maxUnits) choices.push('golem', 'faucheur', 'dryade', 'sentinelle');
  if (foe.units.length > 0) {
    const weak = foe.units.find(u => u.hp <= 3);
    if (weak && me.hand.includes('dague') && me.energy >= CARDS.dague.cost) {
      target = { type: 'unit', uid: weak.uid };
    }
    choices.push('dague');
  }
  if (r() < 0.5) choices.push('charge', 'embuscade', 'ronces');
  if (r() < 0.3) choices.push('feinte', 'eclair');
  // Au plus une unité et une autre carte, dans l'ordre de préférence, tant que l'énergie suffit.
  let unit: number | undefined;
  let spent = 0;
  for (const id of choices) {
    const isUnit = CARDS[id].kind === 'unit';
    if (isUnit ? unit !== undefined : card !== undefined) continue;
    const c = me.hand
      .map((x, i) => ({ id: x, i }))
      .find(x => x.id === id && cardBlockReason(g, side, x.i, target) === null);
    if (!c || spent + CARDS[id].cost > me.energy) continue;
    spent += CARDS[id].cost;
    if (isUnit) unit = c.i;
    else {
      card = c.i;
      if (CARDS[id].needsSym) {
        // Piège sur le symbole adverse le plus probable.
        trapSym = SYMS.slice().sort((x, y) => pred[y] - pred[x])[0];
      }
    }
    if (unit !== undefined && card !== undefined) break;
  }
  // En facile, le bot oublie souvent de jouer ses cartes.
  if (diff === 'facile' && r() < 0.5) { card = undefined; unit = undefined; }

  const ult = me.ult >= RULES.ultMax && (me.hero !== 'assassin' || r() < 0.6);
  return { sym, target, card, unit, trapSym, ult };
}
