// Illustrations des héros et décor de l'arène, dessinés en SVG « à la main ».
// Style : fantasy sombre, gros trait d'encre, aplats + ombre + lumière (haut gauche).
// Tous les identifiants internes sont préfixés pour rester uniques entre SVG.
import type { HeroId } from '../engine/types';

const INKC = '#1a1210';
const SVGNS = 'xmlns="http://www.w3.org/2000/svg"';

/** Attributs de trait d'encre. */
const ink = (w = 4): string =>
  `stroke="${INKC}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

/** Filtre qui fait trembler légèrement le trait (aspect dessiné main). */
const roughFilter = (id: string, scale = 2.2, seed = 3): string =>
  `<filter id="${id}" x="-10%" y="-10%" width="120%" height="120%">` +
  `<feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="${seed}" result="n"/>` +
  `<feDisplacementMap in="SourceGraphic" in2="n" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/></filter>`;

/** Filtre de halo lumineux. */
const bloomFilter = (id: string, std = 2.5): string =>
  `<filter id="${id}" x="-50%" y="-50%" width="200%" height="200%">` +
  `<feGaussianBlur stdDeviation="${std}" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`;

const lin = (id: string, stops: [number, string][], x2 = 1, y2 = 1): string =>
  `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
  stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') +
  `</linearGradient>`;

