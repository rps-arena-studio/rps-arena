// Illustrations SVG « fantasy sombre peinte à la main » : créatures (unités)
// et pictogrammes d'effet (les mains sont dans art-gloves.ts). 100 % code, aucun asset externe.
// Trait d'encre sombre, aplat + ombre + lumière (lumière en haut à gauche).
import type { UnitAbility } from '../engine/types';
export { HAND_ART } from './art-gloves';

const INK = '#1a1210';

const LINE = `stroke="${INK}" stroke-linejoin="round" stroke-linecap="round"`;

// ---------------------------------------------------------------- créatures

const creatureSvg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 140" class="art-creature">${body}</svg>`;

/** Œil expressif regardant vers la droite. */
function eye(cx: number, cy: number, rx: number, ry: number, iris: string, slit = false): string {
  const pupil = slit
    ? `<ellipse cx="${cx + rx * 0.3}" cy="${cy}" rx="${rx * 0.18}" ry="${ry * 0.62}" fill="${INK}"/>`
    : `<ellipse cx="${cx + rx * 0.28}" cy="${cy + ry * 0.05}" rx="${rx * 0.55}" ry="${ry * 0.68}" fill="${iris}"/>
       <ellipse cx="${cx + rx * 0.34}" cy="${cy + ry * 0.1}" rx="${rx * 0.32}" ry="${ry * 0.42}" fill="${INK}"/>`;
  return `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#fbf4e6" ${LINE} stroke-width="2.6"/>
    ${pupil}<circle cx="${cx + rx * 0.05}" cy="${cy - ry * 0.32}" r="${Math.max(1.6, rx * 0.24)}" fill="#fff"/>`;
}

