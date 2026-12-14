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
}

export type Target = { type: 'hero' } | { type: 'unit'; uid: number };

export interface Choice {
  sym: Sym;
  target: Target;
  /** Index de la carte jouée dans la main, s'il y en a une. */
  card?: number;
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
  | { t: 'info'; side: Side | null; text: string };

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

/** Durées du proto (secondes). */
export const TIMING = {
  decision: 10,
  suddenDeathAt: 180,
  decisiveAt: 240,
};

export const RULES = {
  baseDamage: 5,
  affinityBonus: 2,
  maxUnits: 3,
  maxHand: 5,
  startHand: 3,
  startEnergy: 2,
  maxEnergy: 5,
  ultMax: 100,
  ultWin: 20,
  ultLoss: 10,
  ultTie: 15,
  ultKill: 10,
};
