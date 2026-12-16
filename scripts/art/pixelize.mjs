// Transforme une image brute (générée par une IA ou dessinée) en vrai sprite pixel art :
// fond retiré, recadré, ramené sur une grille de pixels nette, palette réduite, contour sombre.
//   node scripts/art/pixelize.mjs <entrée> <sortie.png> <hauteur en pixels> [--keep-bg]
import sharp from 'sharp';

const OUTLINE = [20, 16, 31];

export async function pixelize(input, output, height, { keepBg = false, width, cropBottom = 0 } = {}) {
  // cropBottom : part du bas de l'image à ignorer (logo du générateur gratuit dans le coin).
  const meta = await sharp(input).metadata();
  const cut = Math.round(meta.height * cropBottom);
  const { data, info } = await sharp(input).extract({ left: 0, top: 0, width: meta.width, height: meta.height - cut })
    .ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height;
  const a = new Uint8ClampedArray(data);
  if (!keepBg) removeBackground(a, W, H);
  // Recadrage sur la partie visible.
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 127) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) throw new Error(`${input} : image vide après retrait du fond`);
  if (keepBg) { x0 = 0; y0 = 0; x1 = W - 1; y1 = H - 1; }
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
  const oh = height, ow = width ?? Math.max(1, Math.round(cw * oh / ch));
  const pad = keepBg ? 0 : 1;
  const OW = ow + pad * 2, OH = oh + pad * 2;
  const out = new Uint8ClampedArray(OW * OH * 4);
  // Chaque pixel du sprite = couleur la plus fréquente de sa case (pas de moyenne floue).
  for (let oy = 0; oy < oh; oy++) for (let ox = 0; ox < ow; ox++) {
    const sx0 = x0 + Math.floor(ox * cw / ow), sx1 = x0 + Math.max(Math.floor(ox * cw / ow) + 1, Math.floor((ox + 1) * cw / ow));
    const sy0 = y0 + Math.floor(oy * ch / oh), sy1 = y0 + Math.max(Math.floor(oy * ch / oh) + 1, Math.floor((oy + 1) * ch / oh));
    const counts = new Map();
    let opaque = 0, n = 0;
    // On ignore la bordure de chaque case : là où les blocs de l'image d'origine se chevauchent.
    const mx = (sx1 - sx0) > 3 ? 1 : 0, my = (sy1 - sy0) > 3 ? 1 : 0;
    for (let y = sy0 + my; y < sy1 - my; y++) for (let x = sx0 + mx; x < sx1 - mx; x++) {
      const i = (y * W + x) * 4;
      n++;
      if (a[i + 3] < 128) continue;
      opaque++;
      const k = ((a[i] >> 3) << 10) | ((a[i + 1] >> 3) << 5) | (a[i + 2] >> 3);
      const c = counts.get(k);
      if (c) { c.n++; c.r += a[i]; c.g += a[i + 1]; c.b += a[i + 2]; } else counts.set(k, { n: 1, r: a[i], g: a[i + 1], b: a[i + 2] });
    }
    const o = ((oy + pad) * OW + ox + pad) * 4;
    if (opaque * 2 < n) continue;
    let best = null;
    for (const c of counts.values()) if (!best || c.n > best.n) best = c;
    out[o] = best.r / best.n; out[o + 1] = best.g / best.n; out[o + 2] = best.b / best.n; out[o + 3] = 255;
  }
  quantize(out, 40);
  if (!keepBg) dropSpecks(out, OW, OH, 8);
  if (!keepBg) outline(out, OW, OH);
  await sharp(Buffer.from(out), { raw: { width: OW, height: OH, channels: 4 } }).png().toFile(output);
  return { width: OW, height: OH };
}