const GOLEM = creatureSvg(`<defs>
    <radialGradient id="golem-rock" cx=".35" cy=".28" r=".8">
      <stop offset="0" stop-color="#c2a689"/><stop offset=".45" stop-color="#8f735b"/><stop offset="1" stop-color="#4d3b2e"/>
    </radialGradient>
    <linearGradient id="golem-cry" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffe2a8"/><stop offset=".45" stop-color="#e08a3c"/><stop offset="1" stop-color="#8e4614"/>
    </linearGradient>
    <filter id="golem-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>
  <g ${LINE}>
    <path d="M44 120 C40 128 46 133 56 133 C66 133 70 128 66 120 Z" fill="#5d4838" stroke-width="3.5"/>
    <path d="M80 120 C76 129 82 133 94 133 C104 133 108 128 102 119 Z" fill="#6e5643" stroke-width="3.5"/>
    <path d="M38 76 C30 66 24 56 22 46" fill="none" stroke-width="15"/>
    <path d="M38 76 C30 66 24 56 22 46" fill="none" stroke="#6d5644" stroke-width="8"/>
    <path d="M8 40 C6 26 16 18 28 19 C40 20 44 30 42 42 C40 52 30 56 20 54 C12 52 9 48 8 40 Z" fill="url(#golem-rock)" stroke-width="4"/>
    <path d="M16 24 L18 34 M26 20 L27 32 M35 23 L34 34" fill="none" stroke-width="2.4"/>
    <path d="M40 118 C24 104 26 70 50 56 C70 46 98 52 108 72 C118 92 112 118 90 125 C74 130 52 128 40 118 Z" fill="url(#golem-rock)" stroke-width="4.5"/>
    <path d="M48 66 C58 58 72 56 84 58" fill="none" stroke="#d9c2a4" stroke-width="3" opacity=".8"/>
    <path d="M40 104 l6 -5 M42 112 l7 -6 M48 118 l7 -6 M56 122 l6 -5" fill="none" stroke-width="1.8" opacity=".55"/>
    <path d="M58 98 L64 106 L60 116 M66 106 L74 108" fill="none" stroke="#ffb35c" stroke-width="5" opacity=".55" filter="url(#golem-glow)"/>
    <path d="M58 98 L64 106 L60 116 M66 106 L74 108" fill="none" stroke="#ffd08a" stroke-width="1.8"/>
    <path d="M74 72 C80 66 92 66 104 72 C104 78 98 80 90 79 C84 78 78 78 74 72 Z" fill="#5a4535" stroke-width="3"/>
    <ellipse cx="88" cy="85" rx="6.5" ry="5.5" fill="#ffb35c" stroke="none" opacity=".7" filter="url(#golem-glow)"/>
    <ellipse cx="102" cy="85" rx="5" ry="5" fill="#ffb35c" stroke="none" opacity=".7" filter="url(#golem-glow)"/>
    <ellipse cx="88" cy="85" rx="5" ry="4.2" fill="#ffe3a3" stroke-width="2.4"/>
    <ellipse cx="102" cy="85" rx="3.8" ry="4" fill="#ffe3a3" stroke-width="2.4"/>
    <circle cx="90" cy="85.5" r="2" fill="${INK}" stroke="none"/><circle cx="103" cy="85.5" r="1.7" fill="${INK}" stroke="none"/>
    <path d="M90 98 Q96 95 102 98" fill="none" stroke-width="2.8"/>
    <path d="M52 56 L54 32 L64 50 Z" fill="url(#golem-cry)" stroke-width="3"/>
    <path d="M62 52 L72 24 L80 50 Z" fill="url(#golem-cry)" stroke-width="3"/>
    <path d="M78 54 L88 38 L90 58 Z" fill="url(#golem-cry)" stroke-width="3"/>
    <path d="M72 26 L71 48 M54 34 L58 50" fill="none" stroke="#fff3d0" stroke-width="1.6" opacity=".9"/>
    <path d="M104 72 C112 62 118 54 120 44" fill="none" stroke-width="16"/>
    <path d="M104 72 C112 62 118 54 120 44" fill="none" stroke="#8a6e57" stroke-width="9"/>
    <path d="M100 36 C98 20 110 12 122 13 C136 14 140 26 138 38 C136 50 124 54 114 52 C104 50 101 44 100 36 Z" fill="url(#golem-rock)" stroke-width="4.5"/>
    <path d="M106 20 L109 31 M116 15 L118 28 M127 16 L127 29 M135 22 L133 32" fill="none" stroke-width="2.6"/>
    <path d="M106 26 C110 20 116 18 122 18" fill="none" stroke="#e2cdb0" stroke-width="2.6" opacity=".8"/>
    <path d="M124 40 L128 34 L133 42 Z" fill="url(#golem-cry)" stroke-width="2"/>
  </g>`);

