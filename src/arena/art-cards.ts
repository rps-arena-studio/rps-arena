// Illustrations des cartes (vignettes 120x80), dessinées en SVG pur.
// Style : fantasy sombre peinte, encre #1a1210, lumière en haut à gauche.
// Chaque SVG est autonome ; les id internes sont préfixés par la clé de la carte.

const INK = '#1a1210';

/** Fond de scène commun : dégradé sombre, halo coloré, sol, vignettage, hachures. */
function scene(k: string, halo: string, ground: string, body: string, extraDefs = ''): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 80" preserveAspectRatio="xMidYMid slice">` +
    `<defs>` +
    `<linearGradient id="${k}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1c1820"/><stop offset="1" stop-color="#0c0a0d"/></linearGradient>` +
    `<radialGradient id="${k}-halo" cx="0.5" cy="0.48" r="0.55"><stop offset="0" stop-color="${halo}" stop-opacity="0.75"/><stop offset="0.45" stop-color="${halo}" stop-opacity="0.25"/><stop offset="1" stop-color="${halo}" stop-opacity="0"/></radialGradient>` +
    `<radialGradient id="${k}-vig" cx="0.5" cy="0.45" r="0.75"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.75"/></radialGradient>` +
    `<linearGradient id="${k}-gnd" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground}"/><stop offset="1" stop-color="#0a0809"/></linearGradient>` +
    `<pattern id="${k}-hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><line x1="0" y1="0" x2="0" y2="4" stroke="${INK}" stroke-width="1.1" stroke-opacity="0.55"/></pattern>` +
    extraDefs +
    `</defs>` +
    `<rect width="120" height="80" fill="url(#${k}-sky)"/>` +
    `<rect width="120" height="80" fill="url(#${k}-halo)"/>` +
    `<path d="M0 64 Q30 59 60 62 T120 61 V80 H0Z" fill="url(#${k}-gnd)" stroke="${INK}" stroke-width="1.5"/>` +
    `<path d="M0 70 H120 V80 H0Z" fill="url(#${k}-hatch)" opacity="0.6"/>` +
    body +
    `<rect width="120" height="80" fill="url(#${k}-vig)"/>` +
    `</svg>`
  );
}

/** Ombre portée elliptique au sol. */
const shadow = (cx: number, cy: number, rx: number, ry = 3) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#000" opacity="0.55"/>`;

/** Petites étincelles. */
const sparks = (pts: [number, number, number][], c: string) =>
  pts.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join('');

const S = `stroke="${INK}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const S2 = `stroke="${INK}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"`;

// ---------------------------------------------------------------- Unités

const golem = scene(
  'golem', '#e08a3c', '#3a2a1e',
  shadow(60, 66, 30, 4) +
    // jambes
    `<path d="M47 52 L44 66 H55 L56 54Z" fill="#8a5426" ${S}/>` +
    `<path d="M64 54 L65 66 H76 L73 52Z" fill="#7a4820" ${S}/>` +
    // corps trapu
    `<path d="M38 30 Q40 18 60 16 Q80 18 82 30 L80 50 Q70 58 60 57 Q48 58 40 50Z" fill="#b06a2c" ${S}/>` +
    `<path d="M60 18 Q78 20 80 31 L78 49 Q70 56 60 56 Q70 46 70 34 Q68 22 60 18Z" fill="url(#golem-hatch)"/>` +
    `<path d="M42 30 Q44 21 58 19 Q48 26 46 36Z" fill="#f0b070" opacity="0.8"/>` +
    // fissures de lave
    `<path d="M52 34 L57 40 L54 46 M66 30 L63 37 L68 42" fill="none" stroke="#ffcc66" stroke-width="1.4"/>` +
    // tête
    `<path d="M50 18 Q50 8 60 8 Q70 8 70 18 Q66 22 60 22 Q54 22 50 18Z" fill="#c27a36" ${S}/>` +
    `<path d="M53 16 h5 M62 16 h5" stroke="#ffd27a" stroke-width="2.4" stroke-linecap="round"/>` +
    `<path d="M53 12 Q56 9 60 9.5" fill="none" stroke="#f4c084" stroke-width="1.4"/>` +
    // bras + gros poings
    `<path d="M40 30 Q30 34 28 46" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M40 30 Q30 34 28 46" fill="none" stroke="#9a5c26" stroke-width="5.5" stroke-linecap="round"/>` +
    `<path d="M80 30 Q90 34 92 46" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>` +
    `<path d="M80 30 Q90 34 92 46" fill="none" stroke="#8a5222" stroke-width="5.5" stroke-linecap="round"/>` +
    `<path d="M19 48 Q18 40 27 39 Q37 39 37 48 Q37 57 28 57 Q19 57 19 48Z" fill="#c47c38" ${S}/>` +
    `<path d="M22 44 Q24 41 29 41" fill="none" stroke="#f4c084" stroke-width="1.6"/>` +
    `<path d="M24 50 h8 M24 53 h8" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M83 48 Q83 39 93 39 Q102 40 101 48 Q101 57 92 57 Q83 57 83 48Z" fill="#a8652c" ${S}/>` +
    `<path d="M88 50 h8 M88 53 h8" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M83 48 Q90 52 101 48 L101 52 Q92 58 85 54Z" fill="url(#golem-hatch)"/>` +
    sparks([[14, 30, 0.9], [106, 26, 1.1], [100, 14, 0.7], [20, 18, 0.7]], '#ffc070'),
);