/** Retire le fond uni (blanc, noir, magenta…) en partant des bords de l'image. */
const STEP = Number(process.env.BG_STEP ?? 6);
function removeBackground(a, W, H) {
  let transparentEdge = 0;
  for (let x = 0; x < W; x++) if (a[x * 4 + 3] < 128) transparentEdge++;
  if (transparentEdge > W * 0.8) return; // l'image a déjà un fond transparent
  // Couleur de fond = moyenne des bords. Le remplissage suit les dégradés doux (vignette, halo)
  // de proche en proche, et s'arrête sur les contours nets du personnage.
  const ref = [0, 0, 0];
  let nb = 0;
  for (let x = 0; x < W; x += 4) for (const y of [0, H - 1]) { const i = (y * W + x) * 4; ref[0] += a[i]; ref[1] += a[i + 1]; ref[2] += a[i + 2]; nb++; }
  for (let y = 0; y < H; y += 4) for (const x of [0, W - 1]) { const i = (y * W + x) * 4; ref[0] += a[i]; ref[1] += a[i + 1]; ref[2] += a[i + 2]; nb++; }
  ref[0] /= nb; ref[1] /= nb; ref[2] /= nb;
  const dist = (i, j) => Math.abs(a[i] - a[j]) + Math.abs(a[i + 1] - a[j + 1]) + Math.abs(a[i + 2] - a[j + 2]);
  const near = i => Math.abs(a[i] - ref[0]) + Math.abs(a[i + 1] - ref[1]) + Math.abs(a[i + 2] - ref[2]) < 60;
  const farOk = i => Math.abs(a[i] - ref[0]) + Math.abs(a[i + 1] - ref[1]) + Math.abs(a[i + 2] - ref[2]) < 200;
  const seen = new Uint8Array(W * H);
  const stack = [];
  for (let x = 0; x < W; x++) stack.push(x, -1, (H - 1) * W + x, -1);
  for (let y = 0; y < H; y++) stack.push(y * W, -1, y * W + W - 1, -1);
  while (stack.length) {
    const from = stack.pop(), p = stack.pop();
    if (seen[p]) continue;
    const ok = near(p * 4) || (from >= 0 && dist(p * 4, from * 4) < STEP && farOk(p * 4));
    if (!ok) continue;
    seen[p] = 1;
    const x = p % W, y = (p / W) | 0;
    if (x > 0) stack.push(p - 1, p); if (x < W - 1) stack.push(p + 1, p);
    if (y > 0) stack.push(p - W, p); if (y < H - 1) stack.push(p + W, p);
  }
  for (let p = 0; p < W * H; p++) if (seen[p]) a[p * 4 + 3] = 0;
  // Fond magenta (prompt des générations) : on retire aussi les restes enfermés à l'intérieur.
  if (ref[0] > 200 && ref[1] < 80 && ref[2] > 200) for (let i = 0; i < a.length; i += 4) if (near(i)) a[i + 3] = 0;
}

/** Palette limitée : fusionne les couleurs proches (look pixel art, pas de bruit). */
function quantize(px, maxColors) {
  const hist = new Map();
  for (let i = 0; i < px.length; i += 4) if (px[i + 3]) {
    const k = ((px[i] >> 4) << 8) | ((px[i + 1] >> 4) << 4) | (px[i + 2] >> 4);
    const c = hist.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += px[i]; c.g += px[i + 1]; c.b += px[i + 2];
    hist.set(k, c);
  }
  const pal = [...hist.values()].sort((x, y) => y.n - x.n).slice(0, maxColors).map(c => [c.r / c.n, c.g / c.n, c.b / c.n]);
  for (let i = 0; i < px.length; i += 4) if (px[i + 3]) {
    let best = pal[0], bd = Infinity;
    for (const p of pal) {
      const d = (p[0] - px[i]) ** 2 * 0.3 + (p[1] - px[i + 1]) ** 2 * 0.59 + (p[2] - px[i + 2]) ** 2 * 0.11;
      if (d < bd) { bd = d; best = p; }
    }
    px[i] = best[0]; px[i + 1] = best[1]; px[i + 2] = best[2];
  }
}

/** Retire les petits îlots isolés (poussières, étincelles) qui gênent la silhouette. */
function dropSpecks(px, W, H, minSize) {
  const seen = new Uint8Array(W * H);
  for (let s = 0; s < W * H; s++) {
    if (seen[s] || px[s * 4 + 3] !== 255) continue;
    const comp = [], stack = [s];
    seen[s] = 1;
    while (stack.length) {
      const p = stack.pop();
      comp.push(p);
      const x = p % W, y = (p / W) | 0;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1])
        if (q >= 0 && !seen[q] && px[q * 4 + 3] === 255) { seen[q] = 1; stack.push(q); }
    }
    if (comp.length < minSize) for (const p of comp) px[p * 4 + 3] = 0;
  }
}

/** Contour sombre d'un pixel autour de la silhouette : lisible sur n'importe quel décor. */
function outline(px, W, H) {
  const op = (x, y) => x >= 0 && y >= 0 && x < W && y < H && px[(y * W + x) * 4 + 3] === 255;
  const add = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++)
    if (!op(x, y) && (op(x - 1, y) || op(x + 1, y) || op(x, y - 1) || op(x, y + 1))) add.push((y * W + x) * 4);
  for (const i of add) { px[i] = OUTLINE[0]; px[i + 1] = OUTLINE[1]; px[i + 2] = OUTLINE[2]; px[i + 3] = 254; }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [input, output, h, ...flags] = process.argv.slice(2);
  if (!input || !output || !h) { console.log('usage: pixelize <entrée> <sortie.png> <hauteur> [--keep-bg]'); process.exit(1); }
  const r = await pixelize(input, output, Number(h), { keepBg: flags.includes('--keep-bg') });
  console.log(`${output} : ${r.width}x${r.height}`);
}