const DRYADE = creatureSvg(`<defs>
    <radialGradient id="dryade-body" cx=".35" cy=".3" r=".8">
      <stop offset="0" stop-color="#b6ec9a"/><stop offset=".5" stop-color="#5fbf6a"/><stop offset="1" stop-color="#25633a"/>
    </radialGradient>
    <linearGradient id="dryade-leaf" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#9be27f"/><stop offset=".6" stop-color="#4fa65c"/><stop offset="1" stop-color="#1f5732"/>
    </linearGradient>
    <radialGradient id="dryade-heart" cx=".45" cy=".4" r=".7">
      <stop offset="0" stop-color="#ffffe0"/><stop offset=".45" stop-color="#f3ff9a"/><stop offset="1" stop-color="#9be35c"/>
    </radialGradient>
    <filter id="dryade-glow" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="4"/></filter>
  </defs>
  <g ${LINE}>
    <path d="M44 120 C30 124 22 132 24 133 C40 134 52 130 60 124 Z" fill="url(#dryade-leaf)" stroke-width="3.2"/>
    <path d="M94 120 C108 122 118 130 117 133 C100 134 88 130 80 124 Z" fill="url(#dryade-leaf)" stroke-width="3.2"/>
    <path d="M44 92 C30 90 20 96 16 104 C28 108 40 104 48 98 Z" fill="url(#dryade-leaf)" stroke-width="3.2"/>
    <path d="M47 86 C40 104 44 124 60 131 C70 135 82 134 90 128 C102 118 100 98 92 86 Z" fill="url(#dryade-body)" stroke-width="4"/>
    <path d="M52 100 l-4 6 M52 110 l-4 6 M56 120 l-4 6" fill="none" stroke-width="1.6" opacity=".5"/>
    <path d="M60 131 C62 124 66 120 70 119 C74 120 78 124 80 132" fill="#3f8f4d" stroke-width="3"/>
    <circle cx="72" cy="104" r="14" fill="#f0ff8a" stroke="none" opacity=".75" filter="url(#dryade-glow)"/>
    <path d="M72 96 C69 91 61 92 62 99 C63 105 72 110 72 112 C72 110 81 105 82 99 C83 92 75 91 72 96 Z" fill="url(#dryade-heart)" stroke-width="2.6"/>
    <path d="M65 97 Q66 94 69 95" fill="none" stroke="#fff" stroke-width="1.6"/>
    <path d="M90 92 C102 86 110 78 112 70 C104 70 94 78 88 86 Z" fill="url(#dryade-leaf)" stroke-width="3.2"/>
    <path d="M110 64 l3 -5 M115 70 l5 -2 M106 60 l0 -5" fill="none" stroke="#f3ff9a" stroke-width="2.2"/>
    <path d="M70 34 C66 20 56 12 42 12 C44 24 54 32 68 36 Z" fill="url(#dryade-leaf)" stroke-width="3.2"/>
    <path d="M72 34 C78 18 92 12 104 16 C98 28 86 34 74 36 Z" fill="url(#dryade-leaf)" stroke-width="3.2"/>
    <path d="M68 34 C62 26 54 20 46 16 M74 34 C82 26 90 20 100 18" fill="none" stroke="#2c6b3c" stroke-width="1.6"/>
    <path d="M72 36 C74 30 72 26 70 24" fill="none" stroke-width="3"/>
    <path d="M40 60 C40 42 56 32 74 33 C94 34 106 48 104 66 C102 82 88 90 72 90 C52 90 40 78 40 60 Z" fill="url(#dryade-body)" stroke-width="4.5"/>
    <path d="M46 52 C52 42 62 38 72 38" fill="none" stroke="#d6f7b8" stroke-width="3" opacity=".8"/>
    <path d="M42 50 C50 46 56 48 62 44 C66 50 74 48 80 42 C84 48 94 48 100 46" fill="none" stroke="#2c6b3c" stroke-width="2.4"/>
    ${eye(80, 62, 6.5, 8, '#3a8f4e')}
    ${eye(97, 62, 5, 7.5, '#3a8f4e')}
    <ellipse cx="76" cy="75" rx="5" ry="3" fill="#ff9db0" stroke="none" opacity=".75"/>
    <ellipse cx="100" cy="74" rx="3.5" ry="2.6" fill="#ff9db0" stroke="none" opacity=".75"/>
    <path d="M86 75 Q90 79 94 75" fill="none" stroke-width="2.4"/>
  </g>`);

const BLADE = 'M98 72 C112 50 138 54 138 78 C138 90 132 100 124 106 C128 92 126 82 118 75 C112 70 104 71 98 72 Z';

