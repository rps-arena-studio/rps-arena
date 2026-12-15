import { CARDS, HEROES } from './data';
import { shuffle } from './rng';
import {
  BEATS, MATCH_SECONDS, ROUND_SECONDS, RULES, SYM_NAME, TIMING, other,
  type Choice, type GameEvent, type GameState, type HeroId, type PlayerState,
  type Side, type Step, type Target, type Unit,
} from './types';

/**
 * Vérifie un deck construit par un joueur. Renvoie la liste des problèmes (vide = deck valide).
 * Le serveur en ligne devra refuser tout deck invalide.
 */
export function deckProblems(hero: HeroId, deck: readonly string[]): string[] {
  const out: string[] = [];
  if (deck.length !== RULES.deckSize) out.push(`Le deck doit contenir ${RULES.deckSize} cartes (${deck.length} actuellement).`);
  const count = new Map<string, number>();
  for (const id of deck) count.set(id, (count.get(id) ?? 0) + 1);
  for (const [id, n] of count) {
    const c = CARDS[id];
    if (!c) { out.push(`Carte inconnue : ${id}.`); continue; }
    if (c.hero && c.hero !== hero) out.push(`${c.name} est réservée à ${HEROES[c.hero].name}.`);
    if (n > RULES.maxCopies) out.push(`${c.name} : ${RULES.maxCopies} exemplaires maximum.`);
  }
  return out;
}

function makePlayer(hero: HeroId, rngState: { seed: number }, custom?: readonly string[]): PlayerState {
  const def = HEROES[hero];
  const list = custom && deckProblems(hero, custom).length === 0 ? custom : def.deck;
  const deck = shuffle([...list], rngState);
  return {
    hero, hp: def.hp, maxHp: def.hp, energy: RULES.startEnergy, ult: 0,
    deck: deck.slice(RULES.startHand), hand: deck.slice(0, RULES.startHand),
    units: [], relics: [], trap: null, history: [], streak: 0, discard: [], mulliganDone: false,
  };
}

/** `decks` : decks construits (facultatif). Un deck absent ou invalide est remplacé par celui du héros. */
export function newGame(heroes: [HeroId, HeroId], seed = Date.now() >>> 0, decks: [(readonly string[])?, (readonly string[])?] = []): GameState {
  const rng = { seed };
  const p0 = makePlayer(heroes[0], rng, decks[0]);
  const p1 = makePlayer(heroes[1], rng, decks[1]);
  return { round: 1, players: [p0, p1], winner: null, nextUid: 1, seed: rng.seed, sdRounds: 0 };
}

/**
 * Mulligan, avant la 1re manche : les cartes de la main aux index `replace` sont remplacées
 * par de nouvelles cartes du deck, puis remélangées dans le deck (on ne peut pas les repiocher
 * tout de suite). Une seule fois par joueur ; renvoie les index réellement remplacés.
 */
export function mulligan(g: GameState, side: Side, replace: number[]): number[] {
  const p = g.players[side];
  if (p.mulliganDone || g.round !== 1 || p.history.length > 0) return [];
  p.mulliganDone = true;
  const idx = [...new Set(replace)].filter(i => Number.isInteger(i) && i >= 0 && i < p.hand.length)
    .slice(0, p.deck.length).sort((a, b) => a - b);
  if (idx.length === 0) return [];
  const back = idx.map(i => p.hand[i]);
  for (const i of idx) p.hand[i] = p.deck.shift()!;
  const rng = { seed: g.seed };
  p.deck = shuffle([...p.deck, ...back], rng);
  g.seed = rng.seed;
  return idx;
}

/** Début de manche (à partir de la 2e) : pioche, énergie, régénération. */
export function startRound(g: GameState): void {
  g.round++;
  for (const p of g.players) {
    if (p.deck.length === 0 && p.discard.length > 0) {
      // Deck vide : les sorts et pièges joués sont remélangés (graine de la partie, donc déterministe).
      const rng = { seed: g.seed };
      p.deck = shuffle(p.discard, rng);
      p.discard = [];
      g.seed = rng.seed;
    }
    if (p.deck.length > 0 && p.hand.length < RULES.maxHand) p.hand.push(p.deck.shift()!);
    p.energy = Math.min(RULES.maxEnergy, p.energy + 1);
    if (p.relics.includes('bosquet')) for (const u of p.units) u.hp = Math.min(u.maxHp, u.hp + 1);
  }
}

