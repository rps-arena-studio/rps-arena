// Ouverture d'un paquet, pensée comme un petit rituel :
// 1. le sachet tombe sur la table (et trahit déjà un peu ce qu'il cache : liseré irisé, ou doré qui tremble) ;
// 2. on le DÉCHIRE en glissant le long du haut (ou d'un simple clic) : crans sonores qui montent, puis la lumière jaillit ;
// 3. les cartes s'envolent du sachet et se posent face cachée, chacune avec sa note ;
// 4. on les retourne une à une : chaque retournement monte d'une note (effet « combo »), et plus la finition
//    est rare, plus le suspense dure (la carte se soulève, tremble, le son monte), avant l'éclat ;
//    Full art : la carte vient au centre de l'écran, battements de cœur, flash, rayons dorés, pluie de confettis ;
// 5. les doublons rendent leurs billets, qui filent vers le compteur du bas ; puis le bilan.
// Tout bouge en transform/opacity (fluide, calculé par la carte graphique), et rien ne dépend du hasard ici :
// le contenu est tiré avant (packs.ts) et déjà enregistré.
import { cardHTML } from './game';
import { Fx } from './fx';
import { pk, sfx } from './audio';
import { ICON_CASH, SYM_ICON } from './icons';
import { t } from '../i18n';
import type { UiKey } from '../i18n/fr';
import type { Sym } from '../engine/types';
import { RANK, type PackId, type PullResult } from './packs';

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Couleurs des éclats par rang de finition (palette du jeu). */
const BURST: Record<number, string[]> = {
  0: ['#c9c9d6', '#ffffff'],
  1: ['#2fd27a', '#a8f5c0', '#ffffff'],
  2: ['#ff3d96', '#ffe15a', '#2fd27a', '#4fc3ff', '#aab4ff'],
  3: ['#ffe15a', '#ffc27a', '#ffffff', '#ff3d96', '#ffd166'],
};
/** Couleur de la lumière qui sort du sachet, selon la meilleure carte. */
const GLOW = ['#ffffff', '#2fd27a', '#c9a8ff', '#ffd166'];

// Géométrie (en pixels de la scène 1280x720).
const CW = 132, CH = 184;
const PACK = { x: 540, y: 150, w: 200, h: 290 };

export interface OpeningOpts {
  pack: PackId;
  sym: Sym;
  results: PullResult[];
  refund: number;
  /** Prix pour en rouvrir un (null : pas assez de billets). */
  againCost: number | null;
}

type Slot = { x: number; y: number; s: number };

/** Places des cartes : une rangée jusqu'à 6, sinon deux rangées un peu plus petites. */
function slots(n: number): Slot[] {
  const rows = n > 6 ? 2 : 1;
  const s = rows === 2 ? 0.8 : 1;
  const per = Math.ceil(n / rows), gap = rows === 2 ? 22 : 30;
  const w = CW * s, h = CH * s;
  const out: Slot[] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / per), inRow = r === rows - 1 ? n - per * r : per, c = i - per * r;
    const total = inRow * w + (inRow - 1) * gap;
    const cy = rows === 1 ? 300 : 196 + r * (h + 44);
    out.push({ x: 640 - total / 2 + c * (w + gap), y: cy - h / 2, s });
  }
  return out;
}