const FAUCHEUR = creatureSvg(`<defs>
    <radialGradient id="faucheur-body" cx=".35" cy=".3" r=".85">
      <stop offset="0" stop-color="#f590b2"/><stop offset=".5" stop-color="#d9487a"/><stop offset="1" stop-color="#6e1638"/>
    </radialGradient>
    <linearGradient id="faucheur-blade" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/><stop offset=".45" stop-color="#d6d2de"/><stop offset="1" stop-color="#7d7690"/>
    </linearGradient>
    <linearGradient id="faucheur-blade2" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#bdb7c9"/><stop offset="1" stop-color="#4f4860"/>
    </linearGradient>
  </defs>
  <g ${LINE}>
    <path d="M46 112 L36 122 L28 133 M58 108 L56 122 L50 133 M66 104 L78 118 L80 133" fill="none" stroke-width="7"/>
    <path d="M46 112 L36 122 L28 133 M58 108 L56 122 L50 133 M66 104 L78 118 L80 133" fill="none" stroke="#9c2a52" stroke-width="3.2"/>
    <path d="M64 96 C48 86 20 88 14 104 C10 118 30 124 48 118 C60 114 68 106 64 96 Z" fill="url(#faucheur-body)" stroke-width="4"/>
    <path d="M26 92 C24 102 26 112 30 120 M38 89 C36 100 38 112 42 120 M50 90 C48 100 50 110 54 117" fill="none" stroke="#7a1a40" stroke-width="2" opacity=".85"/>
    <path d="M20 100 C26 92 34 90 42 90" fill="none" stroke="#ffc0d4" stroke-width="2.6" opacity=".8"/>
    <path d="M74 74 C82 66 90 60 96 56" fill="none" stroke-width="8"/>
    <path d="M74 74 C82 66 90 60 96 56" fill="none" stroke="#8f2249" stroke-width="4"/>
    <path d="${BLADE}" transform="translate(-4 -16)" fill="url(#faucheur-blade2)" stroke-width="3.6"/>
    <path d="M56 100 C50 86 62 66 76 62 C88 60 92 72 88 82 C82 96 74 106 64 108 Z" fill="url(#faucheur-body)" stroke-width="4"/>
    <path d="M64 78 C68 70 72 66 78 65" fill="none" stroke="#ffc0d4" stroke-width="2.6" opacity=".8"/>
    <path d="M60 96 l5 -4 M62 102 l5 -4" fill="none" stroke-width="1.6" opacity=".5"/>
    <path d="M80 32 C72 20 62 14 50 14 M88 30 C86 16 78 8 66 6" fill="none" stroke-width="2.6"/>
    <path d="M66 42 C68 28 92 24 110 28 C122 31 122 42 116 50 L100 66 C96 71 90 71 86 67 L71 54 C67 50 66 46 66 42 Z" fill="url(#faucheur-body)" stroke-width="4.5"/>
    <path d="M72 38 C78 32 88 30 96 30" fill="none" stroke="#ffc0d4" stroke-width="3" opacity=".85"/>
    <path d="M76 42 C80 36 90 36 95 42 C94 50 86 52 79 48 Z" fill="#fff6c8" stroke-width="2.6"/>
    <path d="M102 40 C106 35 115 36 116 43 C114 49 108 51 103 47 Z" fill="#fff6c8" stroke-width="2.6"/>
    <ellipse cx="90" cy="44" rx="1.9" ry="4.2" fill="${INK}" stroke="none"/>
    <ellipse cx="111" cy="43" rx="1.6" ry="3.8" fill="${INK}" stroke="none"/>
    <circle cx="88" cy="40.5" r="1.2" fill="#fff" stroke="none"/><circle cx="109" cy="39.5" r="1" fill="#fff" stroke="none"/>
    <path d="M74 36 L95 40 M101 38 L117 38" fill="none" stroke-width="3.2"/>
    <path d="M90 62 L94 65 L98 62" fill="none" stroke-width="2.4"/>
    <path d="M82 88 C92 84 98 80 100 74" fill="none" stroke-width="8"/>
    <path d="M82 88 C92 84 98 80 100 74" fill="none" stroke="#c43d6c" stroke-width="4"/>
    <path d="${BLADE}" transform="translate(0 4)" fill="url(#faucheur-blade)" stroke-width="3.8"/>
    <path d="M124 68 C132 76 132 90 126 100" fill="none" stroke="#d9487a" stroke-width="2.6"/>
    <path d="M110 60 C120 56 130 60 134 68" fill="none" stroke="#fff" stroke-width="2" opacity=".9"/>
  </g>`);