const dryade = scene(
  'dryade', '#5fbf6a', '#1f3320',
  shadow(60, 66, 18, 3) +
    // tige / pied
    `<path d="M56 66 Q58 58 60 54 Q62 58 64 66Z" fill="#3e7a3a" ${S2}/>` +
    // corps-bourgeon
    `<path d="M60 18 Q80 26 78 44 Q76 58 60 58 Q44 58 42 44 Q40 26 60 18Z" fill="#4aa556" ${S}/>` +
    `<path d="M60 18 Q80 26 78 44 Q76 58 60 58 Q72 50 72 38 Q70 26 60 18Z" fill="url(#dryade-hatch)"/>` +
    `<path d="M46 40 Q46 28 58 21 Q50 32 50 44Z" fill="#9ee39a" opacity="0.7"/>` +
    // feuilles-bras
    `<path d="M43 40 Q28 34 22 44 Q32 50 44 46Z" fill="#5fbf6a" ${S2}/>` +
    `<path d="M24 44 Q34 42 43 43" fill="none" stroke="${INK}" stroke-width="1"/>` +
    `<path d="M77 40 Q92 34 98 44 Q88 50 76 46Z" fill="#3f9248" ${S2}/>` +
    `<path d="M96 44 Q86 42 77 43" fill="none" stroke="${INK}" stroke-width="1"/>` +
    // feuilles du sommet
    `<path d="M60 20 Q52 8 56 2 Q64 8 60 20Z" fill="#6fd07a" ${S2}/>` +
    `<path d="M61 20 Q70 10 78 12 Q72 22 61 20Z" fill="#4aa556" ${S2}/>` +
    // fleur-cœur lumineuse
    `<circle cx="60" cy="44" r="11" fill="url(#dryade-glow)"/>` +
    `<g ${S2} fill="#ffe6f0"><circle cx="60" cy="39.5" r="3.2"/><circle cx="64.5" cy="43" r="3.2"/><circle cx="62.8" cy="48" r="3.2"/><circle cx="57.2" cy="48" r="3.2"/><circle cx="55.5" cy="43" r="3.2"/></g>` +
    `<circle cx="60" cy="44.5" r="2.6" fill="#ffd84a" stroke="${INK}" stroke-width="1"/>` +
    // yeux
    `<ellipse cx="54" cy="31" rx="2" ry="2.6" fill="${INK}"/><ellipse cx="66" cy="31" rx="2" ry="2.6" fill="${INK}"/>` +
    `<circle cx="54.7" cy="30" r="0.8" fill="#eaffe0"/><circle cx="66.7" cy="30" r="0.8" fill="#eaffe0"/>` +
    sparks([[30, 22, 1], [92, 24, 0.9], [84, 56, 0.8], [36, 58, 0.8], [100, 34, 0.6]], '#c8ffb0'),
  `<radialGradient id="dryade-glow"><stop offset="0" stop-color="#fff6c0" stop-opacity="0.95"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>`,
);

