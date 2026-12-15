// Paquets (boosters) : ce qu'ils contiennent, ce qu'ils rapportent, et la collection de finitions.
// Purement cosmétique : toutes les cartes restent jouables par tout le monde, un paquet ne donne
// que des finitions (Rayée, Holographique, Full art). Logique pure, sans DOM, testée dans tests/packs.test.ts.
import { CARDS } from '../engine/data';
import type { HeroId } from '../engine/types';
import { FINISHES, rollFinish, type Finish } from './cosmetics';

export type PackId = 'basic' | 'hero' | 'mega';

export const PACKS: Record<PackId, { size: number; cost: number }> = {
  basic: { size: 5, cost: 100 },
  hero: { size: 5, cost: 150 },
  mega: { size: 12, cost: 300 },
};

/**
 * Filet anti-malchance : au plus tard au 10e paquet sans Holographique (ou mieux), la dernière
 * carte du paquet est Holographique. Le compteur repart à zéro dès qu'une Holo ou une Full art tombe.
 */
export const PITY = 10;

/** Billets rendus pour une finition déjà possédée (la Normale, tout le monde l'a déjà). */
export const REFUND: Record<Finish, number> = { normal: 4, stripe: 25, holo: 60, full: 250 };

/** Rang d'une finition : plus c'est haut, plus c'est rare. */
export const RANK: Record<Finish, number> = { normal: 0, stripe: 1, holo: 2, full: 3 };

/** Une unité ou une carte de héros peut être Full art (elles ont une illustration à mettre en grand). */
export const canBeFull = (id: string) => !!CARDS[id].unit || !!CARDS[id].hero;

export interface Pull { id: string; finish: Finish }

export interface Collection {
  /** Exemplaires possédés, par carte et par finition (la Normale n'y figure pas : elle est acquise). */
  owned: Record<string, Partial<Record<Finish, number>>>;
  /** Finition affichée en jeu pour chaque carte (absente : la plus rare possédée). */
  equip: Record<string, Finish>;
  /** Paquets ouverts depuis la dernière Holographique (ou mieux). */
  sinceHolo: number;
  /** Nombre total de paquets ouverts. */
  opened: number;
}

export const emptyCollection = (): Collection => ({ owned: {}, equip: {}, sinceHolo: 0, opened: 0 });

/** Possède-t-on cette finition de la carte ? */
export const has = (c: Collection, id: string, f: Finish) => f === 'normal' || (c.owned[id]?.[f] ?? 0) > 0;

/** Finitions possédées d'une carte, de la plus commune à la plus rare. */
export const ownedFinishes = (c: Collection, id: string): Finish[] => FINISHES.map(f => f.id).filter(f => has(c, id, f));

/** Finition montrée en jeu : celle choisie si on la possède, sinon la plus rare possédée. */
export function shownFinish(c: Collection, id: string): Finish {
  const want = c.equip[id];
  if (want && has(c, id, want)) return want;
  const all = ownedFinishes(c, id);
  return all[all.length - 1] ?? 'normal';
}

/** Cartes qui peuvent sortir d'un paquet (toutes) ; pour le paquet héros, ses cartes exclusives à part. */
const ALL_IDS = Object.keys(CARDS);
const heroIds = (h: HeroId) => ALL_IDS.filter(id => CARDS[id].hero === h);

/**
 * Tire le contenu d'un paquet. `rng` renvoie un nombre dans [0, 1[ (Math.random en jeu, une graine en test).
 * Les cartes sont triées de la plus commune à la plus rare : la meilleure se révèle en dernier.
 */
export function rollPack(pack: PackId, rng: () => number, sinceHolo: number, hero?: HeroId): Pull[] {
  const { size } = PACKS[pack];
  const pick = (ids: string[]) => ids[Math.floor(rng() * ids.length)];
  const pulls: Pull[] = [];
  for (let i = 0; i < size; i++) {
    // Paquet héros : la première carte est une exclusive du héros choisi.
    const id = pack === 'hero' && hero && i === 0 ? pick(heroIds(hero)) : pick(ALL_IDS);
    pulls.push({ id, finish: rollFinish(rng, canBeFull(id)) });
  }
  const best = () => Math.max(...pulls.map(p => RANK[p.finish]));
  // Méga paquet : au moins une Rayée.
  if (pack === 'mega' && best() < RANK.stripe) pulls[size - 1].finish = 'stripe';
  // Filet anti-malchance.
  if (sinceHolo + 1 >= PITY && best() < RANK.holo) pulls[size - 1].finish = 'holo';
  return pulls.sort((a, b) => RANK[a.finish] - RANK[b.finish]);
}

export interface PullResult extends Pull {
  /** Première fois qu'on obtient cette finition pour cette carte. */
  isNew: boolean;
  /** Billets rendus (doublon). */
  refund: number;
}

/** Ajoute un paquet ouvert à la collection (renvoie une nouvelle collection et le détail carte par carte). */
export function addPack(c0: Collection, pulls: Pull[]): { col: Collection; results: PullResult[]; refund: number } {
  const col: Collection = { ...c0, owned: { ...c0.owned }, equip: { ...c0.equip } };
  const results = pulls.map(p => {
    const isNew = !has(col, p.id, p.finish);
    col.owned[p.id] = { ...col.owned[p.id] };
    if (p.finish !== 'normal') col.owned[p.id][p.finish] = (col.owned[p.id][p.finish] ?? 0) + 1;
    return { ...p, isNew, refund: isNew ? 0 : REFUND[p.finish] };
  });
  const lucky = pulls.some(p => RANK[p.finish] >= RANK.holo);
  col.sinceHolo = lucky ? 0 : c0.sinceHolo + 1;
  col.opened = c0.opened + 1;
  return { col, results, refund: results.reduce((a, r) => a + r.refund, 0) };
}

/** Avancement de la collection : finitions spéciales obtenues sur le total possible. */
export function progress(c: Collection): { got: number; total: number } {
  let got = 0, total = 0;
  for (const id of ALL_IDS) {
    for (const f of FINISHES) {
      if (f.id === 'normal' || (f.id === 'full' && !canBeFull(id))) continue;
      total++;
      if (has(c, id, f.id)) got++;
    }
  }
  return { got, total };
}

const KEY = 'rps-arena:collection';

export function loadCollection(): Collection {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null') as Partial<Collection> | null;
    if (raw && typeof raw === 'object' && raw.owned && typeof raw.owned === 'object') {
      return {
        owned: raw.owned, equip: raw.equip && typeof raw.equip === 'object' ? raw.equip : {},
        sinceHolo: Number.isFinite(raw.sinceHolo) ? raw.sinceHolo! : 0, opened: Number.isFinite(raw.opened) ? raw.opened! : 0,
      };
    }
  } catch { /* stockage indisponible ou abîmé */ }
  return emptyCollection();
}

export function saveCollection(c: Collection) {
  try { localStorage.setItem(KEY, JSON.stringify(c)); } catch { /* stockage indisponible */ }
}

/** Achat direct d'une finition (offre du jour) : ne compte pas comme un paquet ouvert. */
export function addFinish(c: Collection, id: string, f: Finish): Collection {
  if (f === 'normal') return c;
  const owned = { ...c.owned, [id]: { ...c.owned[id], [f]: (c.owned[id]?.[f] ?? 0) + 1 } };
  return { ...c, owned };
}