const rad = (id: string, stops: [number, string, number?][], extra = ''): string =>
  `<radialGradient id="${id}" ${extra}>` +
  stops
    .map(([o, c, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a ?? 1}"/>`)
    .join('') +
  `</radialGradient>`;

/** Ombre portée interne (aplat sombre, sans trait). */
const shade = (d: string, op = 0.38): string => `<path d="${d}" fill="${INKC}" opacity="${op}"/>`;
/** Reflet de lumière (trait clair). */
const light = (d: string, c: string, w = 2.2, op = 0.6): string =>
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;
/** Hachures. */
const hatch = (d: string, w = 1.4, op = 0.55): string =>
  `<path d="${d}" fill="none" stroke="${INKC}" stroke-width="${w}" stroke-linecap="round" opacity="${op}"/>`;

interface Drawing {
  defs: string;
  body: string;
}

// ---------------------------------------------------------------------------
// COLOSSE (Pierre)
// ---------------------------------------------------------------------------
function colosse(p: string): Drawing {
  const defs =
    lin(`${p}-rock`, [[0, '#a69a8c'], [0.5, '#6f655b'], [1, '#3b342f']]) +
    lin(`${p}-rockb`, [[0, '#5f564e'], [0.6, '#3a332e'], [1, '#221d1a']]) +
    lin(`${p}-plate`, [[0, '#8c8176'], [1, '#463e37']], 0.6, 1) +
    rad(`${p}-amber`, [[0, '#fff0c0'], [0.35, '#e08a3c'], [1, '#e08a3c', 0]]) +
    roughFilter(`${p}-ink`, 2.4, 5) +
    bloomFilter(`${p}-bloom`, 2.4);

  const back =
    // bras arrière + poing
    `<path d="M30 126 L66 132 L64 192 L28 194 Z" fill="url(#${p}-rockb)" ${ink()}/>` +
    `<path d="M14 192 C16 184 58 182 66 190 L68 230 C62 244 28 246 14 236 Z" fill="url(#${p}-rockb)" ${ink()}/>` +
    hatch('M20 206 l10 -8 M22 218 l12 -10 M26 230 l12 -10') +
    // jambe arrière
    `<path d="M66 208 L102 212 L98 262 L96 296 L96 312 L42 312 L50 294 L58 262 Z" fill="url(#${p}-rockb)" ${ink()}/>` +
    hatch('M62 270 l10 -8 M60 284 l12 -10 M58 298 l12 -10') +
    // épaule arrière
    `<path d="M26 120 C22 92 50 76 82 84 C94 102 90 130 72 140 C52 146 34 138 26 120 Z" fill="url(#${p}-rockb)" ${ink()}/>` +
    light('M34 104 C42 90 60 84 76 88', '#8a7f74', 2, 0.6);

  const torso =
    `<path d="M48 122 C42 160 52 200 66 224 L154 228 C172 200 180 158 172 116 C150 92 76 90 48 122 Z" fill="url(#${p}-rock)" ${ink(4.5)}/>` +
    shade('M152 116 C176 150 170 200 152 228 L122 228 C144 192 150 152 152 116 Z', 0.4) +
    // plaques de granit
    `<path d="M66 132 L104 128 L108 168 L72 176 Z" fill="url(#${p}-plate)" ${ink(3)}/>` +
    `<path d="M112 126 L150 130 L146 170 L114 166 Z" fill="url(#${p}-plate)" ${ink(3)}/>` +
    shade('M134 130 L150 130 L146 170 L130 168 Z', 0.35) +
    light('M70 134 L100 130', '#e2d6c6', 2, 0.7) +
    light('M116 128 L140 131', '#e2d6c6', 2, 0.6) +
    hatch('M134 186 l12 -10 M130 198 l14 -12 M128 210 l14 -12 M140 214 l10 -8') +
    // ceinture de pierre
    `<path d="M58 204 L164 208 L160 236 L64 234 Z" fill="#4a413a" ${ink(4)}/>` +
    `<path d="M98 206 L124 207 L122 236 L98 235 Z" fill="#6a5f55" ${ink(3)}/>` +
    shade('M140 208 L164 208 L160 236 L138 235 Z', 0.4);

  const front =
    // jambe avant
    `<path d="M114 214 L154 216 L160 262 L166 296 L176 312 L112 312 L116 296 L110 262 Z" fill="url(#${p}-rock)" ${ink(4.5)}/>` +
    shade('M146 216 L154 216 L160 262 L166 296 L176 312 L152 312 L150 262 Z', 0.4) +
    `<path d="M112 250 C122 240 152 240 162 250 L160 270 C148 264 124 264 114 270 Z" fill="url(#${p}-plate)" ${ink(3.5)}/>` +
    light('M118 222 L140 223', '#d8ccbc', 2, 0.6) +
    hatch('M156 282 l8 -6 M158 296 l8 -6') +
    // épaule avant énorme
    `<path d="M116 100 C114 72 150 60 180 70 C202 84 204 116 190 134 C170 148 132 142 120 126 Z" fill="url(#${p}-rock)" ${ink(4.5)}/>` +
    `<path d="M124 98 C132 80 162 72 184 82" fill="none" ${ink(3)}/>` +
    `<path d="M122 114 C136 100 172 96 196 108" fill="none" ${ink(3)}/>` +
    shade('M184 84 C200 96 200 122 190 134 C176 144 150 144 136 136 C164 132 186 114 184 84 Z', 0.42) +
    light('M124 92 C130 74 152 66 172 68', '#eadfcf', 2.4, 0.75) +
    // tête, petite, enfoncée entre les épaules
    `<g transform="translate(-8 -6)">` +
    `<path d="M102 66 C100 52 128 46 140 56 L146 80 C142 94 114 96 104 86 Z" fill="url(#${p}-rock)" ${ink(4)}/>` +
    shade('M134 56 C140 60 146 80 146 80 C142 92 130 95 124 94 C134 84 136 70 134 56 Z', 0.4) +
    // arcade sourcilière + œil ambre
    `<path d="M114 66 L146 68" ${ink(4)} fill="none"/>` +
    `<g filter="url(#${p}-bloom)"><path d="M130 72 L142 73 L140 77 L131 76 Z" fill="#ffb35c"/></g>` +
    `<path d="M140 84 L146 82" ${ink(2.5)} fill="none"/>` +
    light('M108 60 C114 52 126 50 134 54', '#e8dccb', 2, 0.7) +
    `</g>` +
    // bras avant
    `<path d="M150 132 L188 134 L192 182 L156 188 Z" fill="url(#${p}-rock)" ${ink(4)}/>` +
    shade('M178 134 L188 134 L192 182 L176 184 Z', 0.4) +
    `<path d="M152 182 L196 176 L204 222 L158 230 Z" fill="url(#${p}-rock)" ${ink(4)}/>` +
    shade('M186 178 L196 176 L204 222 L188 226 Z', 0.4) +
    // poing de pierre
    `<path d="M144 222 C144 206 200 198 212 214 L216 252 C212 270 160 272 148 256 Z" fill="url(#${p}-rock)" ${ink(4.5)}/>` +
    `<path d="M156 226 L156 262 M170 222 L172 266 M186 220 L188 266 M200 220 L202 262" fill="none" ${ink(2.5)}/>` +
    shade('M200 212 C212 216 216 252 216 252 C212 268 196 270 186 268 C204 252 204 232 200 212 Z', 0.42) +
    light('M150 216 C164 206 190 204 206 210', '#eadfcf', 2.2, 0.7) +
    hatch('M206 240 l8 -6 M204 254 l10 -8');

  const veins =
    `<g filter="url(#${p}-bloom)" fill="none" stroke="#ffb04a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">` +
    `<path d="M84 140 L92 156 L86 172 L98 190 L94 204"/>` +
    `<path d="M128 138 L124 152 L136 164 L132 184"/>` +
    `<path d="M168 196 L178 212 L174 224"/>` +
    `<path d="M164 236 L176 246 L170 258"/>` +
    `<path d="M126 276 L134 290 L130 304"/>` +
    `<path d="M74 272 L80 288"/>` +
    `<path d="M150 90 L160 100 L156 112"/>` +
    `</g>` +
    // cœur de magma
    `<circle cx="110" cy="152" r="14" fill="url(#${p}-amber)" opacity=".9"/>` +
    `<path d="M104 146 L112 142 L118 150 L112 160 L104 156 Z" fill="#ffcf7a" ${ink(2.5)}/>`;

  return {
    defs,
    body: `<g filter="url(#${p}-ink)">${back}${torso}${front}</g>${veins}`,
  };
}

// ---------------------------------------------------------------------------
// ASSASSIN (Ciseaux)
// ---------------------------------------------------------------------------
function assassin(p: string): Drawing {
  const defs =
    lin(`${p}-cloak`, [[0, '#5a5262'], [0.55, '#36303d'], [1, '#1f1b24']]) +
    lin(`${p}-cloakb`, [[0, '#3a3440'], [1, '#17141b']]) +
    lin(`${p}-leather`, [[0, '#6e5646'], [1, '#30241c']]) +
    lin(`${p}-scarf`, [[0, '#f06a96'], [0.5, '#d9487a'], [1, '#7a1c3e']]) +
    lin(`${p}-steel`, [[0, '#f2f4f8'], [0.5, '#b8bcc6'], [1, '#6a6e7a']]) +
    roughFilter(`${p}-ink`, 2.2, 8) +
    bloomFilter(`${p}-bloom`, 2.2);

  const back =
    // cape déchirée qui flotte derrière
    `<path d="M112 132 C86 132 50 146 22 176 C12 200 14 226 20 250 L30 238 L36 258 L48 240 L56 262 L66 236 L78 250 L84 226 L98 230 C104 200 110 168 112 132 Z" fill="url(#${p}-cloakb)" ${ink(4)}/>` +
    hatch('M30 210 l14 -12 M32 224 l16 -14 M46 220 l14 -12 M60 216 l12 -10') +
    light('M30 176 C50 156 76 144 100 140', '#7a7088', 2, 0.55) +
    // jambe arrière tendue
    `<path d="M92 204 L112 214 L82 254 L62 302 L40 312 L30 306 L46 296 L62 250 Z" fill="url(#${p}-cloakb)" ${ink(4)}/>` +
    `<path d="M26 304 L58 300 L62 312 L28 314 Z" fill="#2a2024" ${ink(3.5)}/>` +
    // bras arrière + lame en prise inversée
    `<path d="M114 150 L96 182 L80 198 L72 190 L86 174 L102 146 Z" fill="url(#${p}-cloakb)" ${ink(3.5)}/>` +
    `<path d="M76 194 C60 204 44 214 26 214 C42 222 62 216 82 202 Z" fill="url(#${p}-steel)" ${ink(3)}/>` +
    `<path d="M74 198 C60 208 46 214 32 215" fill="none" stroke="#d9487a" stroke-width="1.6" opacity=".9"/>` +
    `<circle cx="78" cy="196" r="5" fill="#3a2c26" ${ink(2.5)}/>`;

  const body =
    // jambe avant fléchie
    `<path d="M104 204 L132 206 L162 240 L160 300 L148 300 L146 248 L112 224 Z" fill="url(#${p}-cloak)" ${ink(4)}/>` +
    shade('M146 222 L162 240 L160 300 L152 300 L152 244 Z', 0.38) +
    `<path d="M142 296 L164 294 L182 306 L182 314 L140 314 Z" fill="#2a2024" ${ink(3.5)}/>` +
    `<path d="M144 254 L160 252" fill="none" ${ink(2.5)}/>` +
    `<path d="M144 268 L160 266" fill="none" ${ink(2.5)}/>` +
    // torse penché en avant
    `<path d="M96 210 C92 184 104 156 130 140 L162 146 C164 170 150 196 132 214 Z" fill="url(#${p}-cloak)" ${ink(4.5)}/>` +
    shade('M150 146 L162 146 C164 170 150 196 132 214 L120 212 C140 192 150 170 150 146 Z', 0.4) +
    // ceinture de cuir et sangles
    `<path d="M96 200 L134 208 L130 220 L94 212 Z" fill="url(#${p}-leather)" ${ink(3)}/>` +
    `<path d="M108 154 L140 196" fill="none" stroke="#4a3a30" stroke-width="5" stroke-linecap="round"/>` +
    `<path d="M108 154 L140 196" fill="none" ${ink(1.5)} opacity=".8"/>` +
    light('M104 186 C108 168 118 154 130 146', '#8a8098', 2, 0.6) +
    hatch('M140 182 l10 -8 M134 194 l12 -10 M130 204 l8 -6') +
    // foulard cramoisi qui flotte
    `<path d="M128 134 C108 128 84 120 58 124 C46 126 38 120 30 112 C46 112 56 108 66 112 C52 102 44 96 40 86 C62 98 86 108 112 114 C126 116 140 122 150 132 Z" fill="url(#${p}-scarf)" ${ink(3.5)}/>` +
    shade('M58 124 C46 126 38 120 30 112 C46 112 56 108 66 112 Z', 0.3) +
    light('M60 108 C82 112 104 116 126 120', '#ffb0c8', 1.8, 0.6) +
    `<path d="M124 132 C136 128 152 132 160 142 C148 150 132 148 122 142 Z" fill="url(#${p}-scarf)" ${ink(3)}/>` +
    // tête encapuchonnée
    `<path d="M126 128 C118 110 128 88 150 86 C168 88 176 104 176 120 C172 134 156 140 138 138 Z" fill="url(#${p}-cloak)" ${ink(4)}/>` +
    `<path d="M150 86 C140 80 126 80 112 76 C122 86 128 96 130 104" fill="url(#${p}-cloak)" ${ink(3.5)}/>` +
    // visage dans l'ombre + yeux
    `<path d="M150 100 C164 100 174 110 174 122 C166 132 152 132 146 124 C144 114 144 106 150 100 Z" fill="#120e12" ${ink(2.5)}/>` +
    `<g filter="url(#${p}-bloom)"><path d="M156 112 L170 111 L168 115 L157 115 Z" fill="#ff6a9a"/></g>` +
    light('M124 112 C128 98 138 90 150 88', '#9a90a8', 2, 0.7) +
    // bras avant + lame courbe levée
    `<path d="M140 148 L164 170 L186 186 L180 198 L156 184 L134 162 Z" fill="url(#${p}-cloak)" ${ink(4)}/>` +
    shade('M164 170 L186 186 L180 198 L160 186 Z', 0.35) +
    `<path d="M172 184 L190 182 L194 198 L178 202 Z" fill="url(#${p}-leather)" ${ink(3)}/>` +
    `<path d="M186 194 C198 172 206 150 204 124 C214 146 212 172 194 200 Z" fill="url(#${p}-steel)" ${ink(3)}/>` +
    `<g filter="url(#${p}-bloom)"><path d="M204 128 C210 150 206 172 194 196" fill="none" stroke="#ff5a8e" stroke-width="1.8"/></g>` +
    `<path d="M180 200 L198 190" fill="none" ${ink(4)}/>` +
    `<circle cx="188" cy="196" r="5.5" fill="#3a2c26" ${ink(2.5)}/>`;

  return { defs, body: `<g filter="url(#${p}-ink)">${back}${body}</g>` };
}

// ---------------------------------------------------------------------------
// DRUIDE (Feuille)
// ---------------------------------------------------------------------------
function druide(p: string): Drawing {
  const defs =
    lin(`${p}-bark`, [[0, '#8a6a4c'], [0.5, '#5c4330'], [1, '#2e2118']]) +
    lin(`${p}-barkb`, [[0, '#4e3a2a'], [1, '#22180f']]) +
    lin(`${p}-moss`, [[0, '#8fbf5e'], [0.5, '#4f7a3c'], [1, '#26401f']]) +
    lin(`${p}-skin`, [[0, '#c8a07a'], [1, '#7a5638']]) +
    lin(`${p}-antler`, [[0, '#e6d6b8'], [1, '#9a8466']]) +
    rad(`${p}-sprout`, [[0, '#d8ffc0'], [0.35, '#5fbf6a', 0.8], [1, '#5fbf6a', 0]]) +
    roughFilter(`${p}-ink`, 2.2, 11) +
    bloomFilter(`${p}-bloom`, 2.6);

  const leaf = (x: number, y: number, a: number, s = 1, c = `url(#${p}-moss)`): string =>
    `<path transform="translate(${x} ${y}) rotate(${a}) scale(${s})" d="M0 0 C4 -6 12 -7 16 0 C12 6 4 6 0 0 Z" fill="${c}" ${ink(2)}/>`;

  // Bois de cerf : trait d'encre épais puis os par-dessus.
  const antler = (d: string, back: boolean): string =>
    `<path d="${d}" fill="none" ${ink(back ? 9 : 10)}/>` +
    `<path d="${d}" fill="none" stroke="${back ? '#8a765c' : `url(#${p}-antler)`}" stroke-width="${back ? 4.5 : 5.5}" stroke-linecap="round" stroke-linejoin="round"/>`;

  const backAntler = 'M100 70 C92 52 84 40 74 22 M88 46 L68 42 M80 32 L84 12';
  const frontAntler = 'M124 66 C132 48 140 36 152 18 M138 42 L160 40 M146 28 L140 8 M132 54 L150 58';
  const staff = 'M184 312 C178 268 188 226 178 186 C170 150 182 112 174 74 C170 58 174 46 182 40';

  const back =
    antler(backAntler, true) +
    leaf(72, 22, -120, 0.9) + leaf(66, 42, 160, 0.9) + leaf(84, 12, -80, 0.8) +
    // manche arrière
    `<path d="M76 138 C62 160 58 186 62 206 L82 208 C84 186 88 164 96 146 Z" fill="url(#${p}-barkb)" ${ink(4)}/>` +
    `<path d="M58 204 C62 214 80 216 86 206 L84 198 L60 198 Z" fill="url(#${p}-moss)" ${ink(3)}/>`;

  const robe =
    `<path d="M74 136 C64 190 52 250 38 312 L176 312 C164 252 156 196 150 136 C126 124 96 124 74 136 Z" fill="url(#${p}-bark)" ${ink(4.5)}/>` +
    shade('M140 134 L150 136 C156 196 164 252 176 312 L144 312 C142 250 140 190 140 134 Z', 0.42) +
    // écorce : rainures verticales
    `<path d="M92 150 C88 200 82 250 74 306 M110 146 C108 200 106 256 104 308 M128 148 C130 200 132 256 136 308" fill="none" ${ink(2.2)} opacity=".75"/>` +
    light('M84 150 C78 200 70 250 60 300', '#b89470', 2, 0.55) +
    hatch('M150 220 l10 -8 M152 236 l12 -10 M154 252 l12 -10 M156 268 l12 -10 M158 284 l12 -10') +
    // ourlet de mousse et racines
    `<path d="M38 312 C44 296 56 300 62 290 C70 300 82 294 90 300 C100 292 112 300 120 294 C130 302 144 294 152 302 C160 296 170 302 176 312 Z" fill="url(#${p}-moss)" ${ink(3.5)}/>` +
    `<path d="M48 312 C44 306 36 308 30 312 M166 312 C172 306 180 306 186 312" fill="none" ${ink(3)}/>` +
    // ceinture de lianes
    `<path d="M72 184 C96 192 130 192 154 182" fill="none" stroke="#4f7a3c" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M72 184 C96 192 130 192 154 182" fill="none" ${ink(1.6)}/>` +
    leaf(96, 190, 100, 0.8) + leaf(114, 192, 80, 0.7);

  const head =
    // mante de mousse sur les épaules
    `<path d="M64 140 C70 118 96 108 116 110 C140 110 158 122 164 144 C150 152 136 146 124 152 C110 146 96 154 84 148 C76 152 68 148 64 140 Z" fill="url(#${p}-moss)" ${ink(4)}/>` +
    shade('M140 116 C154 124 162 134 164 144 C152 150 140 146 132 148 C140 138 142 126 140 116 Z', 0.35) +
    light('M72 132 C84 118 100 112 116 112', '#c8f0a0', 2, 0.6) +
    // visage (profil vers la droite)
    `<path d="M100 74 C108 62 128 62 136 74 L140 88 L146 94 L138 98 L136 110 C128 118 110 118 102 110 C96 98 96 84 100 74 Z" fill="url(#${p}-skin)" ${ink(4)}/>` +
    shade('M128 70 C134 76 138 86 140 88 L146 94 L138 98 L136 110 C132 114 126 116 122 116 C130 104 132 86 128 70 Z', 0.35) +
    `<path d="M114 84 L132 82" fill="none" ${ink(3.5)}/>` +
    `<g filter="url(#${p}-bloom)"><circle cx="128" cy="88" r="2.6" fill="#a8ff9a"/></g>` +
    // barbe de mousse
    `<path d="M104 104 C110 114 126 116 138 106 C140 124 132 146 120 162 C116 150 108 156 104 146 C98 136 100 118 104 104 Z" fill="url(#${p}-moss)" ${ink(3.5)}/>` +
    hatch('M112 126 l4 10 M120 124 l4 12 M128 122 l2 10', 1.3, 0.6) +
    // capuche de feuilles
    `<path d="M96 92 C88 70 100 54 118 54 C132 54 140 62 140 72 C128 64 112 66 104 78 C100 84 98 90 96 92 Z" fill="url(#${p}-moss)" ${ink(3.5)}/>` +
    light('M98 74 C102 62 112 56 124 56', '#c8f0a0', 2, 0.7) +
    antler(frontAntler, false) +
    leaf(152, 18, -50, 1) + leaf(160, 40, 10, 0.9) + leaf(140, 8, -100, 0.9) + leaf(150, 58, 30, 0.8) +
    leaf(108, 56, -150, 0.9) + leaf(132, 54, -30, 0.8);

  const staffArm =
    // bâton noueux
    `<path d="${staff}" fill="none" ${ink(11)}/>` +
    `<path d="${staff}" fill="none" stroke="url(#${p}-bark)" stroke-width="6" stroke-linecap="round"/>` +
    `<path d="M176 120 l8 -4 M180 232 l8 -2" fill="none" ${ink(5)}/>` +
    `<circle cx="178" cy="176" r="5" fill="#5c4330" ${ink(3)}/>` +
    // pousse lumineuse
    `<circle cx="184" cy="34" r="22" fill="url(#${p}-sprout)"/>` +
    `<g filter="url(#${p}-bloom)">` +
    `<path d="M182 40 C182 30 186 24 190 20" fill="none" stroke="#9ae07a" stroke-width="2.6" stroke-linecap="round"/>` +
    leaf(188, 22, -60, 0.9, '#7ee08a') + leaf(184, 28, -150, 0.8, '#5fbf6a') +
    `</g>` +
    // manche avant + main sur le bâton
    `<path d="M140 140 C154 150 166 162 176 170 L168 186 C152 178 138 168 128 156 Z" fill="url(#${p}-bark)" ${ink(4)}/>` +
    shade('M164 164 L176 170 L168 186 L158 180 Z', 0.4) +
    `<path d="M164 168 C176 162 190 168 188 182 C184 192 168 192 164 184 Z" fill="url(#${p}-skin)" ${ink(3.5)}/>` +
    `<path d="M170 174 L184 172 M170 180 L184 180" fill="none" ${ink(2)}/>` +
    `<path d="M128 156 C134 162 144 166 152 168" fill="none" stroke="#8fbf5e" stroke-width="4" stroke-linecap="round"/>`;

  return { defs, body: `<g filter="url(#${p}-ink)">${back}${robe}${head}${staffArm}</g>` };
}

const DRAW: Record<HeroId, (p: string) => Drawing> = { colosse, assassin, druide };

function heroArt(id: HeroId): string {
  const d = DRAW[id](id);
  return `<svg ${SVGNS} viewBox="0 0 220 320"><defs>${d.defs}</defs>${d.body}</svg>`;
}

const PORTRAIT_BG: Record<HeroId, [string, string, string]> = {
  colosse: ['#7a4418', '#3a1f0c', '#e08a3c'],
  assassin: ['#6e1f3c', '#2a0b18', '#d9487a'],
  druide: ['#25562c', '#0d200f', '#5fbf6a'],
};

// cadrage du buste : translate(cx cy) scale(s) translate(-hx -hy)
const PORTRAIT_FRAME: Record<HeroId, string> = {
  colosse: 'translate(50 50) scale(1.55) translate(-116 -78)',
  assassin: 'translate(46 52) scale(1.5) translate(-148 -120)',
  druide: 'translate(48 58) scale(1.25) translate(-118 -84)',
};

function heroPortrait(id: HeroId): string {
  const p = `${id}-por`;
  const d = DRAW[id](p);
  const [c1, c2, acc] = PORTRAIT_BG[id];
  const bg =
    rad(`${p}-bg`, [[0, c1], [1, c2]], 'cx="40%" cy="35%" r="75%"') +
    rad(`${p}-rim`, [[0.6, acc, 0], [1, acc, 0.35]]);
  const rays = Array.from({ length: 10 }, (_, i) => {
    const a = (i / 10) * Math.PI * 2;
    const x = 50 + Math.cos(a) * 80;
    const y = 50 + Math.sin(a) * 80;
    const x2 = 50 + Math.cos(a + 0.12) * 80;
    const y2 = 50 + Math.sin(a + 0.12) * 80;
    return `M50 50 L${x.toFixed(1)} ${y.toFixed(1)} L${x2.toFixed(1)} ${y2.toFixed(1)} Z`;
  }).join(' ');
  return (
    `<svg ${SVGNS} viewBox="0 0 100 100"><defs>${bg}${d.defs}</defs>` +
    `<rect width="100" height="100" fill="url(#${p}-bg)"/>` +
    `<path d="${rays}" fill="${acc}" opacity=".08"/>` +
    `<g transform="${PORTRAIT_FRAME[id]}">${d.body}</g>` +
    `<rect width="100" height="100" fill="url(#${p}-rim)"/>` +
    `</svg>`
  );
}

export const HERO_ART: Record<HeroId, string> = {
  colosse: heroArt('colosse'),
  assassin: heroArt('assassin'),
  druide: heroArt('druide'),
};

export const HERO_PORTRAIT: Record<HeroId, string> = {
  colosse: heroPortrait('colosse'),
  assassin: heroPortrait('assassin'),
  druide: heroPortrait('druide'),
};

// ---------------------------------------------------------------------------
// DÉCOR DE L'ARÈNE
// ---------------------------------------------------------------------------
function buildBackdrop(): string {
  const p = 'backdrop';
  let seed = 1337;
  const rnd = (): number => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const f = (n: number): string => n.toFixed(1).replace(/\.0$/, '');

  const defs =
    lin(`${p}-sky`, [[0, '#0d0a12'], [0.45, '#1e1420'], [0.8, '#3e2226'], [1, '#6a3a26']], 0, 1) +
    lin(`${p}-mtn`, [[0, '#2a1c24'], [1, '#1a1218']], 0, 1) +
    lin(`${p}-col`, [[0, '#6a5a50'], [0.45, '#4a3e38'], [1, '#221a18']], 1, 0) +
    lin(`${p}-colr`, [[0, '#2a201c'], [0.55, '#4a3e38'], [1, '#5e4e44']], 1, 0) +
    lin(`${p}-wall`, [[0, '#3a2e2a'], [1, '#221a18']], 0, 1) +
    rad(`${p}-floorlight`, [[0, '#f0b070', 0.42], [0.45, '#b0683a', 0.18], [1, '#b0683a', 0]]) +
    rad(`${p}-floordark`, [[0.35, '#000000', 0], [1, '#000000', 0.55]]) +
    rad(`${p}-fire`, [[0, '#ffc070', 0.55], [0.4, '#e08a3c', 0.2], [1, '#e08a3c', 0]]) +
    rad(`${p}-vig`, [[0.55, '#000000', 0], [1, '#050304', 0.85]], 'cx="50%" cy="48%" r="72%"') +
    `<linearGradient id="${p}-bottom" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#050304" stop-opacity="0"/><stop offset="1" stop-color="#050304" stop-opacity=".78"/></linearGradient>` +
    `<linearGradient id="${p}-horizon" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2420" stop-opacity=".95"/><stop offset="1" stop-color="#3a2420" stop-opacity="0"/></linearGradient>` +
    lin(`${p}-ptopL`, [[0, '#8a7462'], [0.5, '#5e4c40'], [1, '#3a2e28']]) +
    lin(`${p}-ptopR`, [[0, '#6e7078'], [0.5, '#4a4c56'], [1, '#2c2c34']]) +
    lin(`${p}-pface`, [[0, '#3a2e28'], [1, '#18110e']], 0, 1) +
    lin(`${p}-pfaceR`, [[0, '#30303a'], [1, '#121218']], 0, 1) +
    rad(`${p}-glowL`, [[0, '#e08a3c', 0.45], [1, '#e08a3c', 0]]) +
    rad(`${p}-glowR`, [[0, '#7aa8d8', 0.35], [1, '#7aa8d8', 0]]) +
    bloomFilter(`${p}-bloom`, 3) +
    `<filter id="${p}-blur"><feGaussianBlur stdDeviation="1.4"/></filter>`;

  const out: string[] = [];

  // --- Ciel crépusculaire
  out.push(`<rect width="1280" height="270" fill="url(#${p}-sky)"/>`);
  // étoiles discrètes
  let stars = '';
  for (let i = 0; i < 60; i++) {
    const x = rnd() * 1280;
    const y = rnd() * 150;
    stars += `M${f(x)} ${f(y)}h1.4`;
  }
  out.push(`<path d="${stars}" stroke="#e8d8c8" stroke-width="1.4" stroke-linecap="round" opacity=".35"/>`);
  // lune voilée à gauche
  out.push(`<circle cx="250" cy="80" r="34" fill="#d8b898" opacity=".18"/><circle cx="250" cy="80" r="24" fill="#e8cdb0" opacity=".35"/>`);

  // --- Plan lointain : montagnes / falaises
  out.push(
    `<path d="M0 200 L60 150 L120 176 L190 120 L260 168 L330 140 L420 178 L500 150 L580 182 L660 160 L740 186 L820 150 L900 176 L980 128 L1060 170 L1130 124 L1200 160 L1280 140 L1280 270 L0 270 Z" fill="url(#${p}-mtn)" opacity=".9"/>`,
  );

  // --- Ruines lointaines (petites arches, silhouette)
  const farArch = (x: number, y: number, w: number, h: number): string => {
    const r = w / 2;
    return `M${x} ${y} L${x} ${y - h + r} A${r} ${r} 0 0 1 ${x + w} ${y - h + r} L${x + w} ${y} L${x + w - 6} ${y} L${x + w - 6} ${y - h + r} A${r - 6} ${r - 6} 0 0 0 ${x + 6} ${y - h + r} L${x + 6} ${y} Z`;
  };
  let far = '';
  for (let x = -20; x < 1300; x += 64) {
    const h = 54 + ((x * 7) % 23);
    if (x > 380 && x < 880 && (x / 64) % 2 < 1) continue; // centre plus calme
    far += farArch(x, 236, 52, h);
  }
  out.push(`<path d="${far}" fill="#2a1c22" opacity=".85"/>`);

  // --- Plan moyen : colonnades avec arches, à gauche et à droite
  const column = (x: number, top: number, w: number, base: number, right: boolean, broken: boolean): string => {
    const g = right ? `${p}-colr` : `${p}-col`;
    const topEdge = broken
      ? `L${x + w} ${top + 14} L${x + w * 0.7} ${top + 4} L${x + w * 0.45} ${top + 18} L${x + w * 0.2} ${top}`
      : `L${x + w} ${top}`;
    let s =
      `<path d="M${x - 6} ${base} L${x - 6} ${base - 14} L${x} ${base - 18} L${x} ${top} ${topEdge} ${broken ? `L${x} ${top}` : ''} L${x + w} ${top} L${x + w} ${base - 18} L${x + w + 6} ${base - 14} L${x + w + 6} ${base} Z" fill="url(#${g})" ${ink(3)}/>`;
    if (!broken) s += `<path d="M${x - 8} ${top} L${x + w + 8} ${top} L${x + w + 4} ${top - 12} L${x - 4} ${top - 12} Z" fill="url(#${g})" ${ink(3)}/>`;
    // cannelures
    s += `<path d="M${x + w * 0.33} ${top + 20} L${x + w * 0.33} ${base - 20} M${x + w * 0.66} ${top + 20} L${x + w * 0.66} ${base - 20}" stroke="${INKC}" stroke-width="1.4" opacity=".55"/>`;
    // ombre côté opposé à la lumière
    s += right
      ? `<path d="M${x} ${top + 2} L${x + w * 0.3} ${top + 2} L${x + w * 0.3} ${base - 18} L${x} ${base - 18} Z" fill="${INKC}" opacity=".35"/>`
      : `<path d="M${x + w * 0.7} ${top + 2} L${x + w} ${top + 2} L${x + w} ${base - 18} L${x + w * 0.7} ${base - 18} Z" fill="${INKC}" opacity=".35"/>`;
    return s;
  };
  const archBetween = (x1: number, x2: number, y: number, right: boolean): string => {
    const r = (x2 - x1) / 2;
    const g = right ? `${p}-colr` : `${p}-col`;
    return `<path d="M${x1} ${y} A${r} ${r * 0.9} 0 0 1 ${x2} ${y} L${x2} ${y - 22} L${x1} ${y - 22} Z" fill="none"/>` +
      `<path d="M${x1} ${y} A${r} ${r * 0.9} 0 0 1 ${x2} ${y} L${x2} ${y - r * 0.9 - 26} L${x1} ${y - r * 0.9 - 26} Z" fill="url(#${g})" ${ink(3)}/>` +
      `<path d="M${x1 + 4} ${y} A${r - 4} ${(r - 4) * 0.9} 0 0 1 ${x2 - 4} ${y}" fill="none" stroke="#8a7464" stroke-width="2" opacity=".5"/>`;
  };
  // gauche
  out.push(archBetween(36, 150, 130, false));
  out.push(column(16, 120, 30, 262, false, false));
  out.push(column(140, 120, 30, 262, false, false));
  out.push(column(262, 168, 26, 262, false, true));
  out.push(`<path d="M150 130 L196 130 L204 118 L230 126 L236 140 L192 142 Z" fill="url(#${p}-col)" ${ink(3)}/>`);
  // droite (miroir)
  out.push(archBetween(1130, 1244, 130, true));
  out.push(column(1234, 120, 30, 262, true, false));
  out.push(column(1110, 120, 30, 262, true, false));
  out.push(column(992, 168, 26, 262, true, true));
  out.push(`<path d="M1130 130 L1084 130 L1076 118 L1050 126 L1044 140 L1088 142 Z" fill="url(#${p}-colr)" ${ink(3)}/>`);

  // --- Muret du fond
  let wall = `<path d="M0 238 L1280 238 L1280 268 L0 268 Z" fill="url(#${p}-wall)" ${ink(3)}/>`;
  let joints = '';
  for (let x = 0; x < 1280; x += 46) joints += `M${x + ((x / 46) % 2) * 20} 238 v30 `;
  wall += `<path d="${joints} M0 253 H1280" stroke="${INKC}" stroke-width="1.6" opacity=".6"/>`;
  wall += `<path d="M0 240 H1280" stroke="#7a6252" stroke-width="1.6" opacity=".45"/>`;
  out.push(wall);

  // --- Sol : dalles en perspective
  const H = 196; // ligne d'horizon (point de fuite)
  const A = 2600;
  const B = 660;
  const yAt = (d: number): number => H + A / d;
  const xAt = (X: number, d: number): number => 640 + (X * B) / d;
  out.push(`<rect x="0" y="262" width="1280" height="458" fill="#2c231e"/>`);
  let tiles = '';
  const tones = ['#3b312a', '#41362e', '#362d27', '#463a31', '#3e332b', '#332a24'];
  let cracks = '';
  const dMin = 2600 / 524;
  for (let k = 0, d = dMin; d < 36; k++, d += 1) {
    const d2 = d + 1;
    const y1 = yAt(d2);
    const y2 = yAt(d);
    const off = k % 2 ? 0.5 : 0;
    const sw = Math.max(0.5, 14 / d);
    for (let X = -40; X < 40; X++) {
      const xa = X + off;
      const xb = xa + 1;
      const xs = [xAt(xa, d2), xAt(xb, d2), xAt(xb, d), xAt(xa, d)];
      if (Math.max(...xs) < -10 || Math.min(...xs) > 1290) continue;
      const tone = tones[Math.floor(rnd() * tones.length)];
      tiles += `<path d="M${f(xs[0])} ${f(y1)}L${f(xs[1])} ${f(y1)}L${f(xs[2])} ${f(y2)}L${f(xs[3])} ${f(y2)}Z" fill="${tone}" stroke="${INKC}" stroke-width="${f(sw)}"/>`;
      if (d < 12 && rnd() < 0.18) {
        const cx = (xs[2] + xs[3]) / 2 + (rnd() - 0.5) * 30 / d * 5;
        const cy = (y1 + y2) / 2;
        cracks += `M${f(cx - 12 * 5 / d)} ${f(cy - 4)} l${f(8 * 5 / d)} ${f(4)} l${f(6 * 5 / d)} -3 l${f(8 * 5 / d)} ${f(5)} `;
      }
    }
  }
  out.push(tiles);
  out.push(`<path d="${cracks}" fill="none" stroke="${INKC}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`);
  // biseau clair sur le bord haut des dalles proches (relief)
  let bevel = '';
  for (let k = 0, d = dMin; d < 12; k++, d += 1) {
    const y = yAt(d + 1) + 2.5 * (5 / d);
    bevel += `M0 ${f(y)} H1280 `;
  }
  out.push(`<path d="${bevel}" stroke="#8a7462" stroke-width="1.2" opacity=".22"/>`);
  // lumière centrale + brume de l'horizon
  out.push(`<rect x="0" y="262" width="1280" height="458" fill="url(#${p}-floordark)"/>`);
  out.push(`<ellipse cx="640" cy="470" rx="640" ry="260" fill="url(#${p}-floorlight)"/>`);
  out.push(`<ellipse cx="236" cy="320" rx="220" ry="70" fill="url(#${p}-fire)"/><ellipse cx="1044" cy="320" rx="220" ry="70" fill="url(#${p}-fire)"/>`);
  out.push(`<rect x="0" y="262" width="1280" height="70" fill="url(#${p}-horizon)"/>`);
  out.push(`<path d="M0 266 H1280" stroke="${INKC}" stroke-width="3"/>`);

  // --- Braseros
  const brazier = (x: number, y: number): string =>
    `<ellipse cx="${x}" cy="${y - 60}" rx="190" ry="150" fill="url(#${p}-fire)"/>` +
    `<path d="M${x - 22} ${y} L${x - 6} ${y - 40} M${x + 22} ${y} L${x + 6} ${y - 40} M${x} ${y + 2} L${x} ${y - 40}" fill="none" ${ink(5)}/>` +
    `<path d="M${x - 22} ${y} L${x - 6} ${y - 40} M${x + 22} ${y} L${x + 6} ${y - 40}" fill="none" stroke="#5a4a40" stroke-width="2"/>` +
    `<path d="M${x - 30} ${y - 52} C${x - 28} ${y - 36} ${x + 28} ${y - 36} ${x + 30} ${y - 52} Z" fill="#3a2e28" ${ink(4)}/>` +
    `<ellipse cx="${x}" cy="${y - 52}" rx="30" ry="7" fill="#7a3a18" ${ink(3)}/>` +
    `<path d="M${x - 26} ${y - 48} C${x - 10} ${y - 44} ${x + 10} ${y - 44} ${x + 26} ${y - 48}" fill="none" stroke="#e08a3c" stroke-width="2" opacity=".7"/>` +
    `<g filter="url(#${p}-bloom)">` +
    `<path d="M${x - 22} ${y - 54} C${x - 26} ${y - 76} ${x - 12} ${y - 84} ${x - 10} ${y - 100} C${x - 2} ${y - 88} ${x + 2} ${y - 110} ${x + 4} ${y - 122} C${x + 12} ${y - 104} ${x + 22} ${y - 92} ${x + 14} ${y - 80} C${x + 24} ${y - 76} ${x + 26} ${y - 64} ${x + 22} ${y - 54} Z" fill="#e8742c" ${ink(3)}/>` +
    `<path d="M${x - 12} ${y - 54} C${x - 14} ${y - 70} ${x - 4} ${y - 74} ${x} ${y - 90} C${x + 8} ${y - 76} ${x + 16} ${y - 68} ${x + 12} ${y - 54} Z" fill="#ffc45a"/>` +
    `<path d="M${x - 4} ${y - 56} C${x - 6} ${y - 64} ${x} ${y - 70} ${x + 2} ${y - 76} C${x + 6} ${y - 66} ${x + 8} ${y - 62} ${x + 4} ${y - 56} Z" fill="#fff2c0"/>` +
    `</g>` +
    `<circle cx="${x - 14}" cy="${y - 132}" r="1.6" fill="#ffc070" opacity=".8"/><circle cx="${x + 10}" cy="${y - 146}" r="1.2" fill="#ffc070" opacity=".6"/>`;
  out.push(brazier(236, 300));
  out.push(brazier(1044, 300));

  // --- Cercle de duel gravé
  const cx = 640;
  const cy = 470;
  let circle =
    `<ellipse cx="${cx}" cy="${cy}" rx="196" ry="66" fill="#000" opacity=".18"/>` +
    `<ellipse cx="${cx}" cy="${cy + 2}" rx="170" ry="55" fill="none" stroke="#8a7462" stroke-width="3" opacity=".35"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="170" ry="55" fill="none" stroke="${INKC}" stroke-width="5"/>` +
    `<ellipse cx="${cx}" cy="${cy + 1.5}" rx="136" ry="43" fill="none" stroke="#8a7462" stroke-width="2" opacity=".35"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="136" ry="43" fill="none" stroke="${INKC}" stroke-width="3.5"/>` +
    `<ellipse cx="${cx}" cy="${cy}" rx="40" ry="13" fill="none" stroke="${INKC}" stroke-width="3" opacity=".8"/>`;
  // trois branches (pierre / feuille / ciseaux) depuis le centre
  const accents = ['#e08a3c', '#5fbf6a', '#d9487a'];
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * Math.PI * 2) / 3;
    const x1 = cx + Math.cos(a) * 40;
    const y1 = cy + Math.sin(a) * 13;
    const x2 = cx + Math.cos(a) * 136;
    const y2 = cy + Math.sin(a) * 43;
    circle += `<path d="M${f(x1)} ${f(y1)} L${f(x2)} ${f(y2)}" stroke="${INKC}" stroke-width="3"/>`;
    const gx = cx + Math.cos(a) * 153;
    const gy = cy + Math.sin(a) * 49;
    circle += `<circle cx="${f(gx)}" cy="${f(gy)}" r="5" fill="${accents[i]}" opacity=".55" filter="url(#${p}-blur)"/>`;
  }
  // runes entre les deux anneaux
  const glyphs = [
    'M-5 5 L0 -6 L5 5 M-3 0 H3',
    'M-4 -6 V6 M-4 -6 L4 0 L-4 4',
    'M-5 -5 L5 5 M5 -5 L-5 5',
    'M0 -6 V6 M-5 -2 L0 -6 L5 -2',
    'M-5 -6 L5 -6 L-5 6 L5 6',
    'M-4 -6 L4 6 M-4 0 H4',
    'M0 -6 L5 0 L0 6 L-5 0 Z',
    'M-5 6 V-6 L5 6 V-6',
  ];
  let runes = '';
  const N = 20;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.08;
    const gx = cx + Math.cos(a) * 153;
    const gy = cy + Math.sin(a) * 49;
    const s = 0.8 + 0.25 * Math.sin(a); // plus grand au premier plan
    runes += `<path transform="translate(${f(gx)} ${f(gy)}) scale(${f(s)} ${f(s * 0.5)})" d="${glyphs[i % glyphs.length]}"/>`;
  }
  circle += `<g fill="none" stroke="#c9a56a" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".55">${runes}</g>`;
  out.push(circle);

  // --- Estrades
  const platform = (x: number, y: number, right: boolean): string => {
    const rx = 115;
    const ry = 34;
    const t = 18;
    const top = right ? `${p}-ptopR` : `${p}-ptopL`;
    const face = right ? `${p}-pfaceR` : `${p}-pface`;
    const glow = right ? `${p}-glowR` : `${p}-glowL`;
    const rim = right ? '#7aa8d8' : '#e08a3c';
    let s =
      `<ellipse cx="${x}" cy="${y + t + 8}" rx="${rx + 34}" ry="${ry + 18}" fill="url(#${glow})"/>` +
      `<ellipse cx="${x + 6}" cy="${y + t + 6}" rx="${rx + 6}" ry="${ry + 6}" fill="#000" opacity=".45"/>` +
      // face avant
      `<path d="M${x - rx} ${y} A${rx} ${ry} 0 0 0 ${x + rx} ${y} L${x + rx} ${y + t} A${rx} ${ry} 0 0 1 ${x - rx} ${y + t} Z" fill="url(#${face})" ${ink(4)}/>`;
    // blocs de la face avant
    let joints = '';
    for (let i = 1; i < 8; i++) {
      const a = Math.PI - (i / 8) * Math.PI;
      const jx = x + Math.cos(a) * rx;
      const jy = y + Math.sin(a) * ry;
      joints += `M${f(jx)} ${f(jy)} v${t} `;
    }
    s += `<path d="${joints}" stroke="${INKC}" stroke-width="2"/>`;
    // dessus
    s +=
      `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#${top})" ${ink(4)}/>` +
      `<ellipse cx="${x}" cy="${y}" rx="${rx - 22}" ry="${ry - 7}" fill="none" stroke="${INKC}" stroke-width="2.4" opacity=".75"/>` +
      `<ellipse cx="${x}" cy="${y + 1}" rx="${rx - 22}" ry="${ry - 7}" fill="none" stroke="${rim}" stroke-width="1.6" opacity=".45"/>`;
    // dalles rayonnantes du dessus
    let rays = '';
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.2;
      rays += `M${f(x + Math.cos(a) * (rx - 22))} ${f(y + Math.sin(a) * (ry - 7))} L${f(x + Math.cos(a) * rx)} ${f(y + Math.sin(a) * ry)} `;
    }
    s += `<path d="${rays}" stroke="${INKC}" stroke-width="1.8" opacity=".7"/>`;
    // lumière sur l'arête haute gauche, ombre en bas à droite
    s += `<path d="M${x - rx + 8} ${y - 6} A${rx - 4} ${ry - 4} 0 0 1 ${x + 20} ${y - ry + 4}" fill="none" stroke="#e8d0b0" stroke-width="2" opacity=".35"/>`;
    s += `<path d="M${x + rx - 2} ${y + 4} A${rx} ${ry} 0 0 1 ${x + 10} ${y + ry - 1}" fill="none" stroke="${rim}" stroke-width="2.4" opacity=".6"/>`;
    s += `<path d="M${x + 40} ${y + t + ry - 6} l12 -10 M${x + 60} ${y + t + ry - 10} l12 -10 M${x + 80} ${y + t + ry - 16} l10 -9" stroke="${INKC}" stroke-width="1.4" opacity=".7"/>`;
    return s;
  };
  out.push(platform(150, 470, false));
  out.push(platform(1130, 470, true));

  // --- Colonnes de premier plan (parallaxe), très sombres, aux bords
  out.push(
    `<path d="M-10 0 L44 0 L48 40 L40 46 L40 720 L-10 720 Z" fill="#140e0c" ${ink(4)}/>` +
      `<path d="M30 60 L30 700" stroke="#4a3a30" stroke-width="2" opacity=".5"/>` +
      `<path d="M1290 0 L1236 0 L1232 40 L1240 46 L1240 720 L1290 720 Z" fill="#100c0e" ${ink(4)}/>` +
      `<path d="M1250 60 L1250 700" stroke="#3a3440" stroke-width="2" opacity=".45"/>`,
  );

  // --- Vignettes
  out.push(`<rect width="1280" height="720" fill="url(#${p}-vig)"/>`);
  out.push(`<rect x="0" y="560" width="1280" height="160" fill="url(#${p}-bottom)"/>`);

  return `<svg ${SVGNS} viewBox="0 0 1280 720" preserveAspectRatio="xMidYMid slice"><defs>${defs}</defs>${out.join('')}</svg>`;
}

export const BACKDROP: string = buildBackdrop();