/** Joue l'ouverture dans `host` (la scène 1280x720). Renvoie 'again' pour rouvrir le même paquet. */
export function playOpening(host: HTMLElement, o: OpeningOpts): Promise<'again' | 'done' | 'collection'> {
  const best = Math.max(...o.results.map(r => RANK[r.finish]));
  const pos = slots(o.results.length);
  const layer = document.createElement('div');
  layer.className = `op tier-${best}`;
  layer.style.setProperty('--glow', GLOW[best]);
  layer.innerHTML = `<div class="op-shade"></div>
    <div class="op-cam">
      <div class="op-rays"></div>
      <div class="op-pack sym-${o.sym}" style="left:${PACK.x}px;top:${PACK.y}px">
        <div class="op-drop">
          <div class="op-body"><span class="op-ico">${SYM_ICON[o.sym]}</span><b>${t(`shop.pack.${o.pack}` as UiKey)}</b><em>×${o.results.length}</em></div>
          <div class="op-top"><i class="op-zig"></i><span class="op-grip"></span></div>
          <div class="op-cut"></div>
          <div class="op-light"></div>
        </div>
      </div>
      <div class="op-cards"></div>
      <div class="op-spot"></div>
    </div>
    <canvas class="op-fx" width="1280" height="720"></canvas>
    <div class="op-flash"></div>
    <div class="op-banner" hidden></div>
    <p class="op-hint">${t('pk.tear')}</p>
    <div class="op-bar"></div>`;
  host.appendChild(layer);
  const fx = new Fx(layer.querySelector('canvas')!, layer);
  const $ = <T extends HTMLElement>(s: string) => layer.querySelector<T>(s)!;
  const packEl = $('.op-pack'), drop = $('.op-drop'), hint = $('.op-hint'), cardsEl = $('.op-cards'), bar = $('.op-bar');
  let phase: 'falling' | 'closed' | 'tearing' | 'dealing' | 'cards' | 'done' = 'falling';
  let busy = 0;
  let combo = 0;
  let refunded = 0;
  let finish: (v: 'again' | 'done' | 'collection') => void = () => {};

  const flash = (ms = 260, color = '#fff') => {
    const f = $('.op-flash');
    f.style.background = color;
    f.animate([{ opacity: 0.85 }, { opacity: 0 }], { duration: ms, easing: 'ease-out' });
  };

  // ---------------------------------------------------------------- 1. le sachet tombe
  drop.animate([
    { transform: 'translateY(-620px) rotate(-14deg)' },
    { transform: 'translateY(18px) rotate(3deg)', offset: 0.72 },
    { transform: 'translateY(-6px) rotate(-1deg)', offset: 0.86 },
    { transform: 'none' },
  ], { duration: reduce() ? 1 : 620, easing: 'cubic-bezier(.45,0,.6,1)', fill: 'backwards' }).finished.then(() => {
    pk.land();
    fx.shake(8);
    fx.burst(640, PACK.y + PACK.h, '#8a7fb0', 14, 4);
    packEl.classList.add('idle');
    phase = 'closed';
    hint.classList.add('show');
  });

  // ---------------------------------------------------------------- 2. on le déchire
  let tear = 0, lastTick = 0, grab: { x: number; id: number; moved: boolean } | null = null;
  const toLayer = (e: PointerEvent) => { const r = layer.getBoundingClientRect(); return (e.clientX - r.left) * (1280 / r.width); };
  /** Avance la déchirure jusqu'à p (0 à 1) : un cran sonore tous les 8 %, de plus en plus aigu. */
  const advanceTear = (p: number) => {
    tear = Math.max(tear, Math.min(1, p));
    packEl.style.setProperty('--tear', tear.toFixed(3));
    while (tear - lastTick >= 0.08) {
      lastTick += 0.08;
      pk.tear(lastTick);
      fx.burst(PACK.x + lastTick * PACK.w, PACK.y + 44, '#ffffff', 3, 3);
      fx.shake(2);
    }
  };
  packEl.addEventListener('pointerdown', e => {
    if (phase !== 'closed') return;
    grab = { x: toLayer(e), id: e.pointerId, moved: false };
    packEl.setPointerCapture(e.pointerId);
    packEl.classList.add('held');
  });
  packEl.addEventListener('pointermove', e => {
    if (!grab || e.pointerId !== grab.id || phase !== 'closed') return;
    const x = toLayer(e);
    if (Math.abs(x - grab.x) > 6) grab.moved = true;
    // On déchire de gauche à droite à partir de là où on a attrapé (ou du bord si on part de plus loin).
    if (grab.moved) { advanceTear((x - PACK.x) / PACK.w); if (tear >= 0.9) void rip(); }
  });
  const release = (e: PointerEvent) => {
    if (!grab || e.pointerId !== grab.id) return;
    const g = grab;
    grab = null;
    packEl.classList.remove('held');
    if (!g.moved && phase === 'closed') void autoTear();
  };
  packEl.addEventListener('pointerup', release);
  packEl.addEventListener('pointercancel', release);

  /** Clic simple (ou clavier) : la déchirure se fait toute seule, vite. */
  async function autoTear() {
    if (phase !== 'closed') return;
    phase = 'tearing';
    const t0 = performance.now(), from = tear;
    await new Promise<void>(res => {
      const step = (now: number) => {
        const k = Math.min(1, (now - t0) / 360);
        advanceTear(from + (1 - from) * k);
        if (k < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    phase = 'closed';
    await rip();
  }

  async function rip() {
    if (phase !== 'closed') return;
    phase = 'dealing';
    hint.classList.remove('show');
    packEl.classList.remove('idle');
    packEl.style.setProperty('--tear', '1');
    pk.rip();
    // Le haut s'envole.
    const top = $('.op-top');
    top.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(190px,-330px) rotate(52deg)', opacity: 0 }],
      { duration: 620, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
    fx.burst(PACK.x + PACK.w, PACK.y + 40, '#ffffff', 16, 7);
    // Petit temps mort (« hit-stop »), puis la lumière jaillit, à la couleur de la meilleure carte.
    await wait(140);
    layer.classList.add('lit');
    pk.burst(best);
    flash(220, GLOW[best]);
    fx.shake(10 + best * 5);
    for (const col of BURST[Math.max(1, best)]) fx.burst(640, PACK.y + 50, col, 16, 9);
    await wait(380);
    deal();
  }

  // ---------------------------------------------------------------- 3. la donne
  function deal() {
    cardsEl.innerHTML = o.results.map((r, i) => `<button class="op-card r-${RANK[r.finish]}" data-i="${i}"
        style="left:${pos[i].x}px;top:${pos[i].y}px;width:${CW * pos[i].s}px;height:${CH * pos[i].s}px;--s:${pos[i].s}">
        <div class="op-move"><div class="op-tilt"><div class="op-flip">
          <div class="op-back"><i>${SYM_ICON[o.sym]}</i></div>
          <div class="op-front">${cardHTML(r.id, `f-${r.finish}`)}</div>
        </div></div></div>
        <div class="op-label"><span>${t(`fin.${r.finish}` as UiKey)}</span></div>
        <div class="op-badge">${r.isNew ? `<b class="new">${t('pk.new')}</b>` : `<b class="dup">+${r.refund} ${ICON_CASH}</b>`}</div>
      </button>`).join('');
    // Le sachet se vide : il glisse vers le bas pendant que les cartes en sortent.
    drop.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(260px) scale(.9)', opacity: 0 }],
      { duration: 520, delay: 200 + o.results.length * 55, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' });
    const mouth = { x: 640, y: PACK.y + 60 };
    cardsEl.querySelectorAll<HTMLElement>('.op-card').forEach((el, i) => {
      const s = pos[i];
      const cx = s.x + (CW * s.s) / 2, cy = s.y + (CH * s.s) / 2;
      const dx = mouth.x - cx, dy = mouth.y - cy;
      const spin = (i % 2 ? 1 : -1) * (8 + (i % 3) * 4);
      el.querySelector<HTMLElement>('.op-move')!.animate([
        { transform: `translate(${dx}px,${dy}px) scale(.35) rotate(${spin * 2}deg)`, opacity: 0 },
        { transform: `translate(${dx * 0.45}px,${dy * 0.45 - 140}px) scale(.9) rotate(${spin}deg)`, opacity: 1, offset: 0.5 },
        { transform: 'translate(0,-8px) scale(1.04) rotate(0deg)', offset: 0.85 },
        { transform: 'none', opacity: 1 },
      ], { duration: reduce() ? 1 : 560, delay: i * 70, easing: 'cubic-bezier(.25,.8,.35,1)', fill: 'backwards' });
      setTimeout(() => { pk.deal(i); el.classList.add('landed'); }, i * 70 + 470);
    });
    const done = o.results.length * 70 + 600;
    setTimeout(() => {
      phase = 'cards';
      hint.textContent = t('pk.tapCards');
      hint.classList.add('show');
      bar.innerHTML = `<div class="op-refund" hidden>${ICON_CASH}<b>+0</b></div><button class="btn ghost" id="opAll">${t('pk.revealAll')}</button>`;
      bar.classList.add('show');
    }, done);
  }

  // ---------------------------------------------------------------- 4. les retournements
  /** Met une carte en vedette : les autres s'assombrissent. */
  const spotlight = (el: HTMLElement, on: boolean) => { layer.classList.toggle('focus', on); el.classList.toggle('star', on); };

  /** Petite secousse de la carte, de plus en plus forte (suspense). */
  function tremble(el: HTMLElement, ms: number, amp: number) {
    const frames: Keyframe[] = [];
    const n = Math.round(ms / 40);
    for (let k = 0; k <= n; k++) {
      const a = amp * (0.2 + 0.8 * (k / n));
      frames.push({ transform: `translate(${((k % 2 ? 1 : -1) * a).toFixed(1)}px, ${(((k * 7) % 3) - 1) * a * 0.5}px) rotate(${((k % 2 ? -1 : 1) * a * 0.3).toFixed(2)}deg)` });
    }
    frames.push({ transform: 'none' });
    return el.animate(frames, { duration: ms, easing: 'linear' }).finished;
  }

  async function flip(el: HTMLElement, fast = false) {
    if (el.classList.contains('flipped') || el.classList.contains('busy')) return;
    const i = Number(el.dataset.i);
    const r = o.results[i];
    const rank = RANK[r.finish];
    const move = el.querySelector<HTMLElement>('.op-move')!, tilt = el.querySelector<HTMLElement>('.op-tilt')!;
    busy++;
    el.classList.add('busy');
    hint.classList.remove('show');
    tilt.style.transform = '';
    const s = pos[i];
    const cx = s.x + (CW * s.s) / 2, cy = s.y + (CH * s.s) / 2;

    if (rank === 3) {
      // Full art : la carte vient au centre, tout s'assombrit, le cœur bat, et ça monte.
      spotlight(el, true);
      const lift = move.animate([{ transform: 'none' }, { transform: `translate(${640 - cx}px,${330 - cy}px) scale(${1.9 / s.s})` }],
        { duration: 520, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
      await lift.finished;
      layer.classList.add('gold');
      pk.riser(1.3, 3);
      for (let b = 0; b < 3; b++) setTimeout(() => { pk.beat(); fx.shake(5 + b * 3); }, b * 420);
      await tremble(tilt, fast ? 700 : 1300, 7);
      await wait(90);
      flash(380);
    } else if (rank === 2) {
      spotlight(el, true);
      move.animate([{ transform: 'none' }, { transform: `translateY(-26px) scale(1.18)` }], { duration: 260, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
      pk.riser(fast ? 0.45 : 0.7, 2);
      await tremble(tilt, fast ? 420 : 680, 4.5);
      await wait(70);
    } else if (rank === 1) {
      move.animate([{ transform: 'none' }, { transform: 'translateY(-14px) scale(1.08)' }], { duration: 160, easing: 'ease-out', fill: 'forwards' });
      await wait(fast ? 90 : 170);
    }

    // Le retournement lui-même (avec un rebond).
    el.classList.add('flipped');
    pk.flip(combo++, rank);
    el.querySelector<HTMLElement>('.op-flip')!.animate([
      { transform: 'rotateY(0deg) scale(1)' },
      { transform: 'rotateY(100deg) scale(1.12)', offset: 0.45 },
      { transform: 'rotateY(190deg) scale(1.04)', offset: 0.75 },
      { transform: 'rotateY(180deg) scale(1)' },
    ], { duration: rank >= 2 ? 520 : 380, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'forwards' });

    const fxPos = rank === 3 ? { x: 640, y: 330 } : { x: cx, y: cy - (rank === 2 ? 26 : 0) };
    await wait(rank >= 2 ? 200 : 140);
    if (rank === 0) fx.burst(fxPos.x, fxPos.y, '#d9d4ee', 6, 3);
    if (rank === 1) { fx.burst(fxPos.x, fxPos.y, BURST[1][0], 16, 6); fx.burst(fxPos.x, fxPos.y, BURST[1][1], 10, 4); pk.sparkle(1); }
    if (rank === 2) {
      fx.shake(12);
      for (const col of BURST[2]) fx.burst(fxPos.x, fxPos.y, col, 12, 8);
      fx.confetti(fxPos.x, fxPos.y, BURST[2], 40, 10);
      pk.sparkle(2);
    }
    if (rank === 3) {
      fx.shake(28);
      for (const col of BURST[3]) fx.burst(fxPos.x, fxPos.y, col, 26, 13);
      fx.rain(BURST[3], 120);
      pk.sparkle(3);
      const banner = $('.op-banner');
      banner.textContent = t('pk.fullArt');
      banner.hidden = false;
      banner.animate([
        { transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1.25)', opacity: 1, offset: 0.12 },
        { transform: 'none', offset: 0.2 }, { transform: 'none', opacity: 1, offset: 0.85 }, { transform: 'scaleY(0)', opacity: 0 },
      ], { duration: 2000, easing: 'ease-out' }).finished.then(() => { banner.hidden = true; });
    }
    if (rank >= 2) await wait(fast ? 500 : 900);
    {
      // Retour à sa place.
      const back = move.animate([{ transform: getComputedStyle(move).transform }, { transform: 'none' }],
        { duration: rank === 3 ? 520 : 260, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' });
      if (rank === 3) { await wait(300); layer.classList.remove('gold'); }
      await back.finished;
      move.getAnimations().forEach(a => a.cancel());
      if (rank >= 2) spotlight(el, false);
    }
    // Étiquette de finition et badge « Nouveau » ou billets rendus.
    el.classList.add('told');
    if (r.isNew && rank > 0) setTimeout(() => pk.stamp(), 120);
    if (!r.isNew && r.refund) payBack(el, r.refund);
    el.classList.remove('busy');
    busy--;
    if (!cardsEl.querySelector('.op-card:not(.flipped)') && !busy) summary();
  }

  /** Les billets d'un doublon filent vers le compteur du bas, pièce par pièce. */
  function payBack(el: HTMLElement, n: number) {
    const box = bar.querySelector<HTMLElement>('.op-refund');
    if (!box) { refunded += n; return; }
    box.hidden = false;
    const coins = Math.min(6, 1 + Math.floor(n / 10));
    // Chaque pièce porte une part ; la dernière prend le reste.
    const share = (k: number) => k < coins - 1 ? Math.floor(n / coins) : n - Math.floor(n / coins) * (coins - 1);
    const from = fx.center(el), to = fx.center(box);
    for (let k = 0; k < coins; k++) {
      const c = document.createElement('i');
      c.className = 'op-coin';
      c.innerHTML = ICON_CASH;
      c.style.left = `${from.x - 14}px`;
      c.style.top = `${from.y - 14}px`;
      layer.appendChild(c);
      const mx = (Math.random() - 0.5) * 120, my = -60 - Math.random() * 60;
      c.animate([
        { transform: 'translate(0,0) scale(.4)', opacity: 0 },
        { transform: `translate(${mx}px,${my}px) scale(1.1)`, opacity: 1, offset: 0.35 },
        { transform: `translate(${to.x - from.x}px,${to.y - from.y}px) scale(.7)`, opacity: 1 },
      ], { duration: 620, delay: k * 70, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'backwards' }).finished.then(() => {
        c.remove();
        pk.coin(k);
        refunded += share(k);
        box.querySelector('b')!.textContent = `+${refunded}`;
        box.animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 160, easing: 'ease-out' });
      });
    }
  }

  async function revealAll() {
    if (phase !== 'cards') return;
    bar.querySelector('#opAll')?.remove();
    for (const el of cardsEl.querySelectorAll<HTMLElement>('.op-card:not(.flipped)')) {
      if (!layer.isConnected) return;
      await flip(el, true);
      await wait(70);
    }
  }

  // ---------------------------------------------------------------- 5. le bilan
  async function summary() {
    if (phase === 'done') return;
    phase = 'done';
    await wait(450);
    hint.classList.remove('show');
    const fresh = o.results.filter(r => r.isNew && r.finish !== 'normal').length;
    pk.done();
    // La meilleure carte saute une dernière fois.
    const bestEl = cardsEl.querySelector<HTMLElement>(`.op-card.r-${best}`);
    if (best > 0 && bestEl) bestEl.querySelector<HTMLElement>('.op-move')!.animate(
      [{ transform: 'none' }, { transform: 'translateY(-18px) scale(1.06)' }, { transform: 'none' }], { duration: 420, easing: 'ease-out' });
    bar.classList.add('final');
    bar.innerHTML = `<div class="op-sum"><b>${fresh ? t('pk.newCount', { n: fresh }) : t('pk.noNew')}</b>
        ${o.refund ? `<span>${t('pk.refund', { n: o.refund })} ${ICON_CASH}</span>` : ''}</div>
      <button class="btn ghost" id="opCol">${t('pk.toCollection')}</button>
      ${o.againCost !== null ? `<button class="btn play" id="opAgain">${t('pk.again')} <span class="price">${ICON_CASH}<b>${o.againCost}</b></span></button>` : ''}
      <button class="btn ${o.againCost !== null ? 'ghost' : 'play'}" id="opDone">${t('pk.done')}</button>`;
  }

  // ---------------------------------------------------------------- entrées
  // Survol d'une carte face cachée : elle se penche vers le pointeur.
  cardsEl.addEventListener('pointermove', e => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('.op-card:not(.flipped):not(.busy)');
    if (!c || phase !== 'cards') return;
    const r = c.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    c.querySelector<HTMLElement>('.op-tilt')!.style.transform = `translateY(-10px) rotateY(${x * 22}deg) rotateX(${-y * 22}deg)`;
  });
  cardsEl.addEventListener('pointerover', e => {
    const c = (e.target as HTMLElement).closest('.op-card:not(.flipped)');
    if (c && phase === 'cards' && !c.contains(e.relatedTarget as Node)) pk.hover();
  });
  cardsEl.addEventListener('pointerout', e => {
    const c = (e.target as HTMLElement).closest<HTMLElement>('.op-card');
    if (c && !c.contains(e.relatedTarget as Node)) c.querySelector<HTMLElement>('.op-tilt')!.style.transform = '';
  });

  const onClick = (e: Event) => {
    const el = e.target as HTMLElement;
    const card = el.closest<HTMLElement>('.op-card');
    if (card && phase === 'cards') { void flip(card); return; }
    if (el.closest('#opAll')) { void revealAll(); return; }
    if (el.closest('#opAgain')) close('again');
    else if (el.closest('#opDone')) close('done');
    else if (el.closest('#opCol')) close('collection');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (phase === 'closed') void autoTear();
      else if (phase === 'cards') void revealAll();
      else if (phase === 'done') close('done');
      return;
    }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (phase === 'closed') void autoTear();
    else if (phase === 'cards') { const next = cardsEl.querySelector<HTMLElement>('.op-card:not(.flipped):not(.busy)'); if (next && !busy) void flip(next); }
    else if (phase === 'done') close(o.againCost !== null && e.key === ' ' ? 'again' : 'done');
  };
  layer.addEventListener('click', onClick);
  addEventListener('keydown', onKey, true);

  function close(v: 'again' | 'done' | 'collection') {
    sfx.click();
    removeEventListener('keydown', onKey, true);
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'ease-in', fill: 'forwards' });
    setTimeout(() => { fx.destroy(); layer.remove(); }, 250);
    finish(v);
  }
  return new Promise(res => { finish = res; });
}
