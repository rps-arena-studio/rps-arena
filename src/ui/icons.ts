// Icônes en pixel art maison (aucun asset externe) : chaque sprite est une grille 16x16
// dessinée à la main, une lettre par pixel, rendue en SVG net (crispEdges).
import type { RankId } from '../engine/ranks';
import type { HeroId, Sym } from '../engine/types';
import symRock from '../assets/symbols/rock.png?inline';
import symPaper from '../assets/symbols/paper.png?inline';
import symScissors from '../assets/symbols/scissors.png?inline';


/** Palette : peu de couleurs, saturées, avec un contour sombre unique. */
const PAL: Record<string, string> = {
  k: '#14101f', // contour
  w: '#ffffff', e: '#c9c9d6', E: '#6c6a80',
  o: '#ffc27a', R: '#ff8a2a', r: '#b8501a', // Pierre
  g: '#a8f5c0', P: '#2fd27a', p: '#16824a', // Feuille
  m: '#ff9ccc', S: '#ff3d96', s: '#a8165c', // Ciseaux
  y: '#ffe15a', Y: '#d89a1c',
  b: '#7fd8ff', B: '#2f86c8',
  v: '#aab4ff', V: '#5a64c8',
  d: '#5e4c94', D: '#2e2454',
  u: '#dcbcff', U: '#8f62d8',
  h: '#ff4d6d', H: '#a81a3a',
  n: '#b07a4a', N: '#6b4128',
  f: '#f6cfa2',
};