const SENTINELLE = creatureSvg(`<defs>
    <radialGradient id="sentinelle-shell" cx=".3" cy=".25" r=".85">
      <stop offset="0" stop-color="#c3d0e2"/><stop offset=".5" stop-color="#7f93b0"/><stop offset="1" stop-color="#3a4760"/>
    </radialGradient>
    <radialGradient id="sentinelle-skin" cx=".35" cy=".3" r=".8">
      <stop offset="0" stop-color="#d6e6c8"/><stop offset=".55" stop-color="#94b38a"/><stop offset="1" stop-color="#4e6b4a"/>
    </radialGradient>
    <linearGradient id="sentinelle-shield" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#eef3fb"/><stop offset=".35" stop-color="#a7b6cc"/><stop offset="1" stop-color="#46536b"/>
    </linearGradient>
  </defs>
  <g ${LINE}>
    <path d="M24 108 C20 122 24 133 34 133 C44 133 46 124 44 112 Z" fill="url(#sentinelle-skin)" stroke-width="3.5"/>
    <path d="M10 106 C4 104 4 96 12 94" fill="url(#sentinelle-skin)" stroke-width="3.2"/>
    <path d="M90 96 C96 88 100 78 104 70" fill="none" stroke-width="20"/>
    <path d="M90 96 C96 88 100 78 104 70" fill="none" stroke="#94b38a" stroke-width="12"/>
    <path d="M8 112 C6 76 28 52 56 52 C84 52 104 76 102 112 Z" fill="url(#sentinelle-shell)" stroke-width="4.5"/>
    <path d="M40 56 L40 30 L46 30 L46 36 L53 36 L53 30 L60 30 L60 36 L67 36 L67 30 L73 30 L73 56" fill="url(#sentinelle-shell)" stroke-width="4"/>
    <rect x="53" y="41" width="7" height="11" rx="3.5" fill="#1d2433" stroke-width="2.4"/>
    <path d="M43 33 L45 33 M62 33 L64 33" stroke="#eef4fb" stroke-width="2.2"/>
    <path d="M56 62 L42 70 L42 86 L56 94 L70 86 L70 70 Z" fill="none" stroke="#2c374b" stroke-width="2.6"/>
    <path d="M42 70 L26 66 M70 70 L86 66 M42 86 L22 92 M70 86 L92 92 M56 94 L56 110" fill="none" stroke="#2c374b" stroke-width="2.4"/>
    <path d="M18 76 C24 64 34 58 44 56" fill="none" stroke="#eef4fb" stroke-width="3" opacity=".8"/>
    <path d="M6 112 C30 118 80 118 104 112 L104 104 C80 110 30 110 6 104 Z" fill="#5b6a85" stroke-width="3.6"/>
    <path d="M18 98 l5 -5 M14 92 l5 -5 M24 104 l5 -5" fill="none" stroke-width="1.6" opacity=".5"/>
    <path d="M94 66 C94 52 104 44 116 46 C128 48 132 58 130 68 C128 78 118 82 108 80 C100 78 94 74 94 66 Z" fill="url(#sentinelle-skin)" stroke-width="4"/>
    <path d="M100 52 C104 48 110 47 114 48" fill="none" stroke="#f0f8e8" stroke-width="2.4" opacity=".8"/>
    ${eye(110, 62, 4.6, 5.8, '#3d5a8a')}
    ${eye(122, 61, 3.6, 5.4, '#3d5a8a')}
    <path d="M104 55 L114 57 M119 55 L126 55" fill="none" stroke-width="2.6"/>
    <path d="M116 73 Q120 75 124 72" fill="none" stroke-width="2.2"/>
    <path d="M78 116 C76 126 80 133 90 133 C98 133 100 126 98 116 Z" fill="url(#sentinelle-skin)" stroke-width="3.5"/>
    <path d="M92 82 C108 76 128 78 136 84 C136 104 128 120 112 130 C100 122 92 108 92 82 Z" fill="url(#sentinelle-shield)" stroke-width="4.5"/>
    <path d="M97 86 C110 82 126 83 131 87 C130 103 124 116 112 124 C102 116 97 104 97 86 Z" fill="none" stroke="#5b6a85" stroke-width="2.2"/>
    <path d="M114 85 L114 122 M99 98 L131 98" fill="none" stroke="#7f93b0" stroke-width="3.6"/>
    <circle cx="114" cy="98" r="5.5" fill="#dfe8f5" stroke-width="2.6"/>
    <path d="M98 86 C102 84 108 82 114 82" fill="none" stroke="#fff" stroke-width="2.4" opacity=".9"/>
  </g>`);

