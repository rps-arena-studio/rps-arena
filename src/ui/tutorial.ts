// Tutoriel : un combat entièrement scripté contre un bot.
// À chaque étape le temps est figé, l'écran est grisé sauf l'élément visé, et une bulle explique
// quoi faire. On passe à l'étape suivante seulement quand l'action demandée est faite.
import type { Choice, GameState, HeroId, Sym, Target } from '../engine/types';

/** Ce que voit une étape pour savoir si l'action demandée est faite. */
export interface TutoCtx {
  sym?: Sym;
  target: Target;
  /** Carte posée dans la zone de carte (id), unité posée (id), symbole piégé, ultime armé. */
  card?: string;
  unit?: string;
  trapSym?: Sym;
  ult: boolean;
}

export interface TutoStep {
  /** Texte de la bulle (HTML simple : <b> autorisé). */
  text: string;
  /** Éléments mis en lumière (sélecteurs dans la scène). */
  at?: string[];
  /** Action attendue : tant qu'elle n'est pas faite, pas de bouton « Suivant ». */
  done?: (c: TutoCtx) => boolean;
  /** Éléments cliquables / déplaçables pendant l'étape (par défaut : ceux mis en lumière). */
  allow?: string[];
  /** Libellé du bouton (étapes sans action). */
  next?: string;
}

export interface TutoRound {
  /** Réglages de l'état au début de la manche (énergie, jauge…), pour que le script tombe juste. */
  setup?: (g: GameState) => void;
  bot: (g: GameState) => Choice;
  steps: TutoStep[];
}

export interface TutoScript {
  hero: HeroId;
  foe: HeroId;
  /** Main et deck de départ, dans l'ordre de pioche. */
  hands: [string[], string[]];
  decks: [string[], string[]];
  rounds: TutoRound[];
  outro: TutoStep[];
}

const idx = (g: GameState, side: 0 | 1, id: string) => g.players[side].hand.indexOf(id);
const HAND = (id: string) => `#hand [data-card="${id}"]`;
const SLOTS = '#myUnits .unit.empty[data-slot]';

