// Cote des joueurs : Glicko-2 (Mark Glickman, http://www.glicko.net/glicko/glicko2.pdf).
// Pur et sans DOM : c'est le serveur qui l'applique à la fin de chaque partie en ligne.
//
// Chaque joueur a trois nombres :
// - rating : la cote affichée (départ 1200, voir RANKED.startRating) ;
// - rd : l'incertitude (350 au début, elle baisse à chaque partie, remonte si on ne joue plus) ;
// - vol : la volatilité (à quel point les résultats du joueur sont irréguliers).
// Tant que rd est grand, la cote bouge beaucoup (c'est le rôle des matchs de placement).

import { RANKED } from './ranks';

export interface Glicko { rating: number; rd: number; vol: number }

export const GLICKO = {
  start: RANKED.startRating,
  startRd: 350,
  startVol: 0.06,
  /** Contrainte sur la volatilité (0,3 à 1,2 recommandé) : petit = cote plus stable. */
  tau: 0.5,
  /** Incertitude minimale : la cote d'un habitué bouge toujours d'au moins ~8 points par partie. */
  minRd: 50,
  maxRd: 350,
} as const;

const SCALE = 173.7178;
const EPS = 1e-6;

export const newGlicko = (): Glicko => ({ rating: GLICKO.start, rd: GLICKO.startRd, vol: GLICKO.startVol });

/** L'incertitude remonte quand on ne joue pas : `periods` = nombre de jours sans partie. */
export function decay(p: Glicko, periods: number): Glicko {
  if (!(periods > 0)) return { ...p };
  const phi = p.rd / SCALE;
  const rd = Math.sqrt(phi * phi + periods * p.vol * p.vol) * SCALE;
  return { ...p, rd: Math.min(GLICKO.maxRd, rd) };
}

/** Résultat d'une partie, du point de vue du joueur : 1 victoire, 0,5 nul, 0 défaite. */
export interface GlickoResult { opp: Glicko; score: number }

/** Nouvelle cote après une période de jeu (ici : une partie, ou plusieurs pour les tests du document de Glickman). */
export function rate(p: Glicko, results: readonly GlickoResult[], clamp = true): Glicko {
  if (results.length === 0) return decay(p, 1);
  const mu = (p.rating - 1500) / SCALE;
  const phi = p.rd / SCALE;
  let vInv = 0;
  let sum = 0;
  for (const r of results) {
    const muJ = (r.opp.rating - 1500) / SCALE;
    const phiJ = r.opp.rd / SCALE;
    const g = 1 / Math.sqrt(1 + (3 * phiJ * phiJ) / (Math.PI * Math.PI));
    const e = 1 / (1 + Math.exp(-g * (mu - muJ)));
    vInv += g * g * e * (1 - e);
    sum += g * (r.score - e);
  }
  const v = 1 / vInv;
  const delta = v * sum;

  // Nouvelle volatilité (méthode d'Illinois, étape 5 du document).
  const a = Math.log(p.vol * p.vol);
  const tau = GLICKO.tau;
  const f = (x: number) => {
    const ex = Math.exp(x);
    return (ex * (delta * delta - phi * phi - v - ex)) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (tau * tau);
  };
  let A = a;
  let B: number;
  if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
  else {
    let k = 1;
    while (f(a - k * tau) < 0 && k < 100) k++;
    B = a - k * tau;
  }
  let fA = f(A), fB = f(B);
  for (let i = 0; i < 100 && Math.abs(B - A) > EPS; i++) {
    const C = A + ((A - B) * fA) / (fB - fA);
    const fC = f(C);
    if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
    B = C; fB = fC;
  }
  const vol = Math.exp(A / 2);

  const phiStar = Math.sqrt(phi * phi + vol * vol);
  const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
  const muNew = mu + phiNew * phiNew * sum;
  let rd = phiNew * SCALE;
  if (clamp) rd = Math.min(GLICKO.maxRd, Math.max(GLICKO.minRd, rd));
  return { rating: muNew * SCALE + 1500, rd, vol };
}

/** Cotes des deux joueurs après une partie. `winner` : 0, 1 ou 'draw'. */
export function rateMatch(a: Glicko, b: Glicko, winner: 0 | 1 | 'draw'): [Glicko, Glicko] {
  const sa = winner === 'draw' ? 0.5 : winner === 0 ? 1 : 0;
  return [rate(a, [{ opp: b, score: sa }]), rate(b, [{ opp: a, score: 1 - sa }])];
}
