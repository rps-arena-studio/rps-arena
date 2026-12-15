// Rangs du mode Classé (docs/concept.md, partie 10). Pur et sans DOM : le futur serveur
// s'en servira tel quel pour dire à chaque joueur où il en est.
//
// Une seule cote par joueur (Glicko-2 plus tard, voir README) ; le rang n'est qu'une lecture
// de cette cote. Bronze à Diamant ont 3 divisions (III, II, I). Maître et Grand Maître n'en ont
// pas. Challenger est réservé aux meilleurs de la saison : il faut la cote de Grand Maître
// ET être dans le top du classement.

export const RANK_IDS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'grandmaster', 'challenger'] as const;
export type RankId = typeof RANK_IDS[number];

/** Cote minimale de chaque rang (Challenger : même seuil que Grand Maître + place au classement). */
export const RANK_MIN: Record<RankId, number> = {
  bronze: 0, silver: 1100, gold: 1250, platinum: 1400, diamond: 1550, master: 1700, grandmaster: 1850, challenger: 1850,
};

export const RANKED = {
  /** Matchs de placement avant d'obtenir un premier rang. */
  placements: 5,
  /** Nombre de places Challenger par saison. */
  challengerSpots: 50,
  /** Divisions des rangs Bronze à Diamant (III → II → I). */
  divisions: 3,
  /** Cote de départ d'un nouveau joueur. */
  startRating: 1200,
} as const;

export interface Rank { id: RankId; /** 3, 2 ou 1 ; 0 = pas de division. */ division: number }

const hasDivisions = (id: RankId) => RANK_IDS.indexOf(id) <= RANK_IDS.indexOf('diamond');

/** Rang correspondant à une cote. `place` = position au classement (1 = premier), si connue. */
export function rankOf(rating: number, place?: number): Rank {
  let i = RANK_IDS.indexOf('grandmaster');
  while (i > 0 && rating < RANK_MIN[RANK_IDS[i]]) i--;
  let id = RANK_IDS[i];
  if (id === 'grandmaster' && place !== undefined && place >= 1 && place <= RANKED.challengerSpots) id = 'challenger';
  if (!hasDivisions(id)) return { id, division: 0 };
  const lo = RANK_MIN[id], hi = RANK_MIN[RANK_IDS[i + 1]];
  const step = (hi - lo) / RANKED.divisions;
  const d = Math.min(RANKED.divisions - 1, Math.floor((Math.max(rating, lo) - lo) / step));
  return { id, division: RANKED.divisions - d };
}
