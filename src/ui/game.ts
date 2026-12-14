import { aiChoose, type Difficulty } from '../engine/ai';
import { CARDS, HEROES } from '../engine/data';
import { cardBlockReason, estimateWinDamage, newGame, resolveRound, startRound } from '../engine/engine';
import {
  RULES, SYMS, SYM_NAME, TIMING,
  type Choice, type GameState, type HeroId, type PlayerState, type Side, type Step, type Sym, type Target, type Unit,
} from '../engine/types';
import { sfx } from './audio';
import { Fx } from './fx';
import { CARD_ICON, HERO_ICON, ICON_BOLT, ICON_HEART, SYM_ICON } from './icons';

const $ = <T extends HTMLElement = HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector<T>(sel)!;
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const KIND: Record<string, string> = { unit: 'Unité', spell: 'Sort', trap: 'Piège', relic: 'Relique' };
const SYM_COLOR: Record<Sym, string> = { R: '#ff9a3c', P: '#41e08a', S: '#ff4fa3' };

export interface MatchResult {
  winner: Side | 'draw';
  hero: HeroId;
  foe: HeroId;
  rounds: number;
  seconds: number;
  stats: { wins: number; losses: number; ties: number; dealt: number; syms: Record<Sym, number> };
}

interface Selection { sym?: Sym; target: Target; card?: number; trapSym?: Sym; ult: boolean }

export function cardHTML(id: string, extra = '', attrs = '') {
  const d = CARDS[id];
  const sym = d.unit?.sym ?? '';
  const tag = d.unit ? `${KIND[d.kind]} ${d.unit.sym ? SYM_NAME[d.unit.sym] : 'neutre'} · ${d.unit.hp} PV` : KIND[d.kind];
  return `<div class="card tilt k-${d.kind} ${sym ? 'sym-' + sym : ''} ${extra}" ${attrs}>
    <div class="face"><div class="cost">${d.cost}</div>
    <div class="art">${CARD_ICON[id] ?? ''}</div>
    <div class="cname">${esc(d.name)}</div>
    <div class="ctext">${esc(d.text)}</div>
    <div class="ctag">${tag}</div></div></div>`;
}

export class GameView {
  private g!: GameState;
  private me: Side = 0;
  private foe: Side = 1;
  private sel: Selection = { target: { type: 'hero' }, ult: false };
  private phase: 'decide' | 'resolve' | 'over' = 'decide';
  private startedAt = 0;
  private roundStart = 0;
  private botChoice: Choice | null = null;
  private botReadyAt = 0;
  private playerLocked = false;
  private raf = 0;
  private rng = { seed: 1 };
  private fx: Fx;
  private stats: MatchResult['stats'] = { wins: 0, losses: 0, ties: 0, dealt: 0, syms: { R: 0, P: 0, S: 0 } };
  private lastTick = -1;
  private keyHandler = (e: KeyboardEvent) => this.onKey(e);

  constructor(
    private stage: HTMLElement,
    private hero: HeroId,
    private foeHero: HeroId,
    private diff: Difficulty,
    private onHeat: (h: number) => void,
    private onEnd: (r: MatchResult) => void,
  ) {
    stage.innerHTML = this.layout();
    this.fx = new Fx($<HTMLCanvasElement>('#fx', stage), stage);
    this.bind();
  }

  start() {
    const seed = (Math.random() * 2 ** 32) >>> 0;
    this.rng = { seed: seed ^ 0x9e3779b9 };
    this.g = newGame([this.hero, this.foeHero], seed);
    this.startedAt = performance.now();
    this.onHeat(0);
    this.log(`Manche 1. ${HEROES[this.hero].name} contre ${HEROES[this.foeHero].name}.`, 'sys');
    this.beginDecision();
    this.loop();
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    removeEventListener('keydown', this.keyHandler);
    this.phase = 'over';
  }

  private elapsed() { return (performance.now() - this.startedAt) / 1000; }

  // ---------------------------------------------------------------- layout

