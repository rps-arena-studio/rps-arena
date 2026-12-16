// Sprites pixel art (src/assets/sprites/*.png), fabriqués par scripts/art (voir docs/graphismes.md).
// Tant qu'un sprite n'existe pas encore, on retombe sur l'ancienne icône dessinée en SVG :
// le jeu reste jouable pendant que les graphismes arrivent un par un.
import type { HeroId } from '../engine/types';
import { CARD_ICON, HERO_ICON } from './icons';

const files = import.meta.glob<string>('../assets/sprites/*.png', { eager: true, query: '?url', import: 'default' });

/** Identifiant (nom du fichier sans .png) → adresse de l'image. */
export const SPRITES: Record<string, string> = Object.fromEntries(
  Object.entries(files).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url]),
);

export const hasSprite = (id: string) => id in SPRITES;

/** Image pixel art (agrandie sans flou), ou l'icône SVG de secours. */
export function spriteHTML(id: string, cls = ''): string {
  const url = SPRITES[id];
  if (url) return `<img class="px ${cls}" src="${url}" alt="" draggable="false">`;
  return `<div class="px svg ${cls}">${CARD_ICON[id] ?? HERO_ICON[id as HeroId] ?? ''}</div>`;
}

/**
 * Réglages d'animation par créature : taille à l'écran, flottement (créatures volantes),
 * vitesse de respiration. Tout est animé par le code (aucune planche d'animation à dessiner).
 */
export interface ActorLook { h: number; float?: boolean; breath?: number }
export const LOOK: Record<string, ActorLook> = {
  colosse: { h: 280, breath: 1.9 },
  assassin: { h: 270, breath: 1.4 },
  druide: { h: 270, breath: 1.7 },
  golem: { h: 132, breath: 1.8 },
  dryade: { h: 140, float: true, breath: 1.5 },
  faucheur: { h: 140, breath: 1.1 },
  sentinelle: { h: 132, float: true, breath: 1.6 },
};
