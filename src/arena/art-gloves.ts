// Mains du pierre-feuille-ciseaux : gants blancs de dessin animé, volontairement simples
// et indépendants de l'ambiance du décor. 100 % SVG maison, aucun asset externe.
// Tournés vers la droite (le jeu les retourne pour l'adversaire). viewBox 0 0 240 180.
import type { Sym } from '../engine/types';

const INK = '#1a1210';
const S = `stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;

/** Un doigt : capsule blanche, pivotée autour de sa base (x, y). */
const finger = (p: string, x: number, y: number, len: number, angle = 0, w = 24) =>
  `<rect x="${x}" y="${y - w / 2}" width="${len}" height="${w}" rx="${w / 2}" fill="url(#${p}-g)" ${S} transform="rotate(${angle} ${x} ${y})"/>`;

/** Poignet bouffant du gant. */
const cuff = (p: string) => `
  <rect x="14" y="46" width="52" height="92" rx="24" fill="url(#${p}-c)" ${S}/>
  <path d="M50 56 Q58 92 50 128" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".35"/>`;

const glove = (p: string, body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" class="art-hand"><defs>
    <linearGradient id="${p}-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset=".65" stop-color="#f1f1f4"/><stop offset="1" stop-color="#c9ccd6"/></linearGradient>
    <linearGradient id="${p}-c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d9dce4"/><stop offset=".5" stop-color="#ffffff"/><stop offset="1" stop-color="#e4e6ec"/></linearGradient>
  </defs>${body}${cuff(p)}</svg>`;

// Pierre : poing fermé, doigts repliés en rangée, pouce posé en travers.
const R = glove('gR', `
  <rect x="58" y="46" width="110" height="94" rx="40" fill="url(#gR-g)" ${S}/>
  ${[0, 1, 2, 3].map(i => `<rect x="134" y="${50 + i * 21}" width="52" height="25" rx="12.5" fill="url(#gR-g)" ${S}/>`).join('')}
  ${finger('gR', 86, 104, 78, -10, 26)}`);

// Feuille : main grande ouverte, doigts tendus légèrement écartés, pouce vers le haut.
const P = glove('gP', `
  ${finger('gP', 118, 62, 92, -12)}${finger('gP', 120, 84, 104, -3)}${finger('gP', 120, 106, 100, 5)}${finger('gP', 118, 126, 80, 13)}
  ${finger('gP', 104, 64, 62, -58, 26)}
  <rect x="58" y="52" width="92" height="88" rx="34" fill="url(#gP-g)" ${S}/>`);

// Ciseaux : index et majeur en V, les deux autres doigts repliés, pouce par-dessus.
const Sc = glove('gS', `
  ${finger('gS', 118, 74, 104, -28)}${finger('gS', 122, 96, 106, 12)}
  <rect x="58" y="56" width="100" height="86" rx="36" fill="url(#gS-g)" ${S}/>
  <rect x="128" y="96" width="46" height="23" rx="11.5" fill="url(#gS-g)" ${S}/>
  <rect x="124" y="117" width="42" height="22" rx="11" fill="url(#gS-g)" ${S}/>
  ${finger('gS', 84, 112, 62, -14, 24)}`);

export const HAND_ART: Record<Sym, string> = { R, P, S: Sc };
