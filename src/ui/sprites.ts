// Sprites « en pied » des héros pour la vue arène (PNG pixel art générés par scripts/hero-sprites.py,
// embarqués dans le code : aucun asset externe). Le chat agent est un exemple de futur personnage,
// branché pour la bêta comme skin de l'Assassin.
import type { HeroId } from '../engine/types';
import colosse from '../assets/heroes/colosse.png?inline';
import assassin from '../assets/heroes/assassin.png?inline';
import druide from '../assets/heroes/druide.png?inline';
import agent from '../assets/heroes/agent.png?inline';
import agentFace from '../assets/heroes/agent-face.png?inline';

const BODY: Record<HeroId, string> = { colosse, assassin, druide };
/** Skins qui ont leur propre sprite (sinon : sprite de base recoloré par le filtre du skin). */
const SKIN_BODY: Record<string, string> = { agent };
export const SKIN_FACE: Record<string, string> = { agent: `<img class="ico px img" src="${agentFace}" alt="">` };

/** Le héros en pied, tourné vers la droite (le camp d'en face le retourne en CSS). */
export function heroBody(hero: HeroId, skin?: string, filter = '') {
  const src = (skin && SKIN_BODY[skin]) || BODY[hero];
  return `<img class="body-px${skin && SKIN_BODY[skin] ? ' tall' : ''}" src="${src}" alt=""${filter && !SKIN_BODY[skin ?? ''] ? ` style="filter:${filter}"` : ''}>`;
}