const faucheur = scene(
  'faucheur', '#d9487a', '#2e1820',
  shadow(60, 66, 22, 3) +
    // pattes
    `<path d="M52 50 L44 66 M56 52 L54 66 M66 52 L70 66 M68 50 L78 66" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>` +
    `<path d="M52 50 L44 66 M56 52 L54 66 M66 52 L70 66 M68 50 L78 66" fill="none" stroke="#7a2440" stroke-width="2" stroke-linecap="round"/>` +
    // abdomen
    `<path d="M50 46 Q48 58 60 60 Q74 58 72 46 Q68 40 60 40 Q52 40 50 46Z" fill="#9c2a52" ${S}/>` +
    `<path d="M60 40 Q70 41 72 47 Q72 58 62 60 Q68 52 66 44Z" fill="url(#faucheur-hatch)"/>` +
    `<path d="M52 50 h18 M53 54 h16" stroke="${INK}" stroke-width="1" opacity="0.7"/>` +
    // thorax
    `<path d="M54 42 Q54 28 60 26 Q66 28 66 42Z" fill="#c23a68" ${S}/>` +
    `<path d="M56 40 Q56 30 60 28" fill="none" stroke="#f08aac" stroke-width="1.4"/>` +
    // tête triangulaire
    `<path d="M50 18 Q60 12 70 18 L62 30 H58Z" fill="#d9487a" ${S}/>` +
    `<path d="M53 19 L58 22 M67 19 L62 22" stroke="#ffe04a" stroke-width="2.6" stroke-linecap="round"/>` +
    `<path d="M54 15 Q50 6 44 4 M66 15 Q70 6 76 4" fill="none" stroke="${INK}" stroke-width="1.4"/>` +
    // bras-faux
    `<path d="M55 32 L40 28 L34 40" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="M55 32 L40 28 L34 40" fill="none" stroke="#b03460" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="M65 32 L80 28 L86 40" fill="none" stroke="${INK}" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>` +
    `<path d="M65 32 L80 28 L86 40" fill="none" stroke="#b03460" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"/>` +
    // lames
    `<path d="M40 28 Q24 22 14 34 Q26 28 36 34Z" fill="#e6dde2" ${S2}/>` +
    `<path d="M18 31 Q26 26 36 31" fill="none" stroke="#ff8ab0" stroke-width="1"/>` +
    `<path d="M80 28 Q96 22 106 34 Q94 28 84 34Z" fill="#cfc4ca" ${S2}/>` +
    `<path d="M102 31 Q94 26 84 31" fill="none" stroke="#ff8ab0" stroke-width="1"/>` +
    sparks([[22, 50, 0.8], [98, 48, 0.9], [90, 14, 0.7], [30, 12, 0.7]], '#ff9cc0'),
);