/** Pourquoi une carte n'est pas jouable (null si elle l'est). */
export function cardBlockReason(g: GameState, side: Side, handIdx: number, target: Target): string | null {
  const p = g.players[side];
  const id = p.hand[handIdx];
  if (!id) return 'Carte absente';
  const def = CARDS[id];
  if (def.cost > p.energy) return 'Pas assez d’énergie';
  if (def.kind === 'unit' && p.units.length >= RULES.maxUnits) return 'Plateau plein (3 unités)';
  if (def.needsUnitTarget) {
    if (target.type !== 'unit') return 'Cible une unité adverse';
    if (!g.players[other(side)].units.some(u => u.uid === target.uid)) return 'Cible invalide';
  }
  if (def.kind === 'relic' && p.relics.includes(id)) return 'Relique déjà active';
  return null;
}

/**
 * Valide un choix. Par manche : au plus une unité et au plus une autre carte (sort, piège ou relique),
 * avec un coût total dans la limite de l'énergie. Une unité passée dans `card` est rangée dans `unit`.
 */
export function sanitizeChoice(g: GameState, side: Side, c: Choice): Choice {
  const out: Choice = { sym: c.sym, target: c.target };
  const p = g.players[side];
  const foe = g.players[other(side)];
  if (out.target.type === 'unit') {
    const uid = out.target.uid;
    if (!foe.units.some(u => u.uid === uid)) out.target = { type: 'hero' };
  }
  const isUnit = (i?: number) => i !== undefined && CARDS[p.hand[i]]?.kind === 'unit';
  let unit = c.unit, card = c.card;
  if (isUnit(card) && unit === undefined) { unit = card; card = undefined; }
  if (unit !== undefined && isUnit(unit) && cardBlockReason(g, side, unit, out.target) === null) {
    out.unit = unit;
    out.slot = freeSlot(p, c.slot);
  }
  if (card !== undefined && card !== out.unit && !isUnit(card) && cardBlockReason(g, side, card, out.target) === null) {
    const spent = out.unit !== undefined ? CARDS[p.hand[out.unit]].cost : 0;
    if (spent + CARDS[p.hand[card]].cost <= p.energy) {
      out.card = card;
      if (CARDS[p.hand[card]].needsSym) out.trapSym = c.trapSym ?? c.sym;
    }
  }
  if (c.ult && p.ult >= RULES.ultMax) out.ult = true;
  return out;
}

/** L'emplacement voulu s'il est libre, sinon le premier libre (ou -1 si le plateau est plein). */
export function freeSlot(p: PlayerState, want?: number): number {
  const taken = new Set(p.units.map(u => u.slot));
  if (want !== undefined && want >= 0 && want < RULES.maxUnits && !taken.has(want)) return want;
  for (let i = 0; i < RULES.maxUnits; i++) if (!taken.has(i)) return i;
  return -1;
}

interface RoundFlags { shield: number; feint: boolean; charge: number; ronces: boolean; exec: boolean }

/** La manche `round` (à partir de 1) se joue-t-elle en mort subite ? */
export function isSuddenDeath(round: number): boolean {
  return round > TIMING.rounds - TIMING.suddenDeathRounds;
}

/** Secondes restantes au décompte de la partie, `into` secondes après le début de la manche `round`. */
export function timeLeft(round: number, into = 0): number {
  return Math.max(0, MATCH_SECONDS - (round - 1) * ROUND_SECONDS - into);
}

/**
 * Résout une manche. La mort subite et la fin du chrono dépendent seulement de `g.round`.
 * Mute l'état et renvoie la liste des étapes à animer.
 */
