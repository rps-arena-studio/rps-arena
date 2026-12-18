import { HERO_ICON, SKIN_ICON } from './icons';
import { SKIN_FACE } from './sprites';
// Cosmétiques (maquette de la boutique) : finitions de cartes et skins de héros.
// Purement visuel : rien ici ne change les règles du combat.
import type { HeroId } from '../engine/types';

export type Finish = 'normal' | 'stripe' | 'holo' | 'full';

/**
 * Chances de drop, tirées pour chaque carte d'un paquet. Le commun doit rester commun
 * et le très rare vraiment très rare : le Full art tombe 1 fois sur 500 cartes
 * (en moyenne 1 tous les 100 paquets de 5).
 */
export const FINISHES: { id: Finish; chance: number; units: boolean; price: number | null }[] = [
  { id: 'normal', chance: 0.87, units: false, price: null },
  { id: 'stripe', chance: 0.10, units: false, price: 150 },
  { id: 'holo', chance: 0.028, units: false, price: 400 },
  // Réservé aux unités et cartes de héros (celles qui ont une illustration à mettre en grand).
  { id: 'full', chance: 0.002, units: true, price: null },
];

/** Tire une finition (rng renvoie un nombre dans [0, 1[). Un Full art non éligible devient Holo. */
export function rollFinish(rng: () => number, isUnit: boolean): Finish {
  let r = rng();
  for (const f of FINISHES) {
    if (r < f.chance) return f.units && !isUnit ? 'holo' : f.id;
    r -= f.chance;
  }
  return 'normal';
}

/** Skins de héros : recoloration du sprite et décor de la vignette. */
export type SkinId = 'magma' | 'tortue' | 'neon' | 'givre' | 'agent';
export const SKINS: { id: SkinId; hero: HeroId; filter: string; bg: string; price: number }[] = [
  { id: 'magma', hero: 'colosse', filter: 'hue-rotate(-25deg) saturate(1.8) brightness(1.05)', bg: '#3a0a06', price: 800 },
  { id: 'tortue', hero: 'colosse', filter: '', bg: '#0a2a1a', price: 800 },
  { id: 'neon', hero: 'assassin', filter: 'hue-rotate(160deg) saturate(1.6) brightness(1.15)', bg: '#06203a', price: 800 },
  { id: 'givre', hero: 'druide', filter: 'hue-rotate(70deg) saturate(.7) brightness(1.3)', bg: '#0e2a3e', price: 800 },
  // Bêta : exemple de futur personnage (sprite détaillé), en skin de l'Assassin pour le tester en combat.
  { id: 'agent', hero: 'assassin', filter: '', bg: '#1a1426', price: 800 },
];

/** Filtre CSS du skin choisi pour ce héros (chaîne vide = apparence de base). */
export const skinFilter = (hero: HeroId, skin?: string) => SKINS.find(k => k.id === skin && k.hero === hero)?.filter ?? '';

/** Portrait du héros avec son skin : sprite dédié s'il existe, sinon sprite de base recoloré. */
export function heroPic(hero: HeroId, skin?: string) {
  const k = SKINS.find(x => x.id === skin && x.hero === hero);
  if (!k) return HERO_ICON[hero];
  if (SKIN_FACE[k.id]) return SKIN_FACE[k.id];
  const svg = SKIN_ICON[k.id] ?? HERO_ICON[hero];
  return k.filter ? svg.replace(/^<(svg|img) /, `<$1 style="filter:${k.filter}" `) : svg;
}