const sentinelle = scene(
  'sentinelle', '#7f93b0', '#1e242e',
  shadow(60, 66, 30, 4) +
    // pattes
    `<path d="M38 56 Q34 66 40 66 H46 L46 56Z" fill="#56657c" ${S2}/>` +
    `<path d="M74 56 L74 66 H80 Q86 66 82 56Z" fill="#4a5870" ${S2}/>` +
    // carapace-tour
    `<path d="M34 58 Q32 36 46 30 L46 20 H74 V30 Q88 36 86 58Z" fill="#6e8098" ${S}/>` +
    `<path d="M60 20 H74 V30 Q88 36 86 58 H66 Q72 40 66 30Z" fill="url(#sentinelle-hatch)"/>` +
    // créneaux
    `<path d="M44 20 V13 H50 V17 H55 V13 H65 V17 H70 V13 H76 V20Z" fill="#8a9cb4" ${S}/>` +
    `<path d="M38 50 Q38 38 48 33" fill="none" stroke="#c4d2e6" stroke-width="1.6"/>` +
    // pierres de la tour
    `<path d="M40 44 H80 M46 36 H74 M52 44 V52 M66 44 V52 M58 30 V36" stroke="${INK}" stroke-width="1" opacity="0.6"/>` +
    // tête de tortue qui dépasse
    `<path d="M30 48 Q22 44 22 38 Q24 32 30 34 Q36 38 36 46Z" fill="#7f93b0" ${S2}/>` +
    `<circle cx="26" cy="38" r="1.3" fill="#e8f2ff"/>` +
    // grand bouclier
    `<path d="M62 32 H92 Q92 54 77 62 Q62 54 62 32Z" fill="#9bb0cc" ${S}/>` +
    `<path d="M77 32 V62 Q92 54 92 32Z" fill="#5f7390"/>` +
    `<path d="M77 32 V62 Q92 54 92 32Z" fill="url(#sentinelle-hatch)"/>` +
    `<path d="M62 32 H92 Q92 54 77 62 Q62 54 62 32Z" fill="none" ${S}/>` +
    `<path d="M70 40 L77 36 L84 40 V47 Q84 52 77 55 Q70 52 70 47Z" fill="#dfe9f6" ${S2}/>` +
    `<path d="M66 35 Q66 46 70 54" fill="none" stroke="#e8f2ff" stroke-width="1.4"/>` +
    sparks([[20, 20, 0.8], [100, 20, 0.9], [104, 52, 0.7]], '#cfe0ff'),
);

// ---------------------------------------------------------------- Sorts

const eclair = scene(
  'eclair', '#7f93b0', '#1c2028',
  // nuage
  `<path d="M24 16 Q22 6 34 6 Q40 -2 52 4 Q62 -2 72 4 Q84 0 90 8 Q100 8 98 16 Q90 22 60 20 Q30 22 24 16Z" fill="#3a4252" ${S}/>` +
    `<path d="M32 10 Q40 4 50 8" fill="none" stroke="#7a88a0" stroke-width="1.6"/>` +
    // éclair
    `<path d="M62 14 L48 40 H58 L46 66 L76 32 H64 L74 14Z" fill="url(#eclair-bolt)" ${S}/>` +
    `<path d="M64 16 L54 36" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>` +
    // impact
    `<ellipse cx="47" cy="64" rx="18" ry="4" fill="#ffe680" opacity="0.5"/>` +
    `<path d="M32 62 L26 56 M60 62 L68 56 M38 60 L34 52 M56 60 L60 52" stroke="#ffe680" stroke-width="1.6" stroke-linecap="round"/>` +
    sparks([[30, 50, 1], [66, 50, 1.2], [80, 40, 0.8], [24, 36, 0.8]], '#fff2a0'),
  `<linearGradient id="eclair-bolt" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffbe0"/><stop offset="0.5" stop-color="#ffe066"/><stop offset="1" stop-color="#e0a020"/></linearGradient>`,
);

const bouclier = scene(
  'bouclier', '#7f93b0', '#1c2230',
  `<circle cx="60" cy="38" r="30" fill="url(#bouclier-aura)"/>` +
    `<circle cx="60" cy="38" r="26" fill="none" stroke="#bfe0ff" stroke-width="1" stroke-dasharray="3 4" opacity="0.8"/>` +
    shadow(60, 68, 20, 3) +
    `<path d="M40 16 Q60 8 80 16 Q82 46 60 64 Q38 46 40 16Z" fill="#8ea6c6" ${S}/>` +
    `<path d="M60 10 Q72 12 80 16 Q82 46 60 64Z" fill="#5c7296"/>` +
    `<path d="M60 10 Q72 12 80 16 Q82 46 60 64Z" fill="url(#bouclier-hatch)"/>` +
    `<path d="M40 16 Q60 8 80 16 Q82 46 60 64 Q38 46 40 16Z" fill="none" ${S}/>` +
    `<path d="M47 21 Q60 16 73 21 Q73 42 60 54 Q47 42 47 21Z" fill="#dff0ff" ${S2}/>` +
    `<path d="M60 24 V48 M52 32 H68" stroke="#7fb4ff" stroke-width="3" stroke-linecap="round"/>` +
    `<path d="M44 20 Q44 36 50 46" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.9"/>` +
    sparks([[30, 22, 1], [92, 26, 1.1], [88, 52, 0.8], [28, 50, 0.9], [60, 4, 0.8]], '#dff0ff'),
  `<radialGradient id="bouclier-aura"><stop offset="0.5" stop-color="#9fd0ff" stop-opacity="0.45"/><stop offset="1" stop-color="#9fd0ff" stop-opacity="0"/></radialGradient>`,
);