export function resolveRound(g: GameState, rawChoices: [Choice, Choice]): Step[] {
  const steps: Step[] = [];
  const P = g.players;
  const choices: [Choice, Choice] = [sanitizeChoice(g, 0, rawChoices[0]), sanitizeChoice(g, 1, rawChoices[1])];
  const emit = (ev: GameEvent) => steps.push({ ev, snap: structuredClone(P) as [PlayerState, PlayerState] });

  const sudden = isSuddenDeath(g.round);
  const dmgMult = sudden ? 1.5 + 0.1 * g.sdRounds : 1;
  const healMult = sudden ? 0.5 : 1;
  if (sudden) g.sdRounds++;

  const flags: [RoundFlags, RoundFlags] = [0, 1].map(() => ({
    shield: 0, feint: false, charge: 0, ronces: false, exec: false,
  })) as [RoundFlags, RoundFlags];

  const findUnit = (side: Side, uid: number) => P[side].units.find(u => u.uid === uid);

  const heal = (side: Side, amount: number, source: string) => {
    const p = P[side];
    const a = Math.min(p.maxHp - p.hp, Math.round(amount * healMult));
    if (a <= 0) return;
    p.hp += a;
    emit({ t: 'heal', side, target: { type: 'hero' }, amount: a, source });
  };

  /** Inflige des dégâts au côté `side`. Pas de Garde ni réduction ici : c'est l'appelant qui décide. */
  const hit = (side: Side, target: Target, amount: number, source: string, scale = true) => {
    let a = Math.max(0, Math.round(scale ? amount * dmgMult : amount));
    if (target.type === 'hero') {
      if (P[side].relics.includes('carapace')) a = Math.max(0, a - 1);
      P[side].hp -= a;
      emit({ t: 'damage', side, target, amount: a, source });
    } else {
      const u = findUnit(side, target.uid);
      if (!u) return;
      u.hp -= a;
      emit({ t: 'damage', side, target, amount: a, source });
    }
  };

  const summon = (side: Side, cardId: string, want?: number) => {
    const def = CARDS[cardId];
    const slot = freeSlot(P[side], want);
    if (!def.unit || slot < 0) return;
    const u: Unit = {
      uid: g.nextUid++, defId: def.id, name: def.name, sym: def.unit.sym,
      hp: def.unit.hp, maxHp: def.unit.hp, ability: def.unit.ability, slot,
    };
    P[side].units.push(u);
    P[side].units.sort((a, b) => a.slot - b.slot);
    emit({ t: 'summon', side, uid: u.uid });
  };

  const cleanupDeaths = () => {
    for (const s of [0, 1] as Side[]) {
      const dead = P[s].units.filter(u => u.hp <= 0);
      for (const u of dead) {
        P[s].units = P[s].units.filter(x => x.uid !== u.uid);
        const killer = P[other(s)];
        killer.ult = Math.min(RULES.ultMax, killer.ult + RULES.ultKill);
        emit({ t: 'death', side: s, uid: u.uid });
      }
    }
  };

  // 1. Paiement et retrait des cartes (avant tout effet, pour que l'état soit cohérent).
  // Par joueur : l'unité posée (d'abord) puis l'autre carte, dans l'ordre de résolution.
  const played: [string[], string[]] = [[], []];
  for (const s of [0, 1] as Side[]) {
    const c = choices[s];
    const p = P[s];
    const idx = [c.unit, c.card].filter((i): i is number => i !== undefined);
    for (const i of idx) played[s].push(p.hand[i]);
    for (const i of [...idx].sort((a, b) => b - a)) p.hand.splice(i, 1);
    for (const id of played[s]) {
      p.energy -= CARDS[id].cost;
      if (CARDS[id].kind === 'spell' || CARDS[id].kind === 'trap') p.discard.push(id);
    }
    if (c.ult) p.ult = 0;
    p.history.push(c.sym);
  }

  // 2. Révélation.
  emit({ t: 'reveal', syms: [choices[0].sym, choices[1].sym] });

  // 3. Pièges posés lors des manches précédentes.
  for (const s of [0, 1] as Side[]) {
    const trap = P[s].trap;
    if (trap && choices[other(s)].sym === trap) {
      P[s].trap = null;
      emit({ t: 'trap', side: s, sym: trap });
      hit(other(s), { type: 'hero' }, 3, 'Embuscade');
    }
  }

  // 4. Cartes jouées.
  for (const s of [0, 1] as Side[]) for (const id of played[s]) {
    const def = CARDS[id];
    const c = choices[s];
    emit({ t: 'card', side: s, cardId: id });
    if (def.kind === 'unit') summon(s, id, c.slot);
    else if (def.kind === 'relic') P[s].relics.push(id);
    else if (id === 'embuscade') {
      // Le piège posé cette manche se déclenche aussi tout de suite si la lecture était juste.
      const sym = c.trapSym ?? c.sym;
      if (choices[other(s)].sym === sym) {
        emit({ t: 'trap', side: s, sym });
        hit(other(s), { type: 'hero' }, 3, 'Embuscade');
      } else P[s].trap = sym;
    } else if (id === 'eclair') hit(other(s), c.target, 2, 'Éclair');
    else if (id === 'dague') hit(other(s), c.target, 3, 'Dague');
    else if (id === 'bouclier') flags[s].shield += 3;
    else if (id === 'feinte') flags[s].feint = true;
    else if (id === 'charge') flags[s].charge += 4;
    else if (id === 'ronces') flags[s].ronces = true;
  }

  // 5. Ultimes.
  for (const s of [0, 1] as Side[]) {
    if (!choices[s].ult) continue;
    const hero = P[s].hero;
    emit({ t: 'ult', side: s, hero });
    if (hero === 'colosse') {
      for (const u of [...P[other(s)].units]) hit(other(s), { type: 'unit', uid: u.uid }, 3, 'Séisme');
      hit(other(s), { type: 'hero' }, 2, 'Séisme');
    } else if (hero === 'assassin') flags[s].exec = true;
    else if (hero === 'druide') {
      heal(s, 8, 'Floraison');
      summon(s, 'dryade');
    }
  }
  cleanupDeaths();

  // 6. Duel.
  const [a, b] = [choices[0].sym, choices[1].sym];
  let winner: Side | null = a === b ? null : BEATS[a] === b ? 0 : 1;
  let feint: Side | undefined;
  if (winner === null && flags[0].feint !== flags[1].feint) {
    winner = flags[0].feint ? 0 : 1;
    feint = winner;
  }
  emit({ t: 'duel', winner, feint });

  if (winner !== null) {
    const w = winner;
    const l = other(w);
    const pw = P[w];
    const wsym = choices[w].sym;
    const hdef = HEROES[pw.hero];
    let dmg = RULES.baseDamage;
    if (hdef.sym === wsym) dmg += RULES.affinityBonus;
    const golems = pw.units.filter(u => u.ability === 'golem' && wsym === 'R').length;
    dmg += 2 * golems;
    if (pw.hero === 'assassin') dmg += Math.min(3, pw.streak);
    dmg += flags[w].charge;
    if (flags[w].exec) dmg *= 2;

    let target = choices[w].target;
    if (target.type === 'unit' && !findUnit(l, target.uid)) target = { type: 'hero' };
    if (target.type === 'hero' && !flags[w].exec) {
      const guard = P[l].units.find(u => u.ability === 'sentinelle');
      if (guard) {
        target = { type: 'unit', uid: guard.uid };
        emit({ t: 'info', side: l, text: 'La Sentinelle intercepte !' });
      }
    }
    if (target.type === 'hero' && !flags[w].exec) dmg = Math.max(0, dmg - flags[l].shield / dmgMult);
    const victim = target.type === 'unit' ? findUnit(l, target.uid) : undefined;
    hit(l, target, dmg, `Duel (${SYM_NAME[wsym]})`);

    // Écrasement (passif du Colosse) : le surplus d'une victoire avec Pierre qui tue une unité
    // passe au héros adverse. La Garde ne s'applique pas une 2e fois, le Bouclier si.
    if (victim && victim.hp < 0 && pw.hero === 'colosse' && wsym === 'R') {
      const surplus = Math.max(0, -victim.hp - flags[l].shield);
      if (surplus > 0) hit(l, { type: 'hero' }, surplus, 'Écrasement', false);
    }

    if (target.type === 'unit' && pw.relics.includes('jumelles')) hit(l, { type: 'hero' }, 1, 'Lames jumelles');

    // Résonances du gagnant.
    for (const u of [...pw.units]) {
      if (u.sym !== wsym) continue;
      if (u.ability === 'dryade') heal(w, 3, 'Dryade');
      if (u.ability === 'faucheur') {
        const foes = P[l].units.filter(x => x.hp > 0).sort((x, y) => x.hp - y.hp);
        hit(l, foes[0] ? { type: 'unit', uid: foes[0].uid } : { type: 'hero' }, 2, 'Faucheur');
      }
    }

    if (flags[l].ronces) hit(w, { type: 'hero' }, 2, 'Ronces');

    pw.streak++;
    P[l].streak = 0;
    pw.ult = Math.min(RULES.ultMax, pw.ult + RULES.ultWin);
    P[l].ult = Math.min(RULES.ultMax, P[l].ult + RULES.ultLoss);
  } else {
    for (const s of [0, 1] as Side[]) {
      P[s].ult = Math.min(RULES.ultMax, P[s].ult + RULES.ultTie);
      if (P[s].hero === 'druide') {
        heal(s, 1, 'Sève');
        P[s].energy = Math.min(RULES.maxEnergy, P[s].energy + 1);
      }
    }
  }
  cleanupDeaths();

  // 7. Fin de partie.
  const dead0 = P[0].hp <= 0;
  const dead1 = P[1].hp <= 0;
  if (dead0 && dead1) g.winner = 'draw';
  else if (dead0) g.winner = 1;
  else if (dead1) g.winner = 0;
  else if (g.round >= TIMING.rounds) {
    // Fin du chrono sans KO : le héros qui a le moins de PV perd.
    const hp: [number, number] = [P[0].hp, P[1].hp];
    g.winner = hp[0] === hp[1] ? 'draw' : hp[0] > hp[1] ? 0 : 1;
    emit({ t: 'timeout', hp });
  }
  if (g.winner !== null) emit({ t: 'info', side: null, text: 'Fin de partie' });
  return steps;
}

/** Dégâts qu'infligerait `side` en gagnant avec `sym` contre le héros (estimation, sans cartes). */
export function estimateWinDamage(g: GameState, side: Side, sym: 'R' | 'P' | 'S'): number {
  const p = g.players[side];
  let d = RULES.baseDamage;
  if (HEROES[p.hero].sym === sym) d += RULES.affinityBonus;
  if (sym === 'R') d += 2 * p.units.filter(u => u.ability === 'golem').length;
  if (p.hero === 'assassin') d += Math.min(3, p.streak);
  if (sym === 'P') d += 3 * p.units.filter(u => u.ability === 'dryade').length; // soin ≈ valeur
  if (sym === 'S') d += 2 * p.units.filter(u => u.ability === 'faucheur').length;
  return d;
}
