// Ouverture d'un paquet : le sachet tombe, on le déchire, les cartes sortent face cachée,
// puis on les retourne une par une. Plus la finition est rare, plus le retournement se fait attendre :
// Rayée = étincelles vertes, Holographique = la carte bondit dans un éclat irisé,
// Full art = elle tremble, l'écran blanchit, rayons dorés et bannière.
import { cardHTML } from './game';
import { Fx } from './fx';
import { sfx } from './audio';
import { ICON_CASH, SYM_ICON } from './icons';
import { t } from '../i18n';
import type { UiKey } from '../i18n/fr';
import type { Sym } from '../engine/types';
import { RANK, type PackId, type PullResult } from './packs';

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

/** Couleurs des éclats par finition (palette du jeu). */
const BURST: Record<number, string[]> = {
  0: ['#c9c9d6'],
  1: ['#2fd27a', '#a8f5c0'],
  2: ['#ff3d96', '#ffe15a', '#2fd27a', '#4fc3ff', '#aab4ff'],
  3: ['#ffe15a', '#ffc27a', '#ffffff', '#ff3d96'],
};

export interface OpeningOpts {
  pack: PackId;
  sym: Sym;
  results: PullResult[];
  refund: number;
  /** Prix pour en rouvrir un (null : pas assez de billets). */
  againCost: number | null;
}

