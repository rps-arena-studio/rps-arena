// Sprites « en pied » des héros pour la vue arène (PNG pixel art générés par scripts/hero-sprites.py,
// embarqués dans le code : aucun asset externe). Le chat agent est un exemple de futur personnage,
// branché pour la bêta comme skin de l'Assassin.
import type { HeroId } from '../engine/types';
import colosse from '../assets/heroes/colosse.png?inline';
import assassin from '../assets/heroes/assassin.png?inline';
import druide from '../assets/heroes/druide.png?inline';
import agent from '../assets/heroes/agent.png?inline';
import agentFace from '../assets/heroes/agent-face.png?inline';

import colosseIdle from '../assets/heroes/anim/colosse-idle.png';
import colosseHit from '../assets/heroes/anim/colosse-hit.png';
import assassinIdle from '../assets/heroes/anim/assassin-idle.png';
import assassinHit from '../assets/heroes/anim/assassin-hit.png';
import druideIdle from '../assets/heroes/anim/druide-idle.png';
import druideHit from '../assets/heroes/anim/druide-hit.png';
import agentIdle from '../assets/heroes/anim/agent-idle.png';
import agentHit from '../assets/heroes/anim/agent-hit.png';

const BODY: Record<HeroId, string> = { colosse, assassin, druide };

/**
 * Héros animés (planches faites par scripts/anim-heros.py) : respiration en 6 images,
 * dégâts en 4 images. w/h = taille à l'écran ; le Colosse est volontairement plus grand.
 */
interface Anim { idle: string; hit: string; w: number; h: number }
const ANIM: Record<string, Anim> = {
  colosse: { idle: colosseIdle, hit: colosseHit, w: 308, h: 330 },
  assassin: { idle: assassinIdle, hit: assassinHit, w: 228, h: 290 },
  druide: { idle: druideIdle, hit: druideHit, w: 203, h: 300 },
  agent: { idle: agentIdle, hit: agentHit, w: 163, h: 300 },
};
/** Skins qui ont leur propre sprite (sinon : sprite de base recoloré par le filtre du skin). */
const SKIN_BODY: Record<string, string> = { agent };
export const SKIN_FACE: Record<string, string> = { agent: `<img class="ico px img" src="${agentFace}" alt="">` };

/** Le héros en pied, tourné vers la droite (le camp d'en face le retourne en CSS). */
export function heroBody(hero: HeroId, skin?: string, filter = '') {
  const own = skin && ANIM[skin];
  const a = own || (!(skin && SKIN_BODY[skin]) && ANIM[hero]);
  if (a) {
    const f = filter && !own ? `filter:${filter};` : '';
    return `<div class="body-anim" style="${f}width:${a.w}px;height:${a.h}px;--idle:url(${a.idle});--hit:url(${a.hit})"></div>`;
  }
  const src = (skin && SKIN_BODY[skin]) || BODY[hero];
  return `<img class="body-px${skin && SKIN_BODY[skin] ? ' tall' : ''}" src="${src}" alt=""${filter && !SKIN_BODY[skin ?? ''] ? ` style="filter:${filter}"` : ''}>`;
}