const silhouette = (dx: number, fill: string, op: number) =>
  `<g transform="translate(${dx} 0)" opacity="${op}">` +
  `<path d="M60 10 Q68 10 68 18 Q68 25 60 25 Q52 25 52 18 Q52 10 60 10Z" fill="${fill}" ${S}/>` +
  `<path d="M48 64 L50 40 Q46 30 52 27 H68 Q74 30 70 40 L72 64 H64 L60 48 L56 64Z" fill="${fill}" ${S}/>` +
  `</g>`;

const feinte = scene(
  'feinte', '#7f93b0', '#1e2028',
  shadow(60, 65, 26, 3) +
    silhouette(-16, '#3c4a66', 0.55) +
    silhouette(16, '#3c4a66', 0.55) +
    `<path d="M30 30 Q22 38 30 46 M90 30 Q98 38 90 46" fill="none" stroke="#bcd0ee" stroke-width="1.4" stroke-dasharray="2 3"/>` +
    silhouette(0, '#7f93b0', 1) +
    `<path d="M53 16 Q55 12 60 11.5" fill="none" stroke="#dbe6f6" stroke-width="1.4"/>` +
    `<path d="M55 18 h3 M62 18 h3" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/>` +
    `<path d="M52 30 Q50 36 52 40" fill="none" stroke="#dbe6f6" stroke-width="1.4"/>` +
    // point d'interrogation-flèches
    `<path d="M14 18 l6 -4 l0 8z M106 18 l-6 -4 l0 8z" fill="#bcd0ee" stroke="${INK}" stroke-width="1"/>`,
);

const embuscade = scene(
  'embuscade', '#5fbf6a', '#1c2a1a',
  // mâchoires du piège
  `<path d="M28 58 Q60 46 92 58 L88 62 Q60 54 32 62Z" fill="#5a5a60" ${S}/>` +
    `<path d="M34 58 L38 46 L42 56 L48 44 L52 54 L58 42 L62 52 L68 42 L72 54 L76 44 L80 56 L84 46 L88 58" fill="#d8d4cc" ${S2}/>` +
    `<path d="M30 60 Q60 74 90 60 L92 64 Q60 78 28 64Z" fill="#46464c" ${S}/>` +
    `<path d="M36 62 L40 70 L44 64 L50 72 L54 65 L60 73 L66 65 L70 72 L76 64 L80 70 L84 62" fill="#c8c4bc" ${S2}/>` +
    `<circle cx="28" cy="60" r="3.4" fill="#7a7a82" ${S2}/><circle cx="92" cy="60" r="3.4" fill="#7a7a82" ${S2}/>` +
    `<path d="M40 50 Q50 46 58 46" fill="none" stroke="#f0eee8" stroke-width="1.2"/>` +
    // herbes hautes qui cachent
    `<g ${S2}>` +
    `<path d="M6 80 Q10 56 4 40 Q16 56 14 80Z" fill="#3e8a44"/>` +
    `<path d="M14 80 Q22 58 20 46 Q28 60 24 80Z" fill="#5fbf6a"/>` +
    `<path d="M24 80 Q26 66 34 58 Q34 70 32 80Z" fill="#2f6e36"/>` +
    `<path d="M114 80 Q110 56 116 40 Q104 56 106 80Z" fill="#3e8a44"/>` +
    `<path d="M106 80 Q98 58 100 46 Q92 60 96 80Z" fill="#5fbf6a"/>` +
    `<path d="M96 80 Q94 66 86 58 Q86 70 88 80Z" fill="#2f6e36"/>` +
    `<path d="M44 80 Q46 70 52 66 Q52 74 52 80Z" fill="#4aa556"/>` +
    `<path d="M68 80 Q70 70 76 66 Q76 74 74 80Z" fill="#3e8a44"/>` +
    `</g>` +
    // œil qui guette
    `<path d="M52 24 Q60 16 68 24 Q60 32 52 24Z" fill="#f6e6a0" ${S2}/><circle cx="60" cy="24" r="3" fill="${INK}"/><circle cx="61" cy="23" r="0.9" fill="#fff"/>` +
    sparks([[40, 30, 0.8], [82, 32, 0.8]], '#c8ffb0'),
);