  private layout() {
    return `
    <canvas id="fx"></canvas>
    <section class="hero-panel foe" id="foeHero" data-target="hero"></section>
    <section class="units foe" id="foeUnits"></section>
    <section class="foe-side" id="foeSide"></section>
    <section class="reads" id="reads"></section>
    <section class="arena">
      <div class="clock" id="clock">0:00</div>
      <div class="sd" id="sd"></div>
      <div class="duel">
        <div class="slot" id="mySlot"><div class="flip"><div class="back"></div><div class="front"></div></div></div>
        <div class="vs">VS</div>
        <div class="slot" id="foeSlot"><div class="flip"><div class="back"></div><div class="front"></div></div></div>
      </div>
      <div class="timer"><i id="timerBar"></i></div>
      <div class="banner" id="banner"></div>
    </section>
    <section class="log" id="log"><h3>Journal</h3><div id="logList"></div></section>
    <section class="units me" id="myUnits"></section>
    <section class="plan" id="plan"></section>
    <section class="hero-panel me" id="myHero"></section>
    <section class="syms" id="syms"></section>
    <section class="hand" id="hand"></section>
    <section class="actions">
      <button id="ultBtn" class="btn ult" title="Ultime (U)"></button>
      <button id="lockBtn" class="btn lock" title="Valider (Espace)">Valider</button>
    </section>
    <div class="trap-pick" id="trapPick" hidden>
      <span>Piéger quel symbole ?</span>
      ${SYMS.map(s => `<button data-trap="${s}" class="tp sym-${s}">${SYM_ICON[s]}<b>${SYM_NAME[s]}</b></button>`).join('')}
    </div>`;
  }

