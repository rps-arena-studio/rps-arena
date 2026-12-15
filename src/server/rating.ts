// Mise à jour des cotes à la fin d'une partie en ligne (classée ou rapide). Pur et testé.
import { decay, rateMatch, type Glicko } from '../engine/glicko2';
import type { Side } from '../engine/types';

/** Une ligne de la table `ratings` (ce dont le calcul a besoin). */
export interface RatingRow extends Glicko {
  games: number; wins: number; losses: number; draws: number;
  /** Dernière partie (ms), null si jamais joué. */
  lastPlayed: number | null;
}

const DAY = 86_400_000;

/** Nouvelles lignes des deux joueurs après une partie terminée à l'instant `now`. */
export function settle(rows: [RatingRow, RatingRow], winner: Side | 'draw', now: number): [RatingRow, RatingRow] {
  // L'incertitude remonte un peu pour chaque jour sans jouer (au plus 1 an compté).
  const idle = (r: RatingRow) => (r.lastPlayed === null ? 0 : Math.min(365, Math.floor(Math.max(0, now - r.lastPlayed) / DAY)));
  const [a, b] = rows.map(r => decay(r, idle(r))) as [Glicko, Glicko];
  const [na, nb] = rateMatch(a, b, winner);
  const next = (r: RatingRow, g: Glicko, s: Side): RatingRow => ({
    rating: g.rating, rd: g.rd, vol: g.vol,
    games: r.games + 1,
    wins: r.wins + (winner === s ? 1 : 0),
    losses: r.losses + (winner !== 'draw' && winner !== s ? 1 : 0),
    draws: r.draws + (winner === 'draw' ? 1 : 0),
    lastPlayed: now,
  });
  return [next(rows[0], na, 0), next(rows[1], nb, 1)];
}