const charge = scene(
  'charge', '#e08a3c', '#3a2a1e',
  // traînées de vitesse
  `<path d="M4 30 H34 M2 40 H30 M6 50 H36 M10 22 H28" stroke="#f0a050" stroke-width="2.4" stroke-linecap="round" opacity="0.7"/>` +
    // poussière
    `<path d="M20 64 Q26 56 34 60 Q38 54 46 60" fill="#6a4a30" ${S2} opacity="0.9"/>` +
    shadow(64, 66, 26, 3) +
    // poing de pierre géant
    `<path d="M36 26 Q40 16 56 16 H82 Q96 16 98 30 V50 Q96 62 82 62 H52 Q38 62 36 50Z" fill="#b8702e" ${S}/>` +
    `<path d="M68 16 H82 Q96 16 98 30 V50 Q96 62 82 62 H66 Q82 52 82 40 Q80 24 68 16Z" fill="url(#charge-hatch)"/>` +
    // doigts
    `<path d="M80 18 Q92 18 92 26 Q92 32 80 32" fill="#c8823c" ${S2}/>` +
    `<path d="M80 32 Q94 32 94 40 Q94 46 80 46" fill="#c07a36" ${S2}/>` +
    `<path d="M80 46 Q92 46 92 53 Q92 60 80 60" fill="#a8652c" ${S2}/>` +
    `<path d="M52 44 Q60 40 72 42 Q76 48 70 52 H54Z" fill="#9a5a24" ${S2}/>` +
    `<path d="M42 30 Q44 22 54 20" fill="none" stroke="#ffd09a" stroke-width="2"/>` +
    `<path d="M48 30 L54 36 L50 40 M66 24 L62 30" fill="none" stroke="#ffcc66" stroke-width="1.4"/>` +
    // impact
    `<path d="M102 20 L110 14 M104 40 L116 40 M102 58 L110 66" stroke="#ffe0a0" stroke-width="2.4" stroke-linecap="round"/>` +
    sparks([[108, 28, 1.2], [112, 52, 1], [100, 8, 0.8]], '#ffd27a'),
);

const carapace = scene(
  'carapace', '#e08a3c', '#33261c',
  shadow(60, 67, 24, 3) +
    // plastron de granit
    `<path d="M30 18 Q44 12 50 14 Q60 20 70 14 Q76 12 90 18 L86 30 Q88 46 80 56 Q70 66 60 66 Q50 66 40 56 Q32 46 34 30Z" fill="#9c6634" ${S}/>` +
    `<path d="M60 20 Q70 14 76 12 Q90 18 86 30 Q88 46 80 56 Q70 66 60 66Z" fill="url(#carapace-hatch)"/>` +
    // col
    `<path d="M50 14 Q60 24 70 14" fill="none" ${S}/>` +
    // plaques de pierre
    `<g ${S2} fill="#b67a40">` +
    `<path d="M40 30 L58 28 L58 42 L42 44Z"/><path d="M62 28 L80 30 L78 44 L62 42Z" fill="#8e5a2c"/>` +
    `<path d="M44 48 L58 46 V60 Q50 58 46 54Z"/><path d="M62 46 L76 48 L74 54 Q70 58 62 60Z" fill="#8e5a2c"/>` +
    `</g>` +
    // gemme ambre
    `<path d="M60 34 L66 42 L60 50 L54 42Z" fill="#ffb54a" ${S2}/>` +
    `<path d="M60 36 L63 42 L60 42Z" fill="#fff0c0"/>` +
    `<path d="M36 26 Q40 20 48 18" fill="none" stroke="#f4c084" stroke-width="1.8"/>` +
    // épaulières
    `<path d="M22 26 Q24 16 34 18 L36 30 Q28 32 22 26Z" fill="#a86e38" ${S}/>` +
    `<path d="M98 26 Q96 16 86 18 L84 30 Q92 32 98 26Z" fill="#7e4e26" ${S}/>` +
    sparks([[14, 40, 0.9], [106, 44, 0.9], [60, 6, 0.8]], '#ffc070'),
);

