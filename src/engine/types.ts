// Types du moteur de règles. Aucun import de rendu ici : ce code doit pouvoir
// tourner tel quel côté serveur pour arbitrer les parties en ligne.

export type Sym = 'R' | 'P' | 'S'; // Pierre (Rock), Feuille (Paper), Ciseaux (Scissors)
export const SYMS: readonly Sym[] = ['R', 'P', 'S'];
export const SYM_NAME: Record<Sym, string> = { R: 'Pierre', P: 'Feuille', S: 'Ciseaux' };
/** BEATS[x] = le symbole que x bat. */
export const BEATS: Record<Sym, Sym> = { R: 'S', P: 'R', S: 'P' };
/** COUNTER[x] = le symbole qui bat x. */
export const COUNTER: Record<Sym, Sym> = { R: 'P', P: 'S', S: 'R' };

export type Side = 0 | 1;
export const other = (s: Side): Side => (s === 0 ? 1 : 0);

export type HeroId = 'colosse' | 'assassin' | 'druide';
export type CardKind = 'unit' | 'spell' | 'trap' | 'relic';
export type UnitAbility = 'golem' | 'dryade' | 'faucheur' | 'sentinelle';

export interface CardDef {
  id: string;
  name: string;
  kind: CardKind;
  cost: number;
  text: string;
  hero?: HeroId;
  unit?: { sym: Sym | null; hp: number; ability: UnitAbility };
  /** La carte exige que la cible choisie soit une unité adverse. */
  needsUnitTarget?: boolean;
  /** La carte demande de choisir un symbole (pièges). */
  needsSym?: boolean;
}

export interface HeroDef {
  id: HeroId;
  name: string;
  sym: Sym;
  hp: number;
  passive: string;
  ultName: string;
  ultText: string;
  deck: string[];
}

export interface Unit {
  uid: number;
  defId: string;
  name: string;
  sym: Sym | null;
  hp: number;
  maxHp: number;
  ability: UnitAbility;
  /** Emplacement sur le plateau (0 à 2), choisi à l'invocation. */
  slot: number;
}

export interface PlayerState {
  hero: HeroId;
  hp: number;
  maxHp: number;
  energy: number;
  ult: number;
  deck: string[];
  hand: string[];
  units: Unit[];
  relics: string[];
  /** Symbole piégé (secret pour l'adversaire), ou null. */
  trap: Sym | null;
  history: Sym[];
  streak: number;
  /** Sorts et pièges déjà joués : remélangés dans le deck quand il est vide. */
  discard: string[];
  /** Le mulligan de début de partie a été fait (une seule fois). */
  mulliganDone: boolean;
}

export type Target = { type: 'hero' } | { type: 'unit'; uid: number };

export interface Choice {
  sym: Sym;
  target: Target;
  /** Index dans la main de la carte non-unité jouée (sort, piège, relique), s'il y en a une. */
  card?: number;
  /** Index dans la main de l'unité posée cette manche (au plus une), et son emplacement voulu. */
  unit?: number;
  slot?: number;
  trapSym?: Sym;
  ult?: boolean;
}

export type GameEvent =
  | { t: 'reveal'; syms: [Sym, Sym] }
  | { t: 'card'; side: Side; cardId: string }
  | { t: 'ult'; side: Side; hero: HeroId }
  | { t: 'trap'; side: Side; sym: Sym }
  | { t: 'duel'; winner: Side | null; feint?: Side }
  | { t: 'damage'; side: Side; target: Target; amount: number; source: string }
  | { t: 'heal'; side: Side; target: Target; amount: number; source: string }
  | { t: 'summon'; side: Side; uid: number }
  | { t: 'death'; side: Side; uid: number }
  | { t: 'info'; side: Side | null; text: string }
  /** Fin du chrono sans KO : le héros avec le moins de PV perd (égalité parfaite si autant). */
  | { t: 'timeout'; hp: [number, number] };

/** Un événement + l'état des joueurs juste après, pour que l'UI puisse l'animer pas à pas. */
export interface Step {
  ev: GameEvent;
  snap: [PlayerState, PlayerState];
}

export interface GameState {
  round: number;
  players: [PlayerState, PlayerState];
  winner: Side | 'draw' | null;
  nextUid: number;
  seed: number;
  /** Nombre de manches jouées en mort subite. */
  sdRounds: number;
}

/**
 * Rythme fixe : chaque manche dure exactement `choose + reveal` secondes, il n'y a pas
 * de bouton Valider. Le temps de jeu se déduit donc du numéro de manche : c'est ce que
 * le serveur en ligne comptera, sans dépendre de l'horloge du navigateur.
 */
export const TIMING = {
  /** Secondes pour choisir (on peut changer d'avis jusqu'à la fin). */
  choose: 9,
  /** Secondes de révélation et de résolution, animations comprises. */
  reveal: 3,
  /** Nombre de manches d'une partie : 15 × 12 s = 3:00. */
  rounds: 15,
  /** Les dernières manches se jouent en mort subite. */
  suddenDeathRounds: 3,
};
export const ROUND_SECONDS = TIMING.choose + TIMING.reveal;
export const MATCH_SECONDS = ROUND_SECONDS * TIMING.rounds;

export const RULES = {
  /** Taille exacte d'un deck. */
  deckSize: 12,
  /** Exemplaires maximum d'une même carte dans un deck. */
  maxCopies: 2,
  baseDamage: 5,
  affinityBonus: 2,
  maxUnits: 3,
  maxHand: 5,
  startHand: 3,
  /** Secondes pour choisir les cartes à remplacer avant la 1re manche. */
  mulliganSeconds: 15,
  startEnergy: 2,
  maxEnergy: 5,
  ultMax: 100,
  ultWin: 20,
  ultLoss: 10,
  ultTie: 15,
  ultKill: 10,
};
