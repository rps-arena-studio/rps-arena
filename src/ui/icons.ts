// Icônes SVG maison (aucun asset externe). viewBox 0 0 100 100.
import type { HeroId, Sym } from '../engine/types';

const svg = (body: string, cls = '') =>
  `<svg class="ico ${cls}" viewBox="0 0 100 100" aria-hidden="true">${body}</svg>`;

const STROKE = 'stroke="#14101f" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"';

export const SYM_ICON: Record<Sym, string> = {
  R: svg(`<polygon points="18,68 26,36 50,20 76,28 86,56 70,80 34,84" fill="var(--c-R)" ${STROKE}/>
    <polyline points="26,36 46,48 76,28" fill="none" ${STROKE} stroke-width="3.5"/>
    <polyline points="46,48 52,82" fill="none" ${STROKE} stroke-width="3.5"/>
    <polygon points="30,40 44,48 40,60 24,58" fill="#fff" opacity=".35"/>`),
  P: svg(`<path d="M24 14 H64 L80 30 V86 H24 Z" fill="var(--c-P)" ${STROKE}/>
    <path d="M64 14 V30 H80" fill="#fff" opacity=".6" ${STROKE} stroke-width="3.5"/>
    <path d="M34 44 H68 M34 56 H68 M34 68 H58" ${STROKE} stroke-width="4" fill="none" opacity=".7"/>`),
  S: svg(`<path d="M50 52 L84 14" ${STROKE} stroke-width="9"/><path d="M50 52 L84 14" stroke="var(--c-S)" stroke-width="4" stroke-linecap="round"/>
    <path d="M50 52 L16 14" ${STROKE} stroke-width="9"/><path d="M50 52 L16 14" stroke="#e8e6f0" stroke-width="4" stroke-linecap="round"/>
    <circle cx="32" cy="74" r="13" fill="none" ${STROKE} stroke-width="11"/><circle cx="32" cy="74" r="13" fill="none" stroke="var(--c-S)" stroke-width="5"/>
    <circle cx="68" cy="74" r="13" fill="none" ${STROKE} stroke-width="11"/><circle cx="68" cy="74" r="13" fill="none" stroke="var(--c-S)" stroke-width="5"/>
    <path d="M50 52 L40 63 M50 52 L60 63" ${STROKE} stroke-width="6"/><circle cx="50" cy="52" r="4" fill="#14101f"/>`),
};

const G = (d: string, fill = '#fff') => `<path d="${d}" fill="${fill}" ${STROKE}/>`;