function sprite(rows: string[], cls = '', pal: Record<string, string> = PAL) {
  let rects = '';
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let n = 1;
      while (row[x + n] === c) n++;
      if (pal[c]) rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${pal[c]}"/>`;
      x += n;
    }
  });
  return `<svg class="ico px ${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

/** Symboles Pierre / Feuille / Ciseaux : images pixel art (src/assets/symbols), embarquées dans le code. */
const symImg = (src: string, alt: string) =>
  `<img class="ico sym-ico" src="${src}" alt="${alt}" draggable="false" aria-hidden="true">`;
export const SYM_ICON: Record<Sym, string> = {
  R: symImg(symRock, 'Pierre'),
  P: symImg(symPaper, 'Feuille'),
  S: symImg(symScissors, 'Ciseaux'),
};

export const CARD_ICON: Record<string, string> = {
  golem: sprite([
    '................',
    '.....kkkkkk.....',
    '....kRRRRRRk....',
    '....kRykkyRk....',
    '....kRRRRRrk....',
    '..kkkkRRRRkkkk..',
    '.kRRkRoRRRRkRrk.',
    '.koRkRRRRRrkRrk.',
    '.kRRkRRkRRrkRrk.',
    '.kkkkRRRkrrkkkk.',
    '....kRRrrrrk....',
    '....kRRkkrrk....',
    '...kRRk..kRrk...',
    '...kRRk..kRrk...',
    '...kkkk..kkkk...',
    '................',
  ]),
  dryade: sprite([
    '................',
    '.......kk.......',
    '......kPPk......',
    '.....kPgPPk.....',
    '....kPgPPPPk....',
    '....kPgPPPpk....',
    '...kPgPPkPPpk...',
    '...kPgPkPPPpk...',
    '...kPPkPPPppk...',
    '...kPkPPPpppk...',
    '....kkPPpppk....',
    '....kPkkppk.....',
    '.....kNkkk......',
    '.....kNk........',
    '......kk........',
    '................',
  ]),
  faucheur: sprite([
    '................',
    '..kkkkkkkk......',
    '.kSSSSSSSSkk....',
    '.kmmmmSSSSSSk...',
    '..kkkkkmmSSSk...',
    '.......kkmSSk...',
    '.........kkNk...',
    '..........kNk...',
    '.........kNk....',
    '........kNk.....',
    '.......kNk......',
    '......kNk.......',
    '.....kNk........',
    '....kNk.........',
    '....kk..........',
    '................',
  ]),
  sentinelle: sprite([
    '................',
    '..kkkkkkkkkkkk..',
    '..kvvvvwvvvvVk..',
    '..kvvvvwvvvvVk..',
    '..kvvvvwvvvvVk..',
    '..kwwwwwwwwwwk..',
    '..kvvvvwvvvvVk..',
    '..kvvvvwvvvvVk..',
    '...kvvvwvvvVk...',
    '...kvvvwvvvVk...',
    '....kvvwvvVk....',
    '.....kvwvVk.....',
    '......kwVk......',
    '.......kk.......',
    '................',
    '................',
  ]),
  eclair: sprite([
    '................',
    '.........kkkk...',
    '........kwyyk...',
    '.......kwyyk....',
    '......kwyyk.....',
    '.....kyyyk......',
    '....kyyyykkkk...',
    '...kyyyyyyyyk...',
    '...kkkkyyyyYk...',
    '......kyyyYk....',
    '.....kyyYYk.....',
    '....kyYYk.......',
    '...kyYk.........',
    '...kYk..........',
    '...kk...........',
    '................',
  ]),
  bouclier: sprite([
    '................',
    '....kkkkkkkk....',
    '...kbbbbbbbbk...',
    '..kbwwbbbbbbBk..',
    '..kbwbbbbbbbBk..',
    '..kbbbbbbbbbBk..',
    '..kbbbbbbbbbBk..',
    '..kbbbbbbbbBBk..',
    '...kbbbbbbbBk...',
    '...kbbbbbbBBk...',
    '....kbbbbbBk....',
    '.....kbbbBk.....',
    '......kbBk......',
    '.......kk.......',
    '................',
    '................',
  ]),
  feinte: sprite([
    '................',
    '................',
    '..kkkkkkkkkkkk..',
    '.kuuuuuuuuuuuuk.',
    '.kuwwuuuuuuuuUk.',
    '.kukkkuuuukkkUk.',
    '.kuukuuuuuukuUk.',
    '.kuuuuuuuuuuuUk.',
    '.kuuuuukkuuuuUk.',
    '..kuuuuuuuuuUk..',
    '..kuukuuuukuUk..',
    '...kuukkkkuUk...',
    '....kuuuuuUk....',
    '.....kkkkkk.....',
    '................',
    '................',
  ]),
  embuscade: sprite([
    '................',
    '................',
    '......kkkk......',
    '.....khhhhk.....',
    '.....khwhhk.....',
    '......kkkk......',
    '.k.k.k.k.k.k.k..',
    'kekekekekekekek.',
    'keeeeeeeeeeeeek.',
    'kEEEEEEEEEEEEEk.',
    '.kkkkkkkkkkkkk..',
    '..kEk.....kEk...',
    '.kEEEkkkkkEEEk..',
    '.kkkkkkkkkkkkk..',
    '................',
    '................',
  ]),
  charge: sprite([
    '................',
    '................',
    '........kk......',
    '........kok.....',
    '........kRok....',
    '.kkkkkkkkRRok...',
    '.kooooooooRRok..',
    '.kRRRRRRRRRRRrk.',
    '.krrrrrrrrRRrk..',
    '.kkkkkkkkRRrk...',
    '........kRrk....',
    '........krk.....',
    '........kk......',
    '................',
    '................',
    '................',
  ]),
  carapace: sprite([
    '................',
    '......kkkk......',
    '....kkggggkk....',
    '...kgggPPgggk...',
    '..kggPkkkkPggk..',
    '..kgPkgggPkPgk..',
    '.kggkgwggPkkPgk.',
    '.kgPkggggPPkPpk.',
    '.kgPkgggPPPkPpk.',
    '.kgPkkPPPPkkPpk.',
    '..kgPkkkkkkPpk..',
    '..kkPPPPPPPppk..',
    '...kkpppppppk...',
    '.....kkkkkkk....',
    '................',
    '................',
  ]),
  dague: sprite([
    '.......kk.......',
    '......kwek......',
    '......kwek......',
    '......kwek......',
    '......kwek......',
    '......kwek......',
    '......kwek......',
    '......kwek......',
    '...kkkkkkkkkk...',
    '...kmSSSSSSsk...',
    '...kkkkkkkkkk...',
    '......kNnk......',
    '......kNnk......',
    '......kNnk......',
    '.....kSSSsk.....',
    '......kkkk......',
  ]),
  jumelles: sprite([
    'kk............kk',
    'kwk..........kek',
    '.kwk........kek.',
    '..kwk......kek..',
    '...kwk....kek...',
    '....kwk..kek....',
    '.....kwkkek.....',
    '......kwek......',
    '......kewk......',
    '.....kekkwk.....',
    '....kSk..kSk....',
    '...kSSk..kSSk...',
    '..kSSk....kSSk..',
    '.kkkk......kkkk.',
    '................',
    '................',
  ]),
  ronces: sprite([
    '................',
    '.............kk.',
    '............kPk.',
    '.......k...kPk..',
    '......kek.kPk...',
    '.......kPkPk.k..',
    '......kPPPPkkek.',
    '.....kPkkPPPk...',
    '....kPk.kPk.....',
    '..k.kPk..k......',
    '.kekPk..........',
    '..kPPk..........',
    '..kPkkek........',
    '.kPk..k.........',
    '.kk.............',
    '................',
  ]),
  bosquet: sprite([
    '.......kk.......',
    '......kPPk......',
    '.....kPgPPk.....',
    '....kPgPPPpk....',
    '....kkkPPpkkk...',
    '...kPgPPPPPpk...',
    '..kPgPPPPPPppk..',
    '..kkkkPPPppkkk..',
    '..kPgPPPPPPppk..',
    '.kPgPPPPPPPPppk.',
    'kPPPPPPPPPPPpppk',
    'kkkkkkkNnkkkkkkk',
    '.......kNnk.....',
    '......kNNnk.....',
    '......kkkkk.....',
    '................',
  ]),
};

/** Portraits des héros (24x24) : versions simplifiées de leurs nouveaux modèles. */
const HERO_PAL: Record<string, string> = { ...PAL, x: '#7a3012', q: '#0e4a2a', Z: '#2e2454', F: '#d89a6a' };
export const HERO_ICON: Record<HeroId, string> = {
  colosse: sprite([
    '........................',
    '........kkkkkkkk........',
    '......kkooooooookk......',
    '.....koooRRRRRRoook.....',
    '.....koRRRRRRRRRRok.....',
    '..kkkkRRRRRRRRRRRrkkkk..',
    '.kookkkkkkkkkkkkkkkkook.',
    '.koRkkyyykkkkkkyyykkrok.',
    '.kRRkkkkkkkkkkkkkkkkrrk.',
    '.kRRRRRRRRRRRRRRRrrrrrk.',
    '.kRRRRxRRRRRRRRRRxrrrrk.',
    '..kRRRRRRkkkkkkRRrrrrk..',
    '.kkkkkRRRRRRRRRRRrkkkkk.',
    'koooRRkkRRRRRRRRkkrroook',
    'kooRRRRRkkRRRRkkRrrrrook',
    'koRRRRRRRRkkkkRxRrrrrrok',
    'kRRRRRRrxRRRRRRRxrrrrrrk',
    'kRRRRRRRrxRRRRRrRrrrrrrk',
    'kRRRRRRRRkRRRRkRRrrrrrrk',
    'kRRRRrRRRRkkkkRRRrrrrrrk',
    'kRRRRRrRRRxRRRrrrrrrrrrk',
    'kRRRRRRRRRRxRRrrrrrrrrrk',
    'kRRRRRRRRRRRRRrrrrrrrrrk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
  ], '', HERO_PAL),
  assassin: sprite([
    '..........kkkk..........',
    '.........kddddk.........',
    '........kdDDDDdk........',
    '.......kdDDDDDDdk.......',
    '......kdDDDDDDDDdk......',
    '.....kdDDDkkkkDDDdk.....',
    '....kdDDkSSSSSSkDDdk....',
    '....kdDkSSSkkSSSkDdk....',
    '...kdDkSSkkkkkkSSkDdk...',
    '...kdDkSkkmkkmkkSkDdk...',
    '...kdDkSkkkkkkkkSkDdk...',
    '...kdDkSkZZZZZZkSkDdk...',
    '..kdDDkSkZZZZZZkSkDDdk..',
    '..kdDDDkSkkkkkkSkDDDdk..',
    '..kSDDDDkkDDDDkkDDDDdk..',
    '.kSDDDDDDDDDDDDDDDDDDdk.',
    '.kmDDDZZZDDuuDDZZZDDDdk.',
    'kSDDDZZZZZDDuDZZZZZDDDdk',
    'kdSDZZZsZZZDDZZZsZZZDDdk',
    'kmDDZZZSZZZZZZZZSZZZDDdk',
    'kdSDZZZsZZZZZZZZsZZZDDdk',
    'kSDDDZZZZZZZZZZZZZZDDDdk',
    'kdDDDDZZZZZZZZZZZZDDDDdk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
  ], '', HERO_PAL),
  druide: sprite([
    '.kN..................Nk.',
    '.kNk..kN........Nk..kNk.',
    '..kNkkNk........kNkkNk..',
    '...kNNk..........kNNk...',
    '....kNk.kkkkkkkk.kNk....',
    '....kNkkPPPPPPPPkkNk....',
    '.....kkPPPPPPPPPPkk.....',
    '....kPPPkkkkkkkkPPPk....',
    '....kPPkFffffffFkPPk....',
    '...kPPkwwwffffwwwkPPk...',
    '...kPPkFkwffffwkFkPPk...',
    '...kPpkFffffffffFkpPk...',
    '...kPpkfffFFFFfffkpPk...',
    '..kgPpkwwwwwwwwwwkpPgk..',
    '..kPgpkwwwkwwkwwwkpgPk..',
    '.kgPPgkwwwwwwwwwwkgPPgk.',
    '.kPgPPgkwwwwwwwwkgPPgPk.',
    'kgPgPgPkwwwwwwwwkPgPgPgk',
    'kPpPgPpPkwwwwwwkPpPgPpPk',
    'kpPpPpPpPkkwwkkPpPpPpPpk',
    'kppPpqpPppPkkPppPpqpPppk',
    'kqppqppqpppyYpppqppqppqk',
    'kqqqqqqqqqqYYqqqqqqqqqqk',
    'kkkkkkkkkkkkkkkkkkkkkkkk',
  ], '', HERO_PAL),
};

export const ICON_HEART = sprite([
  '................',
  '..kkkk...kkkk...',
  '.khhhhk.khhhhk..',
  'khwwhhhkhhhhHHk.',
  'khwhhhhhhhhhHHk.',
  'khhhhhhhhhhhHHk.',
  '.khhhhhhhhhHHk..',
  '..khhhhhhhHHk...',
  '...khhhhhHHk....',
  '....khhhHHk.....',
  '.....khHHk......',
  '......kHk.......',
  '.......k........',
  '................',
  '................',
  '................',
], 'heart');
export const ICON_BOLT = CARD_ICON.eclair.replace('class="ico px ', 'class="ico px bolt ');


/** Haut-parleur actif (avec ondes) et coupé (avec croix), pour le bouton son du menu. */
export const ICON_SOUND_ON = fine([
  '................',
  '.......kk.......',
  '......kek...k...',
  '.....kwek..kbk..',
  '.kkkkwwek...kbk.',
  'kwwwwwwek.k..kb.',
  'kweeeeeek.kbk.kb',
  'kweeeeeek..kb.kb',
  'kweeeeeek..kb.kb',
  'kweeeeeek.kbk.kb',
  'kEEEEEEEk.k..kb.',
  '.kkkkEEEk...kbk.',
  '.....kEEk..kbk..',
  '......kEk...k...',
  '.......kk.......',
  '................',
]);
export const ICON_SOUND_OFF = fine([
  '................',
  '.......kk.......',
  '......kek.......',
  '.....kwek.......',
  '.kkkkwwek.......',
  'kwwwwwwek.hk..kh',
  'kweeeeeek.khk.hk',
  'kweeeeeek..khhk.',
  'kweeeeeek..khhk.',
  'kweeeeeek.khk.hk',
  'kEEEEEEEk.hk..kh',
  '.kkkkEEEk.......',
  '.....kEEk.......',
  '......kEk.......',
  '.......kk.......',
  '................',
]);

/** Billet vert (monnaie du jeu) : un « $ » clair dans un médaillon, coins numérotés. */
export const ICON_CASH = sprite([
  '................',
  '................',
  '................',
  'kkkkkkkkkkkkkkkk',
  'kggggggggggggggk',
  'kgPgPPpgpPPPgPpk',
  'kgPPPpgggpPPPPpk',
  'kgPPPpgPPpPPPPpk',
  'kgPPPpgggpPPPPpk',
  'kgPPPpPPgpPPPPpk',
  'kgPPPpgggpPPPPpk',
  'kgPgPPpgpPPPgPpk',
  'kppppppppppppppk',
  'kkkkkkkkkkkkkkkk',
  '................',
  '................',
], 'cash');

/** Sprites propres à certains skins (sinon le skin recolore le sprite de base). */
export const SKIN_ICON: Record<string, string> = {
  // Colosse tortue : tête verte, bandeau bleu, yeux blancs.
  tortue: sprite([
    '................',
    '....kkkkkkkk....',
    '...kPPPPPPPPk...',
    '..kPgggPPPPPpk..',
    '..kPgPPPPPPPpk..',
    '..kBBBBBBBBBBk..',
    '..kBwwBBBBwwBk..',
    '..kBBBBBBBBBBk..',
    '..kPPPPPPPPPpk..',
    '..kPpkkkkkkppk..',
    '..kPPPPPPPPppk..',
    '.kkkPPPPPPppkkk.',
    'kPPPkkkkkkkkpppk',
    'kPgPPPPPPPPPpppk',
    'kPPPPPPPPPPppppk',
    'kkkkkkkkkkkkkkkk',
  ]),
};

// ---- Emblèmes de rang : symétriques, on ne dessine que la moitié gauche (8 colonnes), le reste
// est le miroir. Chaque rang empile des calques (aile, écu, gemme, couronne...) : plus le rang est
// haut, plus l'emblème est chargé. Lettres locales : a clair, A principal, z sombre, c/C accent.
type Layer = { rows: string[]; dy?: number };
const SHIELD = [
  '........', '........', '..kkkkkk', '..kaaaaa', '..kaAAAA', '..kaAAAA', '..kaAAAA', '..kaAAAA',
  '..kaAAAA', '..kzAAAA', '...kzAAA', '...kzzAA', '....kzzA', '.....kzz', '......kk', '........',
];
const CHEV1 = ['', '', '', '', '....c...', '....cc..', '.....cc.', '......cc'];
const CHEV2 = ['', '', '', '', '', '', '', '....c...', '....cc..', '.....cc.', '......cc'];
const GEM = [
  '........', '........', '......kk', '.....kaw', '....kaaa', '...kaawA', '...kaaaA', '...kkkkk',
  '...kAAAz', '....kAAz', '....kAAz', '.....kAz', '......kz', '.......k',
];
const WINGS = ['', '', '', '', 'k.......', 'kck.....', 'kcck....', 'kcCck...', '.kcCck..', '.kccCk..', '..kcck..', '...kk...'];
const CROWN = ['...k...k', '..kyk.ky', '..kyykyy', '..kYYYYY', '..kkkkkk'];
const SPARK = ['w.......', '........', '........', '........', '........', '........', '........', '........',
  '........', '........', '........', '........', '........', '........', '.w......', '........'];

function compose(layers: Layer[]) {
  const g = Array.from({ length: 16 }, () => Array(8).fill('.'));
  for (const { rows, dy = 0 } of layers) rows.forEach((r, y) => [...r].forEach((c, x) => { if (c !== '.' && g[y + dy]) g[y + dy][x] = c; }));
  return g.map(r => r.join('') + [...r].reverse().join(''));
}

const RANK_PAL: Record<RankId, Record<string, string>> = {
  bronze: { a: '#f2b27a', A: '#c4733a', z: '#7a401c', c: '#ffe0b0' },
  silver: { a: '#f4f6ff', A: '#b4bacc', z: '#666c84', c: '#7fd8ff' },
  gold: { a: '#fff3a8', A: '#ffc83a', z: '#b07410', c: '#ffffff' },
  platinum: { a: '#c8fff4', A: '#3fd6c0', z: '#18766f', c: '#ffffff', C: '#9be8de' },
  diamond: { a: '#d8f2ff', A: '#4aa8ff', z: '#1f4aa8' },
  centurion: { a: '#f2d6ff', A: '#b35cff', z: '#561c98', c: '#f2d6ff', C: '#9a4ae8' },
  champion: { a: '#ffc4cc', A: '#ff3d5a', z: '#8a1028', c: '#ffd0d6', C: '#e0284a' },
  gladiator: { a: '#eaffff', A: '#6ff0ff', z: '#1a86b0', c: '#fff3a8', C: '#ffc83a' },
};
const RANK_LAYERS: Record<RankId, Layer[]> = {
  bronze: [{ rows: SHIELD }],
  silver: [{ rows: SHIELD }, { rows: CHEV1 }],
  gold: [{ rows: SHIELD }, { rows: CHEV1 }, { rows: CHEV2 }],
  platinum: [{ rows: WINGS }, { rows: SHIELD }, { rows: CHEV1 }, { rows: CHEV2 }],
  diamond: [{ rows: GEM, dy: 1 }],
  centurion: [{ rows: WINGS }, { rows: GEM, dy: 1 }],
  champion: [{ rows: WINGS, dy: 1 }, { rows: GEM, dy: 2 }, { rows: CROWN }],
  gladiator: [{ rows: SPARK }, { rows: WINGS, dy: 1 }, { rows: GEM, dy: 2 }, { rows: CROWN }],
};
export const RANK_ICON = Object.fromEntries(Object.entries(RANK_LAYERS).map(([id, ls]) =>
  [id, sprite(compose(ls), `rank rank-${id}`, { ...PAL, ...RANK_PAL[id as RankId] })])) as Record<RankId, string>;

// ---- barre du menu principal

/** Livre ouvert (tutoriel). */
export const ICON_BOOK = fine([
  '................',
  '................',
  '.kkkkkk..kkkkkk.',
  'kwwwwwwkkwwwwwwk',
  'kweeeewkkweeeewk',
  'kwwwwwwkkwwwwwwk',
  'kweeeewkkweeeewk',
  'kwwwwwwkkwwwwwwk',
  'kweeeewkkweeeewk',
  'kwwwwwwkkwwwwwwk',
  'kweeeewkkweeeewk',
  'kwwwwwwkkwwwwwwk',
  'kkkkkkkUUkkkkkkk',
  'kUUUUUUUUUUUUUUk',
  '.kkkkkkkkkkkkkk.',
  '................',
]);

/** Deux silhouettes (amis). */
export const ICON_FRIENDS = fine([
  '................',
  '................',
  '....kkk.........',
  '...kPPPk..kkk...',
  '...kPPPk.kbbbk..',
  '...kPPPk.kbbbk..',
  '....kkk..kbbbk..',
  '..kkkkkkk.kkk...',
  '.kPPPPPPPkkkkk..',
  '.kPPPPPPkbbbbbk.',
  '.kPPPPPPkbbbbbk.',
  '.kpppppkbbbbbbbk',
  '.kkkkkkkBBBBBBBk',
  '........kkkkkkk.',
  '................',
  '................',
]);

/** Coupe (classement). */
export const ICON_TROPHY = fine([
  '................',
  '.kkkkkkkkkkkkkk.',
  'kkkwyyyyyyyyYkkk',
  'ky.kwyyyyyyYk.yk',
  'ky.kwyyyyyyYk.yk',
  '.kkkkwyyyyYkkkk.',
  '....kwyyyyYk....',
  '.....kwyyYk.....',
  '......kyYk......',
  '......kyYk......',
  '.....kkyYkk.....',
  '....kYYYYYYk....',
  '...kkkkkkkkkk...',
  '...kDDDDDDDDk...',
  '...kkkkkkkkkk...',
  '................',
]);

/** Engrenage (paramètres) : dessiné sur une grille fine de 32 px (8 dents, moyeu creux, ombrage). */
export const ICON_GEAR = gearIcon();

/** Porte et flèche (retour à l'écran titre). */
export const ICON_EXIT = fine([
  '................',
  '.kkkkkkkk.......',
  '.kNNNNNNk.......',
  '.knNNNNNk.......',
  '.knNNNNNk...k...',
  '.knNNNNNk...kk..',
  '.knNNyNNkkkkkyk.',
  '.knNNNNNkyyyyyyk',
  '.knNNNNNkkkkkyk.',
  '.knNNNNNk...kk..',
  '.knNNNNNk...k...',
  '.knNNNNNk.......',
  '.knNNNNNk.......',
  '.kkkkkkkk.......',
  '................',
  '................',
]);

// ---- Icônes fines ----------------------------------------------------------------------------
// Les icônes d'interface étaient dessinées sur 16 px : à l'écran, de gros pixels carrés.
// `fine` double la grille avec l'algorithme Scale2x : les diagonales s'arrondissent, le style
// pixel reste, mais le dessin paraît deux fois plus net.

function svgGrid(rows: string[], cls: string, pal: Record<string, string>) {
  let rects = '';
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      const c = row[x];
      let n = 1;
      while (row[x + n] === c) n++;
      if (pal[c]) rects += `<rect x="${x}" y="${y}" width="${n}" height="1" fill="${pal[c]}"/>`;
      x += n;
    }
  });
  return `<svg class="ico px fine ${cls}" viewBox="0 0 ${rows[0].length} ${rows.length}" shape-rendering="crispEdges" aria-hidden="true">${rects}</svg>`;
}

/** Scale2x (EPX) : chaque pixel devient 4 pixels, en suivant les diagonales des voisins. */
export function scale2x(rows: string[]): string[] {
  const h = rows.length, w = rows[0].length;
  const at = (x: number, y: number, d: string) => (x < 0 || y < 0 || x >= w || y >= h ? d : rows[y][x] ?? d);
  const out: string[] = [];
  for (let y = 0; y < h; y++) {
    let top = '', bot = '';
    for (let x = 0; x < w; x++) {
      const P = at(x, y, '.'), A = at(x, y - 1, P), B = at(x + 1, y, P), C = at(x - 1, y, P), D = at(x, y + 1, P);
      top += (C === A && C !== D && A !== B ? A : P) + (A === B && A !== C && B !== D ? B : P);
      bot += (D === C && D !== B && C !== A ? C : P) + (B === D && B !== A && D !== C ? D : P);
    }
    out.push(top, bot);
  }
  return out;
}

function fine(rows: string[], cls = '', pal: Record<string, string> = PAL) {
  return svgGrid(scale2x(rows.map(r => r.padEnd(16, '.'))), cls, pal);
}

/** Engrenage calculé (et non dessiné à la main) : contour d'un seul pixel sur une grille de 32. */
function gearIcon() {
  const N = 32, c = (N - 1) / 2, teeth = 8;
  const fill: string[][] = [];
  for (let y = 0; y < N; y++) {
    fill.push([]);
    for (let x = 0; x < N; x++) {
      const dx = x - c, dy = y - c, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      // Dent : secteur angulaire autour de chaque multiple de 45°, un peu plus étroit au bout.
      const k = Math.abs(((a / (2 * Math.PI)) * teeth + 0.5 + teeth) % 1 - 0.5); // 0 = centre de la dent
      const tooth = r <= 14.6 && k < (r > 12.5 ? 0.17 : 0.22);
      const body = r <= 11.2, hole = r < 4.6;
      let ch = '.';
      if ((body || tooth) && !hole) {
        const light = (-dx - dy) / Math.max(1, r); // éclairé en haut à gauche
        ch = r > 9.6 && r <= 11.2 && !tooth ? 'E' : light > 0.45 ? 'w' : light < -0.35 ? 'E' : 'e';
        if (r >= 5.6 && r < 7) ch = 'E'; // rainure autour du moyeu
      }
      fill[y].push(ch);
    }
  }
  // Contour fin : tout pixel vide qui touche le dessin devient noir.
  const rows = fill.map((row, y) => row.map((ch, x) => {
    if (ch !== '.') return ch;
    const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([u, v]) => fill[y + v]?.[x + u] && fill[y + v][x + u] !== '.');
    return near ? 'k' : '.';
  }).join(''));
  return svgGrid(rows, 'gear', PAL);
}