/** Colosse (Pierre) contre Assassin (Ciseaux), 4 manches, victoire par KO. */
export const TUTORIAL: TutoScript = {
  hero: 'colosse',
  foe: 'assassin',
  hands: [['sentinelle', 'eclair', 'golem'], ['dryade', 'bouclier', 'faucheur']],
  decks: [['embuscade', 'bouclier', 'charge', 'feinte', 'dryade'], ['eclair', 'feinte', 'dague', 'sentinelle', 'golem']],
  rounds: [
    {
      setup: g => { g.players[0].energy = 2; },
      bot: g => ({ sym: 'S', target: { type: 'hero' }, unit: idx(g, 1, 'dryade'), slot: 1 }),
      steps: [
        { text: 'Bienvenue dans l’arène ! Pendant ce tutoriel, <b>le temps est figé</b> : prends le temps de lire.', next: 'C’est parti' },
        { text: 'Voici <b>ton héros, le Colosse</b>. Il a 22 PV. Son symbole est <b>Pierre</b> : il inflige +2 dégâts quand il gagne avec.', at: ['#myHero'] },
        { text: 'En face, <b>l’Assassin</b>, joué par le bot. Fais tomber ses PV à 0 pour gagner.', at: ['#foeHero'] },
        { text: 'Le cœur du jeu : <b>Pierre bat Ciseaux, Ciseaux bat Feuille, Feuille bat Pierre</b>. Chaque manche, vous choisissez un symbole en secret. Le gagnant du duel inflige 5 dégâts.', at: ['#syms'] },
        { text: 'L’Assassin aime les Ciseaux. <b>Choisis Pierre.</b>', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'Ton symbole apparaît dans l’arène. Le bot ne le verra qu’à la révélation, et tu peux changer d’avis jusqu’à la fin du chrono.', at: ['#mySlot'] },
        { text: 'Voici ton <b>énergie</b> : 2 éclairs. Elle remonte de 1 à chaque manche (5 au maximum). Le chiffre en haut à gauche d’une carte est son coût.', at: ['#myHero .energy'] },
        { text: '<b>Glisse la Sentinelle sur un emplacement</b> de ton plateau. Elle coûte 2, tu as 2 d’énergie.', at: [HAND('sentinelle'), SLOTS], done: c => c.unit === 'sentinelle' },
        { text: 'Une unité par manche, 3 au maximum sur le plateau. La Sentinelle a <b>Garde</b> : quand tu perds un duel, c’est elle qui encaisse à la place de ton héros.', at: ['#myUnits'] },
        { text: 'Une manche dure <b>12 secondes</b> : 9 pour choisir, puis 3 de révélation où tout se résout. Lance la manche et regarde !', at: ['#rt'], next: 'Lancer la manche' },
      ],
    },
    {
      setup: g => { g.players[0].energy = 4; },
      bot: () => ({ sym: 'P', target: { type: 'hero' } }),
      steps: [
        { text: '<b>Gagné !</b> Pierre bat Ciseaux : 5 dégâts, +2 car Pierre est le symbole du Colosse.', at: ['#foeHero'] },
        { text: 'Le bot a posé une <b>Dryade</b>. Tu peux viser une unité au lieu du héros : <b>clique sur la Dryade</b>.', at: ['#foeUnits [data-uid]'], done: c => c.target.type === 'unit' },
        { text: 'Tu as maintenant <b>4 d’énergie</b>. <b>Glisse le Golem</b> (3) sur un emplacement libre.', at: [HAND('golem'), SLOTS], done: c => c.unit === 'golem' },
        { text: 'En plus de l’unité, tu peux jouer <b>une autre carte</b> si l’énergie suffit : 3 + 1 = 4. <b>Glisse l’Éclair</b> dans la zone de carte.', at: [HAND('eclair'), '#myPlay'], done: c => c.card === 'eclair' },
        { text: 'L’Éclair fera 2 dégâts à ta cible, la Dryade, quel que soit le duel. Maintenant, <b>choisis Pierre</b> pour profiter du Golem.', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'Prêt ? Le bot a vu que tu aimes Pierre…', next: 'Lancer la manche' },
      ],
    },
    {
      setup: g => { g.players[0].energy = 2; },
      bot: () => ({ sym: 'S', target: { type: 'hero' } }),
      steps: [
        { text: '<b>Perdu</b> : le bot a lu ton jeu et joué Feuille. Heureusement, ta <b>Sentinelle a encaissé à ta place</b>, puis elle est tombée.', at: ['#myUnits'] },
        { text: 'Sa Dryade l’a soigné : c’est sa <b>Résonance</b>, un bonus quand on gagne avec le symbole de l’unité. Ton Golem donne +2 dégâts quand tu gagnes avec Pierre.', at: ['#foeUnits', '#myUnits'] },
        { text: 'Les <b>derniers coups</b> de chacun sont publics. Lire les habitudes de l’adversaire (et varier les tiennes), c’est tout le jeu.', at: ['#foeHero .hist', '#myHero .hist'] },
        { text: 'Un <b>piège</b> se pose en secret sur un symbole. <b>Glisse l’Embuscade</b> dans la zone de carte.', at: [HAND('embuscade'), '#myPlay'], done: c => c.card === 'embuscade' },
        { text: 'Choisis le symbole piégé : <b>Ciseaux</b>. Si le bot joue Ciseaux, cette manche ou plus tard, il subit 3 dégâts.', at: ['#trapPick [data-trap="S"]'], done: c => c.trapSym === 'S' },
        { text: 'Et pour le duel, <b>choisis Pierre</b>.', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'Ta cible est revenue sur le héros adverse : elle se remet à zéro à chaque manche.', at: ['#foeHero'], next: 'Lancer la manche' },
      ],
    },
    {
      setup: g => { g.players[0].energy = 3; g.players[0].ult = 100; },
      bot: () => ({ sym: 'S', target: { type: 'hero' } }),
      steps: [
        { text: '<b>Gagné</b> : le bot a joué Ciseaux, ton Embuscade l’a touché et ton Golem a ajouté +2 dégâts ! Un piège mal lu, lui, reste posé jusqu’à ce qu’il se déclenche.', at: ['#foeHero'] },
        { text: 'Chaque duel remplit ta <b>jauge d’ultime</b>. Pour le tuto, on l’a remplie d’un coup. <b>Clique dessus</b> pour lancer Séisme : 3 dégâts à toutes les unités adverses et 2 au héros.', at: ['#ultBtn'], done: c => c.ult },
        { text: 'Le chrono de la partie : <b>3:00</b>. Les 3 dernières manches sont en <b>mort subite</b> (dégâts ×1,5). Sans KO, le héros qui a le plus de PV gagne.', at: ['#time'] },
        { text: 'Finis-le : <b>choisis Pierre</b> !', at: ['#syms [data-sym="R"]'], done: c => c.sym === 'R' },
        { text: 'Tout est prêt.', next: 'Lancer la manche' },
      ],
    },
  ],
  outro: [
    { text: '<b>KO !</b> Ton ultime et ton duel ont fait tomber l’Assassin.', next: 'Suivant' },
    { text: 'En vraie partie, tu pourras aussi <b>remplacer des cartes de ta main de départ</b>, et le bot ne te fera pas de cadeau. Lis-le, surprends-le, et bonne chance !', next: 'Terminer' },
  ],
};

/** La bulle, le voile grisé et le filtre des clics. */
export class Coach {
  private dim: SVGSVGElement;
  private bubble: HTMLDivElement;
  private step: TutoStep | null = null;
  private resolveStep: (() => void) | null = null;
  private raf = 0;
  private n = 0;
  private total = 0;