export const CREATURE_ART: Record<UnitAbility, string> = {
  golem: GOLEM, dryade: DRYADE, faucheur: FAUCHEUR, sentinelle: SENTINELLE,
};

// ---------------------------------------------------------------- pictogrammes d'effet

const glyphSvg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" class="art-glyph"><g ${LINE}>${body}</g></svg>`;

export const EFFECT_GLYPH: Record<UnitAbility, string> = {
  golem: glyphSvg(`<defs><linearGradient id="glyph-golem-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd59a"/><stop offset=".55" stop-color="#e08a3c"/><stop offset="1" stop-color="#9a4f17"/></linearGradient></defs>
    <path d="M5 18 C5 13 9 11 13 11 L24 11 C28 11 30 14 30 17 L30 28 C30 33 26 36 21 36 L12 36 C7 36 5 32 5 28 Z" fill="url(#glyph-golem-g)" stroke-width="2.8"/>
    <path d="M12 11 V18 M19 11 V18 M25 12 V18 M5 22 C10 20 14 22 18 21" fill="none" stroke-width="2.2"/>
    <path d="M31 4 V16 M25 10 H37" stroke-width="7"/><path d="M31 4 V16 M25 10 H37" stroke="#fff3d6" stroke-width="3"/>`),
  dryade: glyphSvg(`<defs><linearGradient id="glyph-dryade-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c8f5a8"/><stop offset=".5" stop-color="#5fbf6a"/><stop offset="1" stop-color="#25633a"/></linearGradient></defs>
    <path d="M20 35 C14 30 4 24 4 14 C4 8 9 5 13 5 C16 5 19 7 20 10 C21 7 24 5 27 5 C31 5 36 8 36 14 C36 24 26 30 20 35 Z" fill="url(#glyph-dryade-g)" stroke-width="2.8"/>
    <path d="M20 13 V27 M13 20 H27" stroke-width="7"/><path d="M20 13 V27 M13 20 H27" stroke="#f4ffe0" stroke-width="3"/>`),
  faucheur: glyphSvg(`
    <path d="M6 26 L22 6 M11 34 L31 9 M20 36 L35 17" fill="none" stroke-width="8"/>
    <path d="M6 26 L22 6 M11 34 L31 9 M20 36 L35 17" fill="none" stroke="#f05a8c" stroke-width="4"/>
    <path d="M9 22 L19 9 M15 28 L27 13 M23 32 L31 21" fill="none" stroke="#ffd0de" stroke-width="1.3"/>`),
  sentinelle: glyphSvg(`<defs><linearGradient id="glyph-sentinelle-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef3fb"/><stop offset=".45" stop-color="#7f93b0"/><stop offset="1" stop-color="#3a4760"/></linearGradient></defs>
    <path d="M20 3 L34 8 V19 C34 28 28 34 20 37 C12 34 6 28 6 19 V8 Z" fill="url(#glyph-sentinelle-g)" stroke-width="2.8"/>
    <path d="M20 7 V33 M10 17 H30" fill="none" stroke="#e4ecf7" stroke-width="2.2" opacity=".85"/>
    <path d="M20 3 L34 8 V19 C34 28 28 34 20 37" fill="none" stroke-width="2.8"/>`),
};
