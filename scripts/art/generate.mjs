// Génère les images manquantes de art/sprites.json avec l'API gratuite de Pollinations,
// puis les passe à la moulinette pixel art (scripts/art/pixelize.mjs).
//   node scripts/art/generate.mjs            → seulement ce qui manque
//   node scripts/art/generate.mjs druide     → (re)génère ces identifiants
// Sans clé : une image toutes les ~45 s (limite gratuite). Avec POLLINATIONS_TOKEN (gratuit sur
// enter.pollinations.ai) : plus rapide. Une image déposée à la main dans art/raw/<id>.png
// (ChatGPT, Gemini, PixelLab…) est utilisée telle quelle et n'est jamais écrasée.
import { existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { pixelize } from './pixelize.mjs';

const root = new URL('../../', import.meta.url).pathname;
const man = JSON.parse(readFileSync(`${root}art/sprites.json`, 'utf8'));
const only = process.argv.slice(2);
const token = process.env.POLLINATIONS_TOKEN;
const SIZE = { hero: [768, 1024], unit: [768, 768], icon: [768, 768], card: [768, 1024], background: [1344, 768] };
const wait = ms => new Promise(r => setTimeout(r, ms));

const rawOf = id => readdirSync(`${root}art/raw`).find(f => f.replace(/\.[^.]+$/, '') === id);
let last = 0;

async function fetchImage(s) {
  const [width, height] = s.size ?? SIZE[s.kind];
  const style = s.styleKey ? man.styles[s.styleKey] : s.kind === 'card' || s.kind === 'background' ? man.cardStyle : s.kind === 'icon' ? man.iconStyle : man.style;
  const prompt = `${s.prompt}, ${style}`;
  const seed = s.seed ?? 7;
  const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?width=${width}&height=${height}&seed=${seed}&model=flux&nologo=true&enhance=false`;
  for (let attempt = 0; attempt < 6; attempt++) {
    const gap = token ? 3000 : 46000;
    const since = Date.now() - last;
    if (since < gap) await wait(gap - since);
    last = Date.now();
    const res = await fetch(url, { headers: token ? { Authorization: `Bearer ${token}` } : {}, signal: AbortSignal.timeout(180000) }).catch(e => ({ ok: false, status: String(e) }));
    if (res.ok) return Buffer.from(await res.arrayBuffer());
    const retry = Number(res.headers?.get?.('retry-after')) || 60;
    console.log(`  ${s.id} : erreur ${res.status}, nouvel essai dans ${retry} s`);
    await wait(retry * 1000);
  }
  throw new Error(`${s.id} : génération impossible`);
}

let made = 0;
for (const s of man.sprites) {
  if (only.length ? !only.includes(s.id) : s.skip) continue; // skip : visuel mis de côté (voir son champ todo)
  const out = `${root}src/assets/sprites/${s.id}.png`;
  let raw = rawOf(s.id);
  const manual = raw && !raw.startsWith(`${s.id}.gen.`);
  // Image faite à la main : prioritaire. Sinon on génère si rien n'existe ou si on le demande.
  if (!manual && (!raw || only.includes(s.id))) {
    console.log(`→ ${s.id} : génération…`);
    try {
      writeFileSync(`${root}art/raw/${s.id}.gen.jpg`, await fetchImage(s));
    } catch (e) { console.log(`  ${e.message}`); continue; }
    raw = `${s.id}.gen.jpg`;
    if (s.kind === 'test') { made++; continue; } // essai de style : image brute seulement
  } else if (s.kind === 'test') continue;
  else if (existsSync(out) && statSync(out).mtimeMs >= statSync(`${root}art/raw/${raw}`).mtimeMs && !only.includes(s.id)) continue;
  const opts = s.kind === 'card' ? { keepBg: true, width: 72, h: 96 } : s.kind === 'background' ? { keepBg: true, width: 320, h: 180 } : { h: s.height };
  if (raw.includes('.gen.')) opts.cropBottom = 0.06; // logo Pollinations en bas à droite
  const r = await pixelize(`${root}art/raw/${raw}`, out, opts.h, opts);
  console.log(`  ${s.id} → ${r.width}x${r.height}`);
  made++;
}
console.log(`${made} sprite(s) prêts.`);