  constructor(private stage: HTMLElement, private ctx: () => TutoCtx) {
    this.dim = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.dim.setAttribute('class', 'tuto-dim');
    this.dim.setAttribute('viewBox', '0 0 1280 720');
    this.bubble = document.createElement('div');
    this.bubble.className = 'tuto-bubble';
    this.hide();
    stage.append(this.dim, this.bubble);
    // Filtre : pendant une étape, seuls les éléments autorisés réagissent (et la bulle, et « Quitter »).
    for (const type of ['click', 'dragstart', 'drop', 'pointerdown'] as const) {
      stage.addEventListener(type, e => {
        if (!this.step) return;
        const t = e.target as HTMLElement;
        if (t.closest('.tuto-bubble, #forfeitBtn, #gameSetBtn') || this.allowed().some(s => t.closest(s))) return;
        e.stopPropagation();
        e.preventDefault();
      }, true);
    }
    this.bubble.addEventListener('click', e => {
      if ((e.target as HTMLElement).closest('[data-tnext]')) this.finishStep();
    });
  }

  private allowed() { return this.step?.allow ?? (this.step?.done ? this.step.at ?? [] : []); }

  /** Joue une suite d'étapes ; la promesse se résout quand la dernière est faite. */
  async run(steps: TutoStep[]) {
    this.total = steps.length;
    for (this.n = 0; this.n < steps.length; this.n++) {
      if (!this.stage.isConnected) return;
      await new Promise<void>(res => { this.resolveStep = res; this.show(steps[this.n]); });
    }
    this.hide();
  }

  /** À appeler après chaque changement du choix du joueur. */
  check() {
    if (this.step?.done?.(this.ctx())) this.finishStep();
  }

  private finishStep() {
    const r = this.resolveStep;
    this.step = null;
    this.resolveStep = null;
    r?.();
  }

  private show(step: TutoStep) {
    this.step = step;
    const action = !!step.done;
    this.bubble.innerHTML = `<div class="tuto-n">Tutoriel · ${this.n + 1} / ${this.total}</div>
      <p>${step.text}</p>
      ${action ? '<div class="tuto-do">À toi de jouer</div>' : `<button class="btn play" data-tnext>${step.next ?? 'Suivant'}</button>`}`;
    this.bubble.hidden = false;
    this.dim.style.display = '';
    cancelAnimationFrame(this.raf);
    this.place();
    // Une action déjà faite (le joueur avait anticipé) valide l'étape tout de suite.
    queueMicrotask(() => this.check());
  }

  hide() {
    this.step = null;
    cancelAnimationFrame(this.raf);
    this.bubble.hidden = true;
    this.dim.style.display = 'none';
  }

  destroy() {
    this.hide();
    this.resolveStep = null;
    this.dim.remove();
    this.bubble.remove();
  }

  /** Recalcule les trous du voile et la place de la bulle à chaque image (le plateau se redessine). */
  private place = () => {
    const step = this.step;
    if (!step) return;
    this.raf = requestAnimationFrame(this.place);
    const sr = this.stage.getBoundingClientRect();
    const k = sr.width / 1280 || 1;
    const rects: { x: number; y: number; w: number; h: number }[] = [];
    for (const sel of step.at ?? []) {
      this.stage.querySelectorAll<HTMLElement>(sel).forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 && r.height === 0) return;
        const pad = 6;
        rects.push({ x: (r.left - sr.left) / k - pad, y: (r.top - sr.top) / k - pad, w: r.width / k + pad * 2, h: r.height / k + pad * 2 });
      });
    }
    const holes = rects.map(r => `M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`).join('');
    this.dim.innerHTML = `<path fill-rule="evenodd" d="M0 0H1280V720H0Z${holes}"/>${rects.map(r => `<rect class="tuto-ring" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}"/>`).join('')}`;

    const bw = 360, bh = this.bubble.offsetHeight || 140;
    let x = 640 - bw / 2, y = 360 - bh / 2;
    if (rects.length) {
      const x0 = Math.min(...rects.map(r => r.x)), y0 = Math.min(...rects.map(r => r.y));
      const x1 = Math.max(...rects.map(r => r.x + r.w)), y1 = Math.max(...rects.map(r => r.y + r.h));
      const cx = (x0 + x1) / 2;
      if (y1 - y0 > 420) { // zone très haute : bulle à côté
        x = x1 + 16 + bw < 1270 ? x1 + 16 : x0 - 16 - bw;
        y = (y0 + y1) / 2 - bh / 2;
      } else {
        x = cx - bw / 2;
        y = (y0 + y1) / 2 > 360 ? y0 - bh - 16 : y1 + 16;
        if (y < 10 || y + bh > 710) { // pas la place en hauteur : à côté
          x = x1 + 16 + bw < 1270 ? x1 + 16 : x0 - 16 - bw;
          y = (y0 + y1) / 2 - bh / 2;
        }
      }
    }
    x = Math.max(10, Math.min(1270 - bw, x));
    y = Math.max(10, Math.min(710 - bh, y));
    this.bubble.style.left = `${x}px`;
    this.bubble.style.top = `${y}px`;
  };
}