const dague = scene(
  'dague', '#d9487a', '#2a1a20',
  // fissures du sol
  `<path d="M60 62 L50 70 L44 68 M60 62 L72 70 M60 62 L62 74" fill="none" stroke="#ff7aa6" stroke-width="1.4" opacity="0.9"/>` +
    shadow(60, 63, 12, 2) +
    // lame plantée (inclinée)
    `<g transform="rotate(12 60 40)">` +
    `<path d="M53 30 L60 66 L67 30Z" fill="#d8d0d6" ${S}/>` +
    `<path d="M60 30 L60 66 L67 30Z" fill="#9a8c96"/>` +
    `<path d="M53 30 L60 66 L67 30Z" fill="none" ${S}/>` +
    `<path d="M58 34 L60 54" stroke="#ff8ab0" stroke-width="1.2"/>` +
    // garde
    `<path d="M44 26 Q52 32 60 30 Q68 32 76 26 L74 32 Q66 34 60 34 Q54 34 46 32Z" fill="#b8304e" ${S2}/>` +
    // poignée
    `<rect x="56.5" y="12" width="7" height="15" rx="2" fill="#5a1a2c" ${S2}/>` +
    `<path d="M57 16 h6 M57 20 h6 M57 24 h6" stroke="#d9487a" stroke-width="1"/>` +
    `<circle cx="60" cy="9" r="4" fill="#d9487a" ${S2}/><circle cx="58.8" cy="7.8" r="1.2" fill="#ffd0e0"/>` +
    `</g>` +
    // gouttes cramoisies
    `<path d="M40 50 Q42 46 44 50 Q44 53 42 53 Q40 53 40 50Z M80 46 Q82 42 84 46 Q84 49 82 49 Q80 49 80 46Z" fill="#d9487a" stroke="${INK}" stroke-width="1"/>` +
    sparks([[30, 24, 0.9], [92, 20, 0.9], [96, 56, 0.7]], '#ff9cc0'),
);

const lame = (rot: number, light: string, dark: string) =>
  `<g transform="rotate(${rot} 60 40)">` +
  `<path d="M54 50 L60 4 L66 50Z" fill="${light}" ${S}/>` +
  `<path d="M60 4 L66 50 L60 50Z" fill="${dark}"/>` +
  `<path d="M54 50 L60 4 L66 50Z" fill="none" ${S}/>` +
  `<path d="M47 50 H73 L70 55 H50Z" fill="#b8304e" ${S2}/>` +
  `<rect x="57.5" y="54" width="5" height="14" rx="1.5" fill="#4a1626" ${S2}/>` +
  `<circle cx="60" cy="70" r="3" fill="#d9487a" ${S2}/>` +
  `</g>`;

const jumelles = scene(
  'jumelles', '#d9487a', '#2a1a22',
  `<circle cx="60" cy="34" r="22" fill="url(#jumelles-flash)"/>` +
    lame(-38, '#e4dce2', '#9a8c96') +
    lame(38, '#d4cad0', '#8a7c86') +
    // éclat au croisement
    `<path d="M60 22 L62 28 L68 30 L62 32 L60 38 L58 32 L52 30 L58 28Z" fill="#fff0f6" stroke="${INK}" stroke-width="1"/>` +
    sparks([[20, 40, 1], [100, 40, 1], [60, 6, 0.8], [36, 60, 0.8], [84, 60, 0.8]], '#ff9cc0'),
  `<radialGradient id="jumelles-flash"><stop offset="0" stop-color="#ffb0cc" stop-opacity="0.8"/><stop offset="1" stop-color="#d9487a" stop-opacity="0"/></radialGradient>`,
);