  private bind() {
    const st = this.stage;
    st.addEventListener('click', e => {
      const el = e.target as HTMLElement;
      const symBtn = el.closest<HTMLElement>('[data-sym]');
      const cardEl = el.closest<HTMLElement>('[data-hand]');
      const foeT = el.closest<HTMLElement>('#foeHero, #foeUnits [data-uid]');
      const trapBtn = el.closest<HTMLElement>('[data-trap]');
      if (this.phase !== 'decide' || this.playerLocked) return;
      if (trapBtn) {
        this.sel.trapSym = trapBtn.dataset.trap as Sym;
        $('#trapPick', st).hidden = true;
        sfx.select();
        this.renderDecision();
      } else if (symBtn) this.pickSym(symBtn.dataset.sym as Sym);
      else if (cardEl) this.pickCard(Number(cardEl.dataset.hand));
      else if (foeT) {
        const uid = foeT.dataset.uid;
        this.sel.target = uid ? { type: 'unit', uid: Number(uid) } : { type: 'hero' };
        if (this.sel.card !== undefined && cardBlockReason(this.g, this.me, this.sel.card, this.sel.target)) this.sel.card = undefined;
        sfx.click();
        this.renderDecision();
      } else if (el.closest('#ultBtn')) {
        if (this.g.players[this.me].ult >= RULES.ultMax) { this.sel.ult = !this.sel.ult; sfx.select(); this.renderDecision(); }
      } else if (el.closest('#lockBtn')) this.lock();
    });
    // Inclinaison 3D des cartes sous la souris.
    st.addEventListener('pointermove', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.tilt');
      if (!el) return;
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ry', `${x * 22}deg`);
      el.style.setProperty('--rx', `${-y * 22}deg`);
      el.style.setProperty('--gx', `${(x + 0.5) * 100}%`);
      el.style.setProperty('--gy', `${(y + 0.5) * 100}%`);
    });
    st.addEventListener('pointerout', e => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('.tilt');
      if (el && !el.contains(e.relatedTarget as Node)) { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); }
    });
    addEventListener('keydown', this.keyHandler);
  }

  private onKey(e: KeyboardEvent) {
    if (this.phase !== 'decide' || this.playerLocked) return;
    const k = e.key.toLowerCase();
    if (k === '1' || k === 'a') this.pickSym('R');
    else if (k === '2' || k === 'z') this.pickSym('P');
    else if (k === '3' || k === 'e') this.pickSym('S');
    else if (k === 'u') $('#ultBtn', this.stage).click();
    else if (k === ' ' || k === 'enter') { e.preventDefault(); this.lock(); }
  }

  private pickSym(s: Sym) {
    this.sel.sym = s;
    sfx.select();
    this.renderDecision();
  }

  private pickCard(i: number) {
    if (this.sel.card === i) {
      this.sel.card = undefined;
      $('#trapPick', this.stage).hidden = true;
    } else {
      const why = cardBlockReason(this.g, this.me, i, this.sel.target);
      if (why) { this.toast(why); return; }
      this.sel.card = i;
      const def = CARDS[this.g.players[this.me].hand[i]];
      if (def.needsSym) { this.sel.trapSym = undefined; $('#trapPick', this.stage).hidden = false; }
      else $('#trapPick', this.stage).hidden = true;
    }
    sfx.select();
    this.renderDecision();
  }

  private toast(msg: string) {
    const b = $('#plan', this.stage);
    b.classList.remove('warn');
    void b.offsetWidth;
    b.classList.add('warn');
    b.dataset.warn = msg;
    setTimeout(() => b.classList.remove('warn'), 1400);
  }

  // ---------------------------------------------------------------- rendering

  private renderHero(el: HTMLElement, p: PlayerState, side: Side) {
    const h = HEROES[p.hero];
    const pct = Math.max(0, p.hp / p.maxHp) * 100;
    const ultPct = (p.ult / RULES.ultMax) * 100;
    const isMe = side === this.me;
    const targeted = !isMe && this.phase === 'decide' && this.sel.target.type === 'hero';
    const hasGuard = p.units.some(u => u.ability === 'sentinelle');
    el.classList.toggle('targeted', targeted);
    el.classList.toggle('low', p.hp <= p.maxHp * 0.3);
    el.innerHTML = `
      <div class="portrait sym-${h.sym}">${HERO_ICON[p.hero]}<span class="aff" title="Affinité">${SYM_ICON[h.sym]}</span></div>
      <div class="hinfo">
        <div class="hname">${esc(h.name)} ${isMe ? '<em>toi</em>' : `<em>bot ${this.diff}</em>`}</div>
        <div class="hp"><i style="width:${pct}%"></i><span>${ICON_HEART}${Math.max(0, p.hp)} / ${p.maxHp}</span></div>
        <div class="ultbar ${p.ult >= RULES.ultMax ? 'ready' : ''}" title="${esc(h.ultName)} : ${esc(h.ultText)}"><i style="width:${ultPct}%"></i><span>${esc(h.ultName)} ${p.ult >= RULES.ultMax ? 'PRÊT' : p.ult + '%'}</span></div>
        <div class="energy">${Array.from({ length: RULES.maxEnergy }, (_, i) => `<b class="${i < p.energy ? 'on' : ''}">${ICON_BOLT}</b>`).join('')}
          ${p.hero === 'assassin' && p.streak > 0 ? `<span class="streak">Élan +${Math.min(3, p.streak)}</span>` : ''}
          ${hasGuard ? '<span class="guard">Garde</span>' : ''}</div>
      </div>
      ${targeted ? '<div class="reticle"></div>' : ''}`;
  }

  private unitHTML(u: Unit, side: Side) {
    const targeted = side === this.foe && this.phase === 'decide' && this.sel.target.type === 'unit' && this.sel.target.uid === u.uid;
    const d = CARDS[u.defId];
    return `<div class="unit tilt ${u.sym ? 'sym-' + u.sym : 'neutral'} ${targeted ? 'targeted' : ''}" data-uid="${u.uid}" title="${esc(d.text)}">
      <div class="face"><div class="uart">${CARD_ICON[u.defId]}</div>
      <div class="uname">${esc(u.name)}</div>
      ${u.sym ? `<div class="res" title="Résonance ${SYM_NAME[u.sym]}">${SYM_ICON[u.sym]}</div>` : '<div class="res guard">Garde</div>'}
      <div class="uhp">${ICON_HEART}${Math.max(0, u.hp)}</div></div>
      ${targeted ? '<div class="reticle"></div>' : ''}</div>`;
  }

  private renderBoard(players: [PlayerState, PlayerState]) {
    const st = this.stage;
    this.renderHero($('#myHero', st), players[this.me], this.me);
    this.renderHero($('#foeHero', st), players[this.foe], this.foe);
    const units = (side: Side) => {
      const us = players[side].units.map(u => this.unitHTML(u, side));
      while (us.length < RULES.maxUnits) us.push('<div class="unit empty"></div>');
      return us.join('');
    };
    $('#myUnits', st).innerHTML = units(this.me);
    $('#foeUnits', st).innerHTML = units(this.foe);

    const fp = players[this.foe];
    $('#foeSide', st).innerHTML = `
      <div class="backs">${fp.hand.map(() => '<i></i>').join('')}<span>${fp.hand.length} cartes · ${fp.deck.length} dans le deck</span></div>
      <div class="badges">
        ${fp.trap ? '<span class="badge trap" title="Un piège est posé sur un symbole secret">Piège posé ?</span>' : ''}
        ${fp.relics.map(r => `<span class="badge relic" title="${esc(CARDS[r].text)}">${esc(CARDS[r].name)}</span>`).join('')}
        <span class="badge ready ${this.botChoice && this.phase === 'decide' && performance.now() >= this.botReadyAt ? 'on' : ''}">Prêt</span>
      </div>`;

    // Lecture de l'adversaire : historique public + tendances.
    const h = fp.history;
    const counts: Record<Sym, number> = { R: 0, P: 0, S: 0 };
    h.forEach(s => counts[s]++);
    const n = Math.max(1, h.length);
    $('#reads', st).innerHTML = `<h3>Lecture de l'adversaire</h3>
      <div class="hist">${h.slice(-8).map(s => `<span class="chip sym-${s}">${SYM_ICON[s]}</span>`).join('') || '<em>Aucun coup joué</em>'}</div>
      ${SYMS.map(s => `<div class="bar sym-${s}"><span>${SYM_NAME[s]}</span><i style="width:${(counts[s] / n) * 100}%"></i><b>${h.length ? Math.round((counts[s] / n) * 100) : 0}%</b></div>`).join('')}
      <p class="hint">Affinité : ${SYM_NAME[HEROES[fp.hero].sym]} (+2 dégâts). ${fp.units.filter(u => u.sym).map(u => `${esc(u.name)} résonne sur ${SYM_NAME[u.sym!]}`).join(', ') || 'Aucune unité qui résonne.'}</p>`;
  }

  private renderDecision() {
    const st = this.stage;
    const p = this.g.players[this.me];
    this.renderBoard(this.g.players);

    $('#syms', st).innerHTML = SYMS.map((s, i) => {
      const dmg = estimateWinDamage(this.g, this.me, s);
      return `<button class="symcard tilt sym-${s} ${this.sel.sym === s ? 'picked' : ''}" data-sym="${s}">
        <div class="face">${SYM_ICON[s]}<b>${SYM_NAME[s]}</b><small>bat ${SYM_NAME[s === 'R' ? 'S' : s === 'P' ? 'R' : 'P']}</small>
        <span class="dmg" title="Valeur estimée d'une victoire">≈${dmg}</span><kbd>${i + 1}</kbd></div></button>`;
    }).join('');

    $('#hand', st).innerHTML = p.hand.map((id, i) => {
      const why = cardBlockReason(this.g, this.me, i, this.sel.target);
      const picked = this.sel.card === i;
      return cardHTML(id, `${why ? 'blocked' : ''} ${picked ? 'picked' : ''}`, `data-hand="${i}" style="--i:${i};--n:${p.hand.length}" title="${why ? esc(why) : ''}"`);
    }).join('');

    const ultBtn = $<HTMLButtonElement>('#ultBtn', st);
    const h = HEROES[p.hero];
    ultBtn.innerHTML = `<b>${esc(h.ultName)}</b><small>${p.ult >= RULES.ultMax ? (this.sel.ult ? 'activé' : 'prêt') : p.ult + '%'}</small>`;
    ultBtn.disabled = p.ult < RULES.ultMax;
    ultBtn.classList.toggle('on', this.sel.ult);
    ultBtn.title = `${h.ultName} : ${h.ultText} (U)`;
    const lockBtn = $<HTMLButtonElement>('#lockBtn', st);
    lockBtn.disabled = !this.sel.sym || this.playerLocked;
    lockBtn.textContent = this.playerLocked ? 'Prêt !' : 'Valider';

    const t = this.sel.target;
    const tName = t.type === 'hero' ? 'héros adverse' : this.g.players[this.foe].units.find(u => u.uid === t.uid)?.name ?? 'héros';
    const card = this.sel.card !== undefined ? CARDS[p.hand[this.sel.card]] : null;
    const mine = [
      ...p.relics.map(r => `<span class="badge relic" title="${esc(CARDS[r].text)}">${esc(CARDS[r].name)}</span>`),
      p.trap ? `<span class="badge trap" title="Ton piège secret">Piège : ${SYM_NAME[p.trap]}</span>` : '',
    ].join('');
    $('#plan', st).innerHTML = `<h3>Ton plan <span class="mine">${mine}</span></h3>
      <p>Symbole : <b>${this.sel.sym ? SYM_NAME[this.sel.sym] : '—'}</b></p>
      <p>Cible : <b>${esc(tName)}</b> <small>(clique un ennemi)</small></p>
      <p>Carte : <b>${card ? esc(card.name) : 'aucune'}</b>${card?.needsSym ? ` → ${this.sel.trapSym ? SYM_NAME[this.sel.trapSym] : '<span class="need">choisis un symbole</span>'}` : ''}</p>
      ${this.sel.ult ? `<p class="ultp">Ultime : <b>${esc(h.ultName)}</b></p>` : ''}
`;
    if (!card?.needsSym) $('#trapPick', st).hidden = true;
  }

  private setSlot(id: string, sym: Sym | null, flipped: boolean, state = '') {
    const slot = $(id, this.stage);
    slot.className = `slot ${state} ${sym ? 'sym-' + sym : ''}`;
    $('.front', slot).innerHTML = sym ? `${SYM_ICON[sym]}<b>${SYM_NAME[sym]}</b>` : '';
    slot.classList.toggle('flipped', flipped);
  }

  private banner(text: string, cls: string, ms = 900) {
    const b = $('#banner', this.stage);
    b.className = `banner ${cls}`;
    b.textContent = text;
    void b.offsetWidth;
    b.classList.add('show');
    setTimeout(() => b.classList.remove('show'), ms);
  }

  private log(text: string, cls = '') {
    const list = $('#logList', this.stage);
    const row = document.createElement('p');
    row.className = cls;
    row.textContent = text;
    list.prepend(row);
    while (list.children.length > 40) list.lastChild!.remove();
  }

  // ---------------------------------------------------------------- flow

  private beginDecision() {
    this.phase = 'decide';
    this.playerLocked = false;
    this.sel = { target: { type: 'hero' }, ult: false };
    this.roundStart = performance.now();
    this.lastTick = -1;
    // Le bot décide tout de suite, mais « se verrouille » après un délai humain.
    this.botChoice = aiChoose(this.g, this.foe, this.diff, this.rng);
    this.botReadyAt = this.roundStart + 1500 + Math.random() * 5000;
    this.setSlot('#mySlot', null, false);
    this.setSlot('#foeSlot', null, false);
    $('#trapPick', this.stage).hidden = true;
    this.stage.classList.add('deciding');
    this.renderDecision();
  }

  private lock() {
    if (this.phase !== 'decide' || this.playerLocked) return;
    if (!this.sel.sym) { this.toast('Choisis un symbole'); return; }
    const p = this.g.players[this.me];
    if (this.sel.card !== undefined && CARDS[p.hand[this.sel.card]].needsSym && !this.sel.trapSym) {
      this.toast('Choisis le symbole à piéger'); $('#trapPick', this.stage).hidden = false; return;
    }
    this.playerLocked = true;
    sfx.lock();
    this.setSlot('#mySlot', null, false, 'locked');
    this.renderDecision();
    // Si le bot n'est pas encore prêt, il finit de réfléchir un court instant.
    this.botReadyAt = Math.min(this.botReadyAt, performance.now() + 700);
  }

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const el = this.elapsed();
    const mm = Math.floor(el / 60);
    const ss = Math.floor(el % 60).toString().padStart(2, '0');
    const clock = $('#clock', this.stage);
    clock.textContent = `Manche ${this.g.round} · ${mm}:${ss}`;
    const sd = $('#sd', this.stage);
    if (el >= TIMING.decisiveAt) { sd.textContent = 'Duel décisif : le prochain gagnant remporte la partie'; this.onHeat(1); }
    else if (el >= TIMING.suddenDeathAt) { sd.textContent = `Mort subite : dégâts ×${(1.5 + 0.1 * this.g.sdRounds).toFixed(1)}, soins ÷2`; this.onHeat(0.75); }
    else if (el >= TIMING.suddenDeathAt - 20) { sd.textContent = `Mort subite dans ${Math.ceil(TIMING.suddenDeathAt - el)} s`; this.onHeat(0.25); }
    else sd.textContent = '';

    if (this.phase !== 'decide') return;
    const left = TIMING.decision - (now - this.roundStart) / 1000;
    $('#timerBar', this.stage).style.width = `${Math.max(0, left / TIMING.decision) * 100}%`;
    $('#timerBar', this.stage).classList.toggle('hurry', left < 3);
    const sec = Math.ceil(left);
    if (left < 3.5 && sec !== this.lastTick && !this.playerLocked) { this.lastTick = sec; sfx.tick(); }
    const ready = now >= this.botReadyAt;
    const badge = this.stage.querySelector('.badge.ready');
    if (badge && ready !== badge.classList.contains('on')) {
      badge.classList.toggle('on', ready);
      if (ready) this.setSlot('#foeSlot', null, false, 'locked');
    }
    if (left <= 0 && !this.playerLocked) {
      if (!this.sel.sym) {
        this.sel.sym = SYMS[Math.floor(Math.random() * 3)];
        this.log('Temps écoulé : symbole tiré au hasard.', 'warn');
      }
      const p = this.g.players[this.me];
      if (this.sel.card !== undefined && CARDS[p.hand[this.sel.card]].needsSym && !this.sel.trapSym) this.sel.trapSym = this.sel.sym;
      this.playerLocked = true;
      this.botReadyAt = Math.min(this.botReadyAt, now);
    }
    if (this.playerLocked && now >= this.botReadyAt) void this.resolve();
  };

  private async resolve() {
    this.phase = 'resolve';
    this.stage.classList.remove('deciding');
    $('#trapPick', this.stage).hidden = true;
    const mine: Choice = { sym: this.sel.sym!, target: this.sel.target, card: this.sel.card, trapSym: this.sel.trapSym, ult: this.sel.ult };
    const choices: [Choice, Choice] = this.me === 0 ? [mine, this.botChoice!] : [this.botChoice!, mine];
    this.stats.syms[mine.sym]++;
    const steps = resolveRound(this.g, choices, this.elapsed());
    $('#hand', this.stage).querySelectorAll('.picked').forEach(c => c.classList.add('played'));
    await this.play(steps);
    if (this.g.winner !== null) return this.finish();
    await wait(450);
    startRound(this.g);
    this.log(`Manche ${this.g.round}.`, 'sys');
    this.beginDecision();
  }

  private targetEl(side: Side, t: Target): Element | null {
    const isMe = side === this.me;
    if (t.type === 'hero') return $(isMe ? '#myHero' : '#foeHero', this.stage);
    return this.stage.querySelector(`${isMe ? '#myUnits' : '#foeUnits'} [data-uid="${t.uid}"]`);
  }

  private who(side: Side) { return side === this.me ? 'Toi' : 'Bot'; }

  private async play(steps: Step[]) {
    for (const { ev, snap } of steps) {
      switch (ev.t) {
        case 'reveal': {
          const [a, b] = [ev.syms[this.me], ev.syms[this.foe]];
          this.setSlot('#mySlot', a, true);
          this.setSlot('#foeSlot', b, true);
          sfx.reveal();
          this.fx.shake(6);
          this.log(`Toi : ${SYM_NAME[a]} · Bot : ${SYM_NAME[b]}`);
          this.renderBoard(snap);
          await wait(750);
          break;
        }
        case 'card': {
          const d = CARDS[ev.cardId];
          this.showPlayedCard(ev.side, ev.cardId);
          this.log(`${this.who(ev.side)} joue ${d.name}.`, ev.side === this.me ? 'me' : 'foe');
          this.renderBoard(snap);
          await wait(650);
          break;
        }
        case 'trap': {
          this.banner('Embuscade !', 'trap', 800);
          sfx.trap();
          this.log(`Embuscade sur ${SYM_NAME[ev.sym]} déclenchée par ${ev.side === this.me ? 'toi' : 'le bot'} !`, 'warn');
          await wait(500);
          break;
        }
        case 'ult': {
          const h = HEROES[ev.hero];
          this.banner(h.ultName, `ult ${ev.side === this.me ? 'me' : 'foe'}`, 1100);
          sfx.ult();
          this.fx.shake(18);
          const c = this.fx.center($(ev.side === this.me ? '#myHero' : '#foeHero', this.stage));
          this.fx.burst(c.x, c.y, SYM_COLOR[h.sym], 60, 10);
          this.log(`${this.who(ev.side)} déclenche ${h.ultName} !`, 'warn');
          await wait(900);
          break;
        }
        case 'duel': {
          const w = ev.winner;
          if (w === null) {
            this.banner('Égalité', 'tie');
            sfx.tie();
            this.setSlot('#mySlot', snap[this.me].history.at(-1)!, true, 'tie');
            this.setSlot('#foeSlot', snap[this.foe].history.at(-1)!, true, 'tie');
            this.stats.ties++;
          } else {
            const iWin = w === this.me;
            this.banner(ev.feint !== undefined ? (iWin ? 'Feinte gagnante' : 'Feinte adverse') : iWin ? 'Duel gagné' : 'Duel perdu', iWin ? 'win' : 'lose');
            iWin ? sfx.win() : sfx.lose();
            this.setSlot('#mySlot', snap[this.me].history.at(-1)!, true, iWin ? 'winner' : 'loser');
            this.setSlot('#foeSlot', snap[this.foe].history.at(-1)!, true, iWin ? 'loser' : 'winner');
            const c = this.fx.center($(iWin ? '#mySlot' : '#foeSlot', this.stage));
            this.fx.burst(c.x, c.y, SYM_COLOR[snap[w].history.at(-1)!], 40, 9);
            iWin ? this.stats.wins++ : this.stats.losses++;
          }
          await wait(700);
          break;
        }
        case 'damage': {
          const el = this.targetEl(ev.side, ev.target);
          if (el) {
            const c = this.fx.center(el);
            this.fx.float(c.x, c.y - 20, `-${ev.amount}`, ev.amount >= 8 ? 'dmg big' : 'dmg');
            this.fx.burst(c.x, c.y, ev.side === this.me ? '#ff4d6d' : '#ffd166', 10 + ev.amount * 3, 4 + ev.amount * 0.6);
            this.fx.shake(Math.min(26, 4 + ev.amount * 2));
            el.classList.remove('hit'); void (el as HTMLElement).offsetWidth; el.classList.add('hit');
          }
          sfx.hit(ev.amount >= 7);
          if (ev.side === this.foe) this.stats.dealt += ev.amount;
          const tn = ev.target.type === 'hero' ? (ev.side === this.me ? 'à ton héros' : 'au héros adverse') : ev.side === this.me ? 'à ton unité' : 'à une unité adverse';
          this.log(`${ev.source} : ${ev.amount} dégâts ${tn}.`, ev.side === this.me ? 'foe' : 'me');
          await wait(120);
          this.renderBoard(snap);
          await wait(330);
          break;
        }
        case 'heal': {
          const el = this.targetEl(ev.side, ev.target);
          if (el) { const c = this.fx.center(el); this.fx.float(c.x, c.y - 20, `+${ev.amount}`, 'heal'); this.fx.burst(c.x, c.y, '#41e08a', 14, 3); }
          sfx.heal();
          this.log(`${ev.source} : +${ev.amount} PV (${this.who(ev.side).toLowerCase()}).`, ev.side === this.me ? 'me' : 'foe');
          this.renderBoard(snap);
          await wait(380);
          break;
        }
        case 'summon': {
          this.renderBoard(snap);
          const el = this.stage.querySelector(`[data-uid="${ev.uid}"]`);
          el?.classList.add('summoned');
          sfx.summon();
          await wait(350);
          break;
        }
        case 'death': {
          const el = this.stage.querySelector(`[data-uid="${ev.uid}"]`);
          if (el) { const c = this.fx.center(el); this.fx.burst(c.x, c.y, '#ffffff', 40, 8); el.classList.add('dying'); }
          sfx.hit(true);
          await wait(380);
          this.renderBoard(snap);
          break;
        }
        case 'info':
          if (ev.text !== 'Fin de partie') { this.banner(ev.text, 'info', 800); this.log(ev.text, 'warn'); await wait(600); }
          break;
      }
    }
    this.renderBoard(this.g.players);
  }

  private showPlayedCard(side: Side, id: string) {
    const wrap = document.createElement('div');
    wrap.className = `played-card ${side === this.me ? 'me' : 'foe'}`;
    wrap.innerHTML = cardHTML(id);
    this.stage.appendChild(wrap);
    sfx.summon();
    setTimeout(() => wrap.remove(), 1300);
  }

  private finish() {
    this.phase = 'over';
    cancelAnimationFrame(this.raf);
    this.onHeat(0);
    removeEventListener('keydown', this.keyHandler);
    this.onEnd({
      winner: this.g.winner!, hero: this.hero, foe: this.foeHero, rounds: this.g.round,
      seconds: Math.round(this.elapsed()), stats: this.stats,
    });
  }
}