/** Joue l'ouverture dans `host` (la scène 1280x720). Renvoie 'again' pour rouvrir le même paquet. */
export function playOpening(host: HTMLElement, o: OpeningOpts): Promise<'again' | 'done' | 'collection'> {
  const best = Math.max(...o.results.map(r => RANK[r.finish]));
  const layer = document.createElement('div');
  layer.className = `pk-layer tier-${best}`;
  layer.innerHTML = `<div class="pk-shade"></div>
    <div class="pk-stage">
      <div class="pk-rays" hidden></div>
      <div class="pk-pack sym-${o.sym}">
        <div class="pk-top"><i></i></div>
        <div class="pk-body"><span class="pk-ico">${SYM_ICON[o.sym]}</span><b>${t(`shop.pack.${o.pack}` as UiKey)}</b><em>×${o.results.length}</em></div>
      </div>
      <div class="pk-cards ${o.results.length > 6 ? 'two' : ''}"></div>
      <div class="pk-banner" hidden></div>
    </div>
    <canvas class="pk-fx" width="1280" height="720"></canvas>
    <div class="pk-flash"></div>
    <p class="pk-hint">${t('pk.tapOpen')}</p>
    <div class="pk-bar" hidden></div>`;
  host.appendChild(layer);
  const fx = new Fx(layer.querySelector('canvas')!, layer);
  const $ = <T extends HTMLElement>(s: string) => layer.querySelector<T>(s)!;
  const pack = $('.pk-pack'), hint = $('.pk-hint'), cardsEl = $('.pk-cards'), bar = $('.pk-bar');
  let phase: 'closed' | 'opening' | 'cards' | 'done' = 'closed';
  let flipping = 0;
  let finish: (v: 'again' | 'done' | 'collection') => void = () => {};

  sfx.reveal();
  // Le sachet arrive (animation CSS), puis trépigne s'il cache quelque chose de rare.
  void wait(520).then(() => { fx.shake(6); sfx.hit(false); });

  const centerOf = (el: Element) => fx.center(el);

  async function open() {
    if (phase !== 'closed') return;
    phase = 'opening';
    hint.classList.add('gone');
    pack.classList.add('shake');
    sfx.tick();
    await wait(180); sfx.tick(); fx.shake(4);
    await wait(180); sfx.tick(); fx.shake(8);
    await wait(200);
    pack.classList.remove('shake');
    pack.classList.add('torn');
    const c = centerOf(pack);
    sfx.hit(true);
    fx.shake(16);
    for (const col of BURST[Math.max(1, best)]) fx.burst(c.x, c.y - 90, col, 22, 9);
    fx.burst(c.x, c.y - 90, '#ffffff', 16, 6);
    await wait(380);
    deal();
  }

  function deal() {
    cardsEl.innerHTML = o.results.map((r, i) => `<button class="pk-card r-${RANK[r.finish]}" data-i="${i}" style="--d:${i * 70}ms">
        <div class="pk-inner"><div class="pk-back"><i>${SYM_ICON[o.sym]}</i></div>
        <div class="pk-front">${cardHTML(r.id, `f-${r.finish}`)}</div></div>
        <div class="pk-tag">${r.isNew ? `<b class="new">${t('pk.new')}</b>` : `<b class="dup">+${r.refund} ${ICON_CASH}</b>`}<span>${t(`fin.${r.finish}` as UiKey)}</span></div>
      </button>`).join('');
    // Les cartes partent du sachet vers leur place.
    const p = centerOf(pack);
    for (const el of cardsEl.querySelectorAll<HTMLElement>('.pk-card')) {
      const c = centerOf(el);
      el.style.setProperty('--fx', `${p.x - c.x}px`);
      el.style.setProperty('--fy', `${p.y - c.y}px`);
    }
    void cardsEl.offsetWidth;
    layer.classList.add('dealt');
    o.results.forEach((_, i) => setTimeout(() => sfx.click(), i * 70));
    phase = 'cards';
    setTimeout(() => {
      bar.hidden = false;
      bar.innerHTML = `<button class="btn ghost" id="pkAll">${t('pk.revealAll')}</button>`;
      hint.textContent = t('pk.tapCards');
      hint.classList.remove('gone');
    }, o.results.length * 70 + 380);
  }

  async function flip(el: HTMLElement) {
    if (el.classList.contains('flipped') || el.classList.contains('charging')) return;
    const r = o.results[Number(el.dataset.i)];
    const rank = RANK[r.finish];
    flipping++;
    if (rank >= 2) {
      // Suspense : la carte vibre avant de se retourner.
      el.classList.add('charging');
      sfx.summon();
      fx.shake(rank === 3 ? 10 : 4);
      await wait(rank === 3 ? 900 : 420);
      if (rank === 3) { layer.classList.add('flash'); setTimeout(() => layer.classList.remove('flash'), 260); }
      el.classList.remove('charging');
    }
    el.classList.add('flipped');
    const c = centerOf(el);
    if (rank === 0) sfx.click();
    else if (rank === 1) { sfx.select(); fx.burst(c.x, c.y, BURST[1][0], 18, 6); fx.burst(c.x, c.y, BURST[1][1], 10, 4); }
    else if (rank === 2) {
      sfx.heal(); sfx.lock(); fx.shake(8);
      for (const col of BURST[2]) fx.burst(c.x, c.y, col, 14, 8);
    } else {
      sfx.fight(); fx.shake(26);
      for (const col of BURST[3]) fx.burst(c.x, c.y, col, 30, 12);
      const rays = $('.pk-rays');
      rays.style.setProperty('--rx', `${c.x}px`);
      rays.style.setProperty('--ry', `${c.y}px`);
      rays.hidden = false;
      const banner = $('.pk-banner');
      banner.textContent = t('pk.fullArt');
      banner.hidden = false;
      setTimeout(() => { banner.hidden = true; }, 1800);
    }
    if (r.isNew && rank > 0) setTimeout(() => sfx.trap(), 160);
    await wait(rank >= 2 ? 520 : 200);
    flipping--;
    if (!cardsEl.querySelector('.pk-card:not(.flipped)')) summary();
  }

  async function revealAll() {
    for (const el of cardsEl.querySelectorAll<HTMLElement>('.pk-card:not(.flipped)')) {
      await flip(el);
      await wait(90);
    }
  }

  function summary() {
    if (phase === 'done' || flipping) return;
    phase = 'done';
    hint.classList.add('gone');
    const fresh = o.results.filter(r => r.isNew && r.finish !== 'normal').length;
    bar.hidden = false;
    bar.innerHTML = `<div class="pk-sum"><b>${fresh ? t('pk.newCount', { n: fresh }) : t('pk.noNew')}</b>
        ${o.refund ? `<span>${t('pk.refund', { n: o.refund })} ${ICON_CASH}</span>` : ''}</div>
      <button class="btn ghost" id="pkCol">${t('pk.toCollection')}</button>
      ${o.againCost !== null ? `<button class="btn play" id="pkAgain">${t('pk.again')} <span class="price">${ICON_CASH}<b>${o.againCost}</b></span></button>` : ''}
      <button class="btn ${o.againCost !== null ? 'ghost' : 'play'}" id="pkDone">${t('pk.done')}</button>`;
    bar.classList.add('final');
  }

  const onClick = (e: Event) => {
    const el = e.target as HTMLElement;
    if (phase === 'closed') { void open(); return; }
    const card = el.closest<HTMLElement>('.pk-card');
    if (card && phase === 'cards') { void flip(card); return; }
    if (el.closest('#pkAll')) { void revealAll(); return; }
    if (el.closest('#pkAgain')) close('again');
    else if (el.closest('#pkDone')) close('done');
    else if (el.closest('#pkCol')) close('collection');
  };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      if (phase === 'cards' && !flipping) void revealAll();
      else if (phase === 'done') close('done');
      return;
    }
    if (e.key !== ' ' && e.key !== 'Enter') return;
    e.preventDefault();
    e.stopPropagation();
    if (phase === 'closed') void open();
    else if (phase === 'cards') { const next = cardsEl.querySelector<HTMLElement>('.pk-card:not(.flipped):not(.charging)'); if (next && !flipping) void flip(next); }
    else if (phase === 'done') close(o.againCost !== null && e.key === ' ' ? 'again' : 'done');
  };
  layer.addEventListener('click', onClick);
  addEventListener('keydown', onKey, true);

  function close(v: 'again' | 'done' | 'collection') {
    sfx.click();
    removeEventListener('keydown', onKey, true);
    layer.classList.add('out');
    setTimeout(() => { fx.destroy(); layer.remove(); }, 260);
    finish(v);
  }
  return new Promise(res => { finish = res; });
}