const thorn = (d: string, w: number, c: string) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 2.4}" stroke-linecap="round"/>` +
  `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;

const spike = (x: number, y: number, a: number) =>
  `<path transform="translate(${x} ${y}) rotate(${a})" d="M-2 0 L0 -7 L2 0Z" fill="#c8e6a0" stroke="${INK}" stroke-width="1"/>`;

const ronces = scene(
  'ronces', '#5fbf6a', '#1c2a1a',
  thorn('M4 70 Q20 40 40 52 Q58 64 62 36 Q64 14 86 18', 4.5, '#3e7a3a') +
    thorn('M116 72 Q96 44 78 56 Q62 66 54 44 Q48 26 30 22', 4, '#4f9a4a') +
    thorn('M30 80 Q40 60 60 62 Q82 64 92 80', 3.4, '#2f6a30') +
    spike(20, 49, -30) + spike(40, 52, 20) + spike(56, 52, 160) + spike(62, 36, -80) + spike(76, 17, -10) + spike(86, 18, 40) +
    spike(96, 50, 30) + spike(78, 56, -20) + spike(60, 60, 200) + spike(52, 38, -60) + spike(38, 24, -20) +
    spike(42, 62, -40) + spike(76, 64, 30) + spike(100, 60, 120) + spike(14, 60, 200) +
    // feuilles
    `<path d="M86 18 Q96 8 104 12 Q98 22 86 18Z" fill="#6fd07a" ${S2}/>` +
    `<path d="M30 22 Q20 12 12 16 Q18 26 30 22Z" fill="#5fbf6a" ${S2}/>` +
    // gouttes de sang
    `<path d="M62 42 Q63 46 62 48 Q60 46 62 42Z" fill="#d9487a"/>` +
    sparks([[50, 12, 0.8], [104, 34, 0.8], [16, 36, 0.7]], '#c8ffb0'),
);

const tree = (x: number, s: number, c1: string, c2: string) =>
  `<g transform="translate(${x} 64) scale(${s})">` +
  `<path d="M-3 0 Q-2 -14 -1 -20 H1 Q2 -14 3 0Z" fill="#5a3a24" ${S2}/>` +
  `<path d="M0 -44 Q16 -40 15 -26 Q14 -16 0 -16 Q-14 -16 -15 -26 Q-16 -40 0 -44Z" fill="${c1}" ${S}/>` +
  `<path d="M0 -44 Q16 -40 15 -26 Q14 -16 0 -16 Q8 -26 6 -36Z" fill="${c2}"/>` +
  `<path d="M-10 -30 Q-10 -38 -2 -41" fill="none" stroke="#b8f0a8" stroke-width="1.6"/>` +
  `</g>`;

const bosquet = scene(
  'bosquet', '#5fbf6a', '#1d3020',
  `<ellipse cx="60" cy="62" rx="40" ry="10" fill="url(#bosquet-glow)"/>` +
    tree(32, 0.75, '#3e8a44', '#2a6030') +
    tree(88, 0.8, '#3e8a44', '#2a6030') +
    tree(60, 1.05, '#5fbf6a', '#3a8a42') +
    // pierres sacrées
    `<path d="M44 66 V56 Q47 53 50 56 V66Z M70 66 V56 Q73 53 76 56 V66Z" fill="#7a8a80" ${S2}/>` +
    `<path d="M46 59 L48 61 M72 59 L74 61" stroke="#b8ffb0" stroke-width="1.2"/>` +
    // lucioles
    sparks([[20, 30, 1.2], [100, 26, 1.2], [46, 14, 1], [78, 10, 1], [26, 50, 0.9], [96, 50, 0.9], [60, 6, 0.8]], '#d8ffb0') +
    `<circle cx="60" cy="34" r="3" fill="#fff6c0" stroke="${INK}" stroke-width="1"/>`,
  `<radialGradient id="bosquet-glow"><stop offset="0" stop-color="#b8ff9a" stop-opacity="0.7"/><stop offset="1" stop-color="#5fbf6a" stop-opacity="0"/></radialGradient>`,
);

export const CARD_ART: Record<string, string> = {
  golem,
  dryade,
  faucheur,
  sentinelle,
  eclair,
  bouclier,
  feinte,
  embuscade,
  charge,
  carapace,
  dague,
  jumelles,
  ronces,
  bosquet,
};