export const CARD_ICON: Record<string, string> = {
  golem: svg(`<rect x="22" y="30" width="56" height="50" rx="6" fill="var(--c-R)" ${STROKE}/>
    <rect x="32" y="14" width="36" height="22" rx="5" fill="var(--c-R)" ${STROKE}/>
    <rect x="40" y="22" width="6" height="6" fill="#fff8a0"/><rect x="54" y="22" width="6" height="6" fill="#fff8a0"/>
    <rect x="10" y="36" width="14" height="30" rx="4" fill="var(--c-R)" ${STROKE}/><rect x="76" y="36" width="14" height="30" rx="4" fill="var(--c-R)" ${STROKE}/>
    <path d="M34 52 L46 60 L40 72" fill="none" ${STROKE} stroke-width="3"/>`),
  dryade: svg(`${G('M50 88 C30 70 20 50 50 12 C80 50 70 70 50 88 Z', 'var(--c-P)')}
    <path d="M50 84 V30 M50 52 L38 42 M50 64 L62 52" fill="none" ${STROKE} stroke-width="3.5"/>`),
  faucheur: svg(`${G('M22 86 L54 20', 'none')}<path d="M54 20 C76 18 88 34 86 52 C78 38 66 32 52 34 Z" fill="var(--c-S)" ${STROKE}/>
    <circle cx="30" cy="70" r="7" fill="#e8e6f0" ${STROKE} stroke-width="3"/>`),
  sentinelle: svg(`${G('M50 10 L84 22 V48 C84 70 68 84 50 92 C32 84 16 70 16 48 V22 Z', '#9aa7ff')}
    <path d="M50 24 V78 M30 44 H70" ${STROKE} stroke-width="4"/>`),
  eclair: svg(G('M58 8 L22 56 H46 L38 92 L80 38 H54 Z', '#ffe15a')),
  bouclier: svg(`${G('M50 12 L82 24 V50 C82 70 66 82 50 90 C34 82 18 70 18 50 V24 Z', '#7fd8ff')}
    <path d="M50 20 V84" stroke="#fff" stroke-width="4" opacity=".5"/>`),
  feinte: svg(`${G('M14 34 C30 20 70 20 86 34 C84 62 68 80 50 80 C32 80 16 62 14 34 Z', '#d7b4ff')}
    <path d="M28 44 C34 38 42 38 46 46 M54 46 C58 38 66 38 72 44 M36 62 C44 70 56 70 64 62" fill="none" ${STROKE} stroke-width="4"/>`),
  embuscade: svg(`<path d="M10 60 L24 40 L34 58 L44 38 L54 58 L64 38 L76 58 L90 40 L90 72 H10 Z" fill="#c9c9d6" ${STROKE}/>
    <path d="M10 72 H90" ${STROKE}/><circle cx="50" cy="26" r="9" fill="#ff5470" ${STROKE} stroke-width="3"/>`),
  charge: svg(`${G('M10 42 H52 V24 L90 50 L52 76 V58 H10 Z', 'var(--c-R)')}`),
  carapace: svg(`${G('M50 10 L84 30 V70 L50 90 L16 70 V30 Z', '#8fd0a0')}${G('M50 32 L66 41 V59 L50 68 L34 59 V41 Z', '#c8f0d0')}`),
  dague: svg(`${G('M50 6 L60 56 H40 Z', '#e8e6f0')}${G('M30 56 H70 V64 H30 Z', 'var(--c-S)')}${G('M45 64 H55 V90 H45 Z', '#6b4b3a')}`),
  jumelles: svg(`${G('M20 86 L64 12 L70 18 L28 90 Z', '#e8e6f0')}${G('M80 86 L36 12 L30 18 L72 90 Z', 'var(--c-S)')}`),
  ronces: svg(`<path d="M10 80 C30 40 60 90 90 30" fill="none" ${STROKE} stroke-width="10"/>
    <path d="M10 80 C30 40 60 90 90 30" fill="none" stroke="#5aa35a" stroke-width="5"/>
    ${G('M26 58 L18 46 L32 52 Z', '#5aa35a')}${G('M52 66 L56 52 L62 66 Z', '#5aa35a')}${G('M76 52 L86 46 L80 60 Z', '#5aa35a')}`),
  bosquet: svg(`${G('M50 8 L80 54 H20 Z', 'var(--c-P)')}${G('M50 30 L86 78 H14 Z', 'var(--c-P)')}${G('M44 78 H56 V94 H44 Z', '#6b4b3a')}`),
};

export const HERO_ICON: Record<HeroId, string> = {
  colosse: svg(`${G('M16 90 V54 C16 30 30 16 50 16 C70 16 84 30 84 54 V90 Z', 'var(--c-R)')}
    <rect x="28" y="44" width="44" height="12" rx="3" fill="#14101f"/>
    <rect x="34" y="47" width="10" height="6" fill="#ffb347"/><rect x="56" y="47" width="10" height="6" fill="#ffb347"/>
    <path d="M30 70 H70 M38 80 H62" ${STROKE} stroke-width="4"/>`),
  assassin: svg(`${G('M50 10 L84 40 L76 90 H24 L16 40 Z', '#3a2f5c')}
    <path d="M28 50 C38 42 62 42 72 50 L66 58 H34 Z" fill="var(--c-S)" ${STROKE} stroke-width="3"/>
    <path d="M36 52 L46 54 M54 54 L64 52" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  druide: svg(`${G('M50 14 C72 14 82 32 82 52 V90 H18 V52 C18 32 28 14 50 14 Z', '#6b4b3a')}
    ${G('M30 50 C30 36 70 36 70 50 V70 C60 80 40 80 30 70 Z', '#f0d6b0')}
    <circle cx="42" cy="56" r="3.5" fill="#14101f"/><circle cx="58" cy="56" r="3.5" fill="#14101f"/>
    ${G('M32 30 L20 10 L40 24 Z', 'var(--c-P)')}${G('M68 30 L80 10 L60 24 Z', 'var(--c-P)')}`),
};

export const ICON_HEART = svg(G('M50 86 C20 64 10 48 14 32 C18 16 40 12 50 30 C60 12 82 16 86 32 C90 48 80 64 50 86 Z', '#ff4d6d'), 'heart');
export const ICON_BOLT = svg(G('M58 8 L22 56 H46 L38 92 L80 38 H54 Z', '#ffe15a'), 'bolt');
