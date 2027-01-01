// Fichier généré par `npm run build:server` depuis src/server et src/engine : ne pas modifier à la main.
// src/engine/data.ts
var CARDS = {
	golem: {
		id: "golem",
		name: "Golem",
		kind: "unit",
		cost: 2,
		text: "Résonance Pierre : +2 dégâts quand tu gagnes avec Pierre.",
		unit: {
			sym: "R",
			hp: 5,
			ability: "golem"
		}
	},
	dryade: {
		id: "dryade",
		name: "Dryade",
		kind: "unit",
		cost: 2,
		text: "Résonance Feuille : soigne ton héros de 3 quand tu gagnes avec Feuille.",
		unit: {
			sym: "P",
			hp: 4,
			ability: "dryade"
		}
	},
	faucheur: {
		id: "faucheur",
		name: "Faucheur",
		kind: "unit",
		cost: 2,
		text: "Résonance Ciseaux : 3 dégâts à l'unité adverse la plus faible.",
		unit: {
			sym: "S",
			hp: 4,
			ability: "faucheur"
		}
	},
	sentinelle: {
		id: "sentinelle",
		name: "Sentinelle",
		kind: "unit",
		cost: 2,
		text: "Garde : encaisse les coups du duel à la place du héros.",
		unit: {
			sym: null,
			hp: 5,
			ability: "sentinelle"
		}
	},
	eclair: {
		id: "eclair",
		name: "Éclair",
		kind: "spell",
		cost: 1,
		text: "2 dégâts à ta cible, quel que soit le duel."
	},
	bouclier: {
		id: "bouclier",
		name: "Bouclier",
		kind: "spell",
		cost: 1,
		text: "Ton héros subit 3 dégâts de moins du duel de cette manche."
	},
	feinte: {
		id: "feinte",
		name: "Feinte",
		kind: "spell",
		cost: 2,
		text: "Si le duel est une égalité, tu le gagnes."
	},
	embuscade: {
		id: "embuscade",
		name: "Embuscade",
		kind: "trap",
		cost: 2,
		needsSym: true,
		text: "Piège un symbole secret. Quand l'adversaire le joue, il subit 3 dégâts."
	},
	charge: {
		id: "charge",
		name: "Charge brutale",
		kind: "spell",
		cost: 1,
		hero: "colosse",
		text: "+4 dégâts si tu gagnes ce duel."
	},
	carapace: {
		id: "carapace",
		name: "Carapace",
		kind: "relic",
		cost: 2,
		hero: "colosse",
		text: "Relique : ton héros subit 1 dégât de moins, toute la partie."
	},
	dague: {
		id: "dague",
		name: "Dague",
		kind: "spell",
		cost: 1,
		hero: "assassin",
		needsUnitTarget: true,
		text: "4 dégâts à l’unité adverse ciblée."
	},
	jumelles: {
		id: "jumelles",
		name: "Lames jumelles",
		kind: "relic",
		cost: 1,
		hero: "assassin",
		text: "Relique : quand tu gagnes en visant une unité, 1 dégât au héros adverse aussi."
	},
	ronces: {
		id: "ronces",
		name: "Ronces",
		kind: "spell",
		cost: 2,
		hero: "druide",
		text: "Si tu perds ce duel, l'adversaire subit 2 dégâts."
	},
	bosquet: {
		id: "bosquet",
		name: "Bosquet",
		kind: "relic",
		cost: 2,
		hero: "druide",
		text: "Relique : tes unités régénèrent 1 PV par manche."
	}
};
var UNIVERSAL = [
	"golem",
	"dryade",
	"faucheur",
	"sentinelle",
	"eclair",
	"bouclier",
	"feinte",
	"embuscade"
];
var HEROES = {
	colosse: {
		id: "colosse",
		name: "Le Colosse",
		sym: "R",
		hp: 22,
		passive: "Granit : +2 dégâts avec Pierre. Écrasement : si ta victoire avec Pierre tue une unité, le surplus de dégâts touche le héros adverse.",
		ultName: "Séisme",
		ultText: "3 dégâts à toutes les unités adverses et 2 au héros adverse.",
		deck: [
			...UNIVERSAL,
			"charge",
			"charge",
			"carapace",
			"golem"
		]
	},
	assassin: {
		id: "assassin",
		name: "L'Assassin",
		sym: "S",
		hp: 23,
		passive: "Lame : +2 dégâts avec Ciseaux. Élan : +1 dégât par victoire consécutive (max +3).",
		ultName: "Exécution",
		ultText: "Si tu gagnes ce duel : dégâts ×2, ignore Garde et Bouclier.",
		deck: [
			...UNIVERSAL,
			"dague",
			"dague",
			"jumelles",
			"faucheur"
		]
	},
	druide: {
		id: "druide",
		name: "Le Druide",
		sym: "P",
		hp: 21,
		passive: "Sève : +2 dégâts avec Feuille. Une égalité te soigne de 1 et donne +1 énergie.",
		ultName: "Floraison",
		ultText: "Soigne 5 PV et invoque une Dryade gratuite.",
		deck: [
			...UNIVERSAL,
			"ronces",
			"ronces",
			"bosquet",
			"dryade"
		]
	}
};
// src/engine/rng.ts
function nextRandom(state) {
	let t = state.seed = state.seed + 0x6d2b79f5 | 0;
	t = Math.imul(t ^ t >>> 15, t | 1);
	t ^= t + Math.imul(t ^ t >>> 7, t | 61);
	return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function shuffle(arr, state) {
	const a = arr.slice();
	for (let i = a.length - 1; i > 0; i--) {
		const j = Math.floor(nextRandom(state) * (i + 1));
		[a[i], a[j]] = [a[j], a[i]];
	}
	return a;
}
// src/engine/types.ts
var SYMS = [
	"R",
	"P",
	"S"
];
var SYM_NAME = {
	R: "Pierre",
	P: "Feuille",
	S: "Ciseaux"
};
/** BEATS[x] = le symbole que x bat. */
var BEATS = {
	R: "S",
	P: "R",
	S: "P"
};
var other = (s) => s === 0 ? 1 : 0;
/**
* Rythme fixe : chaque manche dure exactement `choose + reveal` secondes, il n'y a pas
* de bouton Valider. Le temps de jeu se déduit donc du numéro de manche : c'est ce que
* le serveur en ligne comptera, sans dépendre de l'horloge du navigateur.
*/
var TIMING = {
	/** Secondes pour choisir (on peut changer d'avis jusqu'à la fin). */
	choose: 9,
	/** Secondes de révélation et de résolution, animations comprises. */
	reveal: 3,
	/** Nombre de manches d'une partie : 15 × 12 s = 3:00. */
	rounds: 15,
	/** Les dernières manches se jouent en mort subite. */
	suddenDeathRounds: 3
};
(TIMING.choose + TIMING.reveal) * TIMING.rounds;
var RULES = {
	/** Taille exacte d'un deck. */
	deckSize: 12,
	/** Exemplaires maximum d'une même carte dans un deck. */
	maxCopies: 2,
	baseDamage: 5,
	affinityBonus: 2,
	maxUnits: 3,
	maxHand: 5,
	startHand: 3,
	/** Secondes pour choisir les cartes à remplacer avant la 1re manche. */
	mulliganSeconds: 15,
	startEnergy: 2,
	maxEnergy: 5,
	ultMax: 100,
	ultWin: 20,
	ultLoss: 10,
	ultTie: 15,
	ultKill: 10
};
// src/engine/engine.ts
/**
* Vérifie un deck construit par un joueur. Renvoie la liste des problèmes (vide = deck valide).
* Le serveur en ligne devra refuser tout deck invalide.
*/
function deckProblems(hero, deck) {
	const out = [];
	if (deck.length !== RULES.deckSize) out.push(`Le deck doit contenir ${RULES.deckSize} cartes (${deck.length} actuellement).`);
	const count = /* @__PURE__ */ new Map();
	for (const id of deck) count.set(id, (count.get(id) ?? 0) + 1);
	for (const [id, n] of count) {
		const c = CARDS[id];
		if (!c) {
			out.push(`Carte inconnue : ${id}.`);
			continue;
		}
		if (c.hero && c.hero !== hero) out.push(`${c.name} est réservée à ${HEROES[c.hero].name}.`);
		if (n > RULES.maxCopies) out.push(`${c.name} : ${RULES.maxCopies} exemplaires maximum.`);
	}
	return out;
}
function makePlayer(hero, rngState, custom) {
	const def = HEROES[hero];
	const deck = shuffle([...custom && deckProblems(hero, custom).length === 0 ? custom : def.deck], rngState);
	return {
		hero,
		hp: def.hp,
		maxHp: def.hp,
		energy: RULES.startEnergy,
		ult: 0,
		deck: deck.slice(RULES.startHand),
		hand: deck.slice(0, RULES.startHand),
		units: [],
		relics: [],
		trap: null,
		history: [],
		streak: 0,
		discard: [],
		mulliganDone: false
	};
}
/** `decks` : decks construits (facultatif). Un deck absent ou invalide est remplacé par celui du héros. */
function newGame(heroes, seed = Date.now() >>> 0, decks = []) {
	const rng = { seed };
	return {
		round: 1,
		players: [makePlayer(heroes[0], rng, decks[0]), makePlayer(heroes[1], rng, decks[1])],
		winner: null,
		nextUid: 1,
		seed: rng.seed,
		sdRounds: 0
	};
}
/**
* Mulligan, avant la 1re manche : les cartes de la main aux index `replace` sont remplacées
* par de nouvelles cartes du deck, puis remélangées dans le deck (on ne peut pas les repiocher
* tout de suite). Une seule fois par joueur ; renvoie les index réellement remplacés.
*/
function mulligan(g, side, replace) {
	const p = g.players[side];
	if (p.mulliganDone || g.round !== 1 || p.history.length > 0) return [];
	p.mulliganDone = true;
	const idx = [...new Set(replace)].filter((i) => Number.isInteger(i) && i >= 0 && i < p.hand.length).slice(0, p.deck.length).sort((a, b) => a - b);
	if (idx.length === 0) return [];
	const back = idx.map((i) => p.hand[i]);
	for (const i of idx) p.hand[i] = p.deck.shift();
	const rng = { seed: g.seed };
	p.deck = shuffle([...p.deck, ...back], rng);
	g.seed = rng.seed;
	return idx;
}
/** Début de manche (à partir de la 2e) : pioche, énergie, régénération. */
function startRound(g) {
	g.round++;
	for (const p of g.players) {
		if (p.deck.length === 0 && p.discard.length > 0) {
			const rng = { seed: g.seed };
			p.deck = shuffle(p.discard, rng);
			p.discard = [];
			g.seed = rng.seed;
		}
		if (p.deck.length > 0 && p.hand.length < RULES.maxHand) p.hand.push(p.deck.shift());
		p.energy = Math.min(RULES.maxEnergy, p.energy + 1);
		if (p.relics.includes("bosquet")) for (const u of p.units) u.hp = Math.min(u.maxHp, u.hp + 1);
	}
}
/** Pourquoi une carte n'est pas jouable (null si elle l'est). */
function cardBlockReason(g, side, handIdx, target) {
	const p = g.players[side];
	const id = p.hand[handIdx];
	if (!id) return "Carte absente";
	const def = CARDS[id];
	if (def.cost > p.energy) return "Pas assez d’énergie";
	if (def.kind === "unit" && p.units.length >= RULES.maxUnits) return "Plateau plein (3 unités)";
	if (def.needsUnitTarget) {
		if (target.type !== "unit") return "Cible une unité adverse";
		if (!g.players[other(side)].units.some((u) => u.uid === target.uid)) return "Cible invalide";
	}
	if (def.kind === "relic" && p.relics.includes(id)) return "Relique déjà active";
	return null;
}
/**
* Valide un choix. Par manche : au plus une unité et au plus une autre carte (sort, piège ou relique),
* avec un coût total dans la limite de l'énergie. Une unité passée dans `card` est rangée dans `unit`.
*/
function sanitizeChoice(g, side, c) {
	const out = {
		sym: c.sym,
		target: c.target
	};
	const p = g.players[side];
	const foe = g.players[other(side)];
	if (out.target.type === "unit") {
		const uid = out.target.uid;
		if (!foe.units.some((u) => u.uid === uid)) out.target = { type: "hero" };
	}
	const isUnit = (i) => i !== void 0 && CARDS[p.hand[i]]?.kind === "unit";
	let unit = c.unit, card = c.card;
	if (isUnit(card) && unit === void 0) {
		unit = card;
		card = void 0;
	}
	if (unit !== void 0 && isUnit(unit) && cardBlockReason(g, side, unit, out.target) === null) {
		out.unit = unit;
		out.slot = freeSlot(p, c.slot);
	}
	if (card !== void 0 && card !== out.unit && !isUnit(card) && cardBlockReason(g, side, card, out.target) === null) {
		if ((out.unit !== void 0 ? CARDS[p.hand[out.unit]].cost : 0) + CARDS[p.hand[card]].cost <= p.energy) {
			out.card = card;
			if (CARDS[p.hand[card]].needsSym) out.trapSym = c.trapSym ?? c.sym;
		}
	}
	if (c.ult && p.ult >= RULES.ultMax) out.ult = true;
	return out;
}
/** L'emplacement voulu s'il est libre, sinon le premier libre (ou -1 si le plateau est plein). */
function freeSlot(p, want) {
	const taken = new Set(p.units.map((u) => u.slot));
	if (want !== void 0 && want >= 0 && want < RULES.maxUnits && !taken.has(want)) return want;
	for (let i = 0; i < RULES.maxUnits; i++) if (!taken.has(i)) return i;
	return -1;
}
/** La manche `round` (à partir de 1) se joue-t-elle en mort subite ? */
function isSuddenDeath(round) {
	return round > TIMING.rounds - TIMING.suddenDeathRounds;
}
/**
* Résout une manche. La mort subite et la fin du chrono dépendent seulement de `g.round`.
* Mute l'état et renvoie la liste des étapes à animer.
* `record: false` : n'enregistre pas les étapes (beaucoup plus rapide, pour les simulations du bot).
*/
function resolveRound(g, rawChoices, record = true) {
	const steps = [];
	const P = g.players;
	const choices = [sanitizeChoice(g, 0, rawChoices[0]), sanitizeChoice(g, 1, rawChoices[1])];
	const emit = (ev) => {
		if (record) steps.push({
			ev,
			snap: structuredClone(P)
		});
	};
	const sudden = isSuddenDeath(g.round);
	const dmgMult = sudden ? 1.5 + .1 * g.sdRounds : 1;
	const healMult = sudden ? .5 : 1;
	if (sudden) g.sdRounds++;
	const flags = [0, 1].map(() => ({
		shield: 0,
		feint: false,
		charge: 0,
		ronces: false,
		exec: false
	}));
	const findUnit = (side, uid) => P[side].units.find((u) => u.uid === uid);
	const heal = (side, amount, source) => {
		const p = P[side];
		const a = Math.min(p.maxHp - p.hp, Math.round(amount * healMult));
		if (a <= 0) return;
		p.hp += a;
		emit({
			t: "heal",
			side,
			target: { type: "hero" },
			amount: a,
			source
		});
	};
	/** Inflige des dégâts au côté `side`. Pas de Garde ni réduction ici : c'est l'appelant qui décide. */
	const hit = (side, target, amount, source, scale = true) => {
		let a = Math.max(0, Math.round(scale ? amount * dmgMult : amount));
		if (target.type === "hero") {
			if (P[side].relics.includes("carapace")) a = Math.max(0, a - 1);
			P[side].hp -= a;
			emit({
				t: "damage",
				side,
				target,
				amount: a,
				source
			});
		} else {
			const u = findUnit(side, target.uid);
			if (!u) return;
			u.hp -= a;
			emit({
				t: "damage",
				side,
				target,
				amount: a,
				source
			});
		}
	};
	const summon = (side, cardId, want) => {
		const def = CARDS[cardId];
		const slot = freeSlot(P[side], want);
		if (!def.unit || slot < 0) return;
		const u = {
			uid: g.nextUid++,
			defId: def.id,
			name: def.name,
			sym: def.unit.sym,
			hp: def.unit.hp,
			maxHp: def.unit.hp,
			ability: def.unit.ability,
			slot
		};
		P[side].units.push(u);
		P[side].units.sort((a, b) => a.slot - b.slot);
		emit({
			t: "summon",
			side,
			uid: u.uid
		});
	};
	const cleanupDeaths = () => {
		for (const s of [0, 1]) {
			const dead = P[s].units.filter((u) => u.hp <= 0);
			for (const u of dead) {
				P[s].units = P[s].units.filter((x) => x.uid !== u.uid);
				const killer = P[other(s)];
				killer.ult = Math.min(RULES.ultMax, killer.ult + RULES.ultKill);
				emit({
					t: "death",
					side: s,
					uid: u.uid
				});
			}
		}
	};
	const played = [[], []];
	for (const s of [0, 1]) {
		const c = choices[s];
		const p = P[s];
		const idx = [c.unit, c.card].filter((i) => i !== void 0);
		for (const i of idx) played[s].push(p.hand[i]);
		for (const i of [...idx].sort((a, b) => b - a)) p.hand.splice(i, 1);
		for (const id of played[s]) {
			p.energy -= CARDS[id].cost;
			if (CARDS[id].kind === "spell" || CARDS[id].kind === "trap") p.discard.push(id);
		}
		if (c.ult) p.ult = 0;
		p.history.push(c.sym);
	}
	emit({
		t: "reveal",
		syms: [choices[0].sym, choices[1].sym]
	});
	for (const s of [0, 1]) {
		const trap = P[s].trap;
		if (trap && choices[other(s)].sym === trap) {
			P[s].trap = null;
			emit({
				t: "trap",
				side: s,
				sym: trap
			});
			hit(other(s), { type: "hero" }, 3, "Embuscade");
		}
	}
	for (const s of [0, 1]) for (const id of played[s]) {
		const def = CARDS[id];
		const c = choices[s];
		emit({
			t: "card",
			side: s,
			cardId: id
		});
		if (def.kind === "unit") summon(s, id, c.slot);
		else if (def.kind === "relic") P[s].relics.push(id);
		else if (id === "embuscade") {
			const sym = c.trapSym ?? c.sym;
			if (choices[other(s)].sym === sym) {
				emit({
					t: "trap",
					side: s,
					sym
				});
				hit(other(s), { type: "hero" }, 3, "Embuscade");
			} else P[s].trap = sym;
		} else if (id === "eclair") hit(other(s), c.target, 2, "Éclair");
		else if (id === "dague") hit(other(s), c.target, 4, "Dague");
		else if (id === "bouclier") flags[s].shield += 3;
		else if (id === "feinte") flags[s].feint = true;
		else if (id === "charge") flags[s].charge += 4;
		else if (id === "ronces") flags[s].ronces = true;
	}
	for (const s of [0, 1]) {
		if (!choices[s].ult) continue;
		const hero = P[s].hero;
		emit({
			t: "ult",
			side: s,
			hero
		});
		if (hero === "colosse") {
			for (const u of [...P[other(s)].units]) hit(other(s), {
				type: "unit",
				uid: u.uid
			}, 3, "Séisme");
			hit(other(s), { type: "hero" }, 2, "Séisme");
		} else if (hero === "assassin") flags[s].exec = true;
		else if (hero === "druide") {
			heal(s, 5, "Floraison");
			summon(s, "dryade");
		}
	}
	cleanupDeaths();
	const [a, b] = [choices[0].sym, choices[1].sym];
	let winner = a === b ? null : BEATS[a] === b ? 0 : 1;
	let feint;
	if (winner === null && flags[0].feint !== flags[1].feint) {
		winner = flags[0].feint ? 0 : 1;
		feint = winner;
	}
	emit({
		t: "duel",
		winner,
		feint
	});
	if (winner !== null) {
		const w = winner;
		const l = other(w);
		const pw = P[w];
		const wsym = choices[w].sym;
		const hdef = HEROES[pw.hero];
		let dmg = RULES.baseDamage;
		if (hdef.sym === wsym) dmg += RULES.affinityBonus;
		const golems = pw.units.filter((u) => u.ability === "golem" && wsym === "R").length;
		dmg += 2 * golems;
		if (pw.hero === "assassin") dmg += Math.min(3, pw.streak);
		dmg += flags[w].charge;
		if (flags[w].exec) dmg *= 2;
		let target = choices[w].target;
		if (target.type === "unit" && !findUnit(l, target.uid)) target = { type: "hero" };
		if (target.type === "hero" && !flags[w].exec) {
			const guard = P[l].units.find((u) => u.ability === "sentinelle");
			if (guard) {
				target = {
					type: "unit",
					uid: guard.uid
				};
				emit({
					t: "info",
					side: l,
					text: "La Sentinelle intercepte !"
				});
			}
		}
		if (target.type === "hero" && !flags[w].exec) dmg = Math.max(0, dmg - flags[l].shield / dmgMult);
		const victim = target.type === "unit" ? findUnit(l, target.uid) : void 0;
		hit(l, target, dmg, `Duel (${SYM_NAME[wsym]})`);
		if (victim && victim.hp < 0 && pw.hero === "colosse" && wsym === "R") {
			const surplus = Math.max(0, -victim.hp - flags[l].shield);
			if (surplus > 0) hit(l, { type: "hero" }, surplus, "Écrasement", false);
		}
		if (target.type === "unit" && pw.relics.includes("jumelles")) hit(l, { type: "hero" }, 1, "Lames jumelles");
		for (const u of [...pw.units]) {
			if (u.sym !== wsym) continue;
			if (u.ability === "dryade") heal(w, 3, "Dryade");
			if (u.ability === "faucheur") {
				const foes = P[l].units.filter((x) => x.hp > 0).sort((x, y) => x.hp - y.hp);
				hit(l, foes[0] ? {
					type: "unit",
					uid: foes[0].uid
				} : { type: "hero" }, 3, "Faucheur");
			}
		}
		if (flags[l].ronces) hit(w, { type: "hero" }, 2, "Ronces");
		pw.streak++;
		P[l].streak = 0;
		pw.ult = Math.min(RULES.ultMax, pw.ult + RULES.ultWin);
		P[l].ult = Math.min(RULES.ultMax, P[l].ult + RULES.ultLoss);
	} else for (const s of [0, 1]) {
		P[s].ult = Math.min(RULES.ultMax, P[s].ult + RULES.ultTie);
		if (P[s].hero === "druide") {
			heal(s, 1, "Sève");
			P[s].energy = Math.min(RULES.maxEnergy, P[s].energy + 1);
		}
	}
	cleanupDeaths();
	const dead0 = P[0].hp <= 0;
	const dead1 = P[1].hp <= 0;
	if (dead0 && dead1) g.winner = "draw";
	else if (dead0) g.winner = 1;
	else if (dead1) g.winner = 0;
	else if (g.round >= TIMING.rounds) {
		const hp = [P[0].hp, P[1].hp];
		g.winner = hp[0] === hp[1] ? "draw" : hp[0] > hp[1] ? 0 : 1;
		emit({
			t: "timeout",
			hp
		});
	}
	if (g.winner !== null) emit({
		t: "info",
		side: null,
		text: "Fin de partie"
	});
	return steps;
}
// src/server/match.ts
/**
* Calendrier d'une partie en ligne (millisecondes). Les mêmes valeurs sont recopiées dans la
* migration SQL (fonctions submit_choice / submit_mulligan) : un test vérifie qu'elles concordent.
*/
var ONLINE = {
	/** Face-à-face des héros avant le mulligan. */
	introMs: 3500,
	/** Temps pour choisir les cartes à remplacer. */
	mulliganMs: RULES.mulliganSeconds * 1e3,
	/** Après le mulligan : animation des cartes remplacées puis 3, 2, 1, Fight! */
	afterMulliganMs: 5600,
	/** Choix d'une manche, puis révélation : même rythme que contre le bot. */
	chooseMs: TIMING.choose * 1e3,
	roundMs: (TIMING.choose + TIMING.reveal) * 1e3,
	/** Latence tolérée : un choix envoyé juste avant la fin du chrono compte encore. */
	graceMs: 600
};
/** Carte masquée (main de l'adversaire, pioches). */
var HIDDEN = "?";
function createRecord(opts) {
	return {
		state: newGame(opts.heroes, opts.seed >>> 0, [opts.decks[0] ?? void 0, opts.decks[1] ?? void 0]),
		aux: (opts.seed ^ 0x5bd1e995) >>> 0,
		phase: "mulligan",
		startedAt: opts.startedAt,
		mullEnd: opts.mullEnd,
		r1At: null,
		replaced: [[], []],
		winner: null,
		reason: null
	};
}
/** Début de la manche `round` (choix), en ms. */
var roundStart = (rec, round) => (rec.r1At ?? 1e400) + (round - 1) * ONLINE.roundMs;
/** Fin du choix de la manche `round`, en ms. */
var chooseEnd = (rec, round) => roundStart(rec, round) + ONLINE.chooseMs;
var isSym = (x) => typeof x === "string" && SYMS.includes(x);
var isIdx = (x) => Number.isInteger(x) && x >= 0 && x < 64;
/** Choix envoyé par un joueur, nettoyé (tout ce qui est bizarre est ignoré). Sans symbole : null. */
function parseChoice(raw) {
	if (!raw || typeof raw !== "object") return null;
	const r = raw;
	const t = r.target;
	const out = { target: t && t.type === "unit" && Number.isInteger(t.uid) ? {
		type: "unit",
		uid: t.uid
	} : { type: "hero" } };
	if (isSym(r.sym)) out.sym = r.sym;
	if (isIdx(r.card)) out.card = r.card;
	if (isIdx(r.unit)) out.unit = r.unit;
	if (isIdx(r.slot)) out.slot = r.slot;
	if (isSym(r.trapSym)) out.trapSym = r.trapSym;
	if (r.ult === true) out.ult = true;
	return out;
}
function parseMulligan(raw) {
	if (!Array.isArray(raw)) return [];
	return [...new Set(raw.filter(isIdx))].slice(0, RULES.maxHand);
}
/**
* Fait avancer la partie jusqu'à `now` : fin du mulligan, puis chaque manche dont le chrono
* est écoulé. Ne touche pas à `rec` : renvoie un nouvel enregistrement et les manches résolues.
* Déterministe : mêmes entrées, même résultat (le serveur peut rejouer sans risque).
*/
function advance(rec0, inputs, now) {
	const rec = structuredClone(rec0);
	const rounds = [];
	let changed = false;
	if (rec.phase === "over") return {
		rec,
		rounds,
		changed
	};
	if (inputs.forfeit === 0 || inputs.forfeit === 1) {
		end(rec, other(inputs.forfeit), "forfeit");
		return {
			rec,
			rounds,
			changed: true
		};
	}
	if (rec.phase === "mulligan") {
		const both = inputs.mulligans[0] != null && inputs.mulligans[1] != null;
		if (both || now >= rec.mullEnd + ONLINE.graceMs) {
			for (const s of [0, 1]) {
				const m = inputs.mulligans[s];
				rec.replaced[s] = m == null ? [] : mulligan(rec.state, s, parseMulligan(m));
				rec.state.players[s].mulliganDone = true;
			}
			rec.r1At = (both ? Math.min(inputs.mullDoneAt ?? now, rec.mullEnd) : rec.mullEnd) + ONLINE.afterMulliganMs;
			rec.phase = "rounds";
			changed = true;
		}
	}
	while (rec.phase === "rounds" && now >= chooseEnd(rec, rec.state.round) + ONLINE.graceMs) {
		const r = rec.state.round;
		const raw = inputs.choices[r] ?? [null, null];
		const picked = [0, 1].map((s) => {
			const c = parseChoice(raw[s]);
			const aux = { seed: rec.aux };
			const sym = c?.sym ?? SYMS[Math.floor(nextRandom(aux) * 3)];
			if (!c?.sym) rec.aux = aux.seed;
			return {
				...c ?? { target: { type: "hero" } },
				sym
			};
		});
		const accepted = [sanitizeChoice(rec.state, 0, picked[0]), sanitizeChoice(rec.state, 1, picked[1])];
		const steps = resolveRound(rec.state, picked);
		rounds.push({
			round: r,
			choices: accepted,
			steps
		});
		changed = true;
		if (rec.state.winner !== null) {
			const ko = rec.state.players.some((p) => p.hp <= 0);
			end(rec, rec.state.winner, ko ? "ko" : "time");
		} else startRound(rec.state);
	}
	return {
		rec,
		rounds,
		changed
	};
}
function end(rec, winner, reason) {
	rec.phase = "over";
	rec.winner = winner;
	rec.reason = reason;
	rec.state.winner = winner;
}
/** Ce qu'un joueur a le droit de voir de l'état des deux joueurs. */
function redactPlayers(players, me) {
	const out = structuredClone(players);
	const foe = out[other(me)];
	foe.hand = foe.hand.map(() => "?");
	foe.deck = foe.deck.map(() => "?");
	foe.trap = foe.trap ? "R" : null;
	out[me].deck = out[me].deck.map(() => "?");
	return out;
}
/** Vue d'une manche résolue pour un joueur : instantanés masqués, piège adverse non déclenché caché. */
function redactRound(log, me) {
	const foe = other(me);
	const fc = log.choices[foe];
	const foeChoice = {
		sym: fc.sym,
		target: fc.target
	};
	if (fc.ult) foeChoice.ult = true;
	if (fc.unit !== void 0) {
		foeChoice.unit = fc.unit;
		foeChoice.slot = fc.slot;
	}
	if (fc.card !== void 0) foeChoice.card = fc.card;
	const choices = me === 0 ? [log.choices[0], foeChoice] : [foeChoice, log.choices[1]];
	return {
		round: log.round,
		choices,
		steps: log.steps.map((s) => ({
			ev: s.ev,
			snap: redactPlayers(s.snap, me)
		}))
	};
}
function viewFor(rec, me) {
	const state = {
		...rec.state,
		players: redactPlayers(rec.state.players, me),
		seed: 0
	};
	return {
		me,
		phase: rec.phase,
		round: rec.state.round,
		state,
		startedAt: rec.startedAt,
		mullEnd: rec.mullEnd,
		r1At: rec.r1At,
		replaced: rec.replaced[me],
		winner: rec.winner,
		reason: rec.reason
	};
}
/** Héros valide (le reste de la validation des decks est fait par le moteur, qui remplace un deck invalide). */
var isHero = (h) => typeof h === "string" && h in HEROES;
// src/engine/ranks.ts
var RANK_IDS = [
	"bronze",
	"silver",
	"gold",
	"platinum",
	"diamond",
	"centurion",
	"champion",
	"gladiator"
];
/** Cote minimale de chaque rang (Gladiateur : même seuil que Champion + place au classement). */
var RANK_MIN = {
	bronze: 0,
	silver: 1100,
	gold: 1250,
	platinum: 1400,
	diamond: 1550,
	centurion: 1700,
	champion: 1850,
	gladiator: 1850
};
var RANKED = {
	/** Matchs de placement avant d'obtenir un premier rang. */
	placements: 5,
	/** Nombre de places Gladiateur par saison. */
	gladiatorSpots: 50,
	/** Divisions des rangs Bronze à Diamant (III → II → I). */
	divisions: 3,
	/** Cote de départ d'un nouveau joueur. */
	startRating: 1200
};
var hasDivisions = (id) => RANK_IDS.indexOf(id) <= RANK_IDS.indexOf("diamond");
/** Rang correspondant à une cote. `place` = position au classement (1 = premier), si connue. */
function rankOf(rating, place) {
	let i = RANK_IDS.indexOf("champion");
	while (i > 0 && rating < RANK_MIN[RANK_IDS[i]]) i--;
	let id = RANK_IDS[i];
	if (id === "champion" && place !== void 0 && place >= 1 && place <= RANKED.gladiatorSpots) id = "gladiator";
	if (!hasDivisions(id)) return {
		id,
		division: 0
	};
	const lo = RANK_MIN[id];
	const step = (RANK_MIN[RANK_IDS[i + 1]] - lo) / RANKED.divisions;
	const d = Math.min(RANKED.divisions - 1, Math.floor((Math.max(rating, lo) - lo) / step));
	return {
		id,
		division: RANKED.divisions - d
	};
}
// src/engine/glicko2.ts
var GLICKO = {
	start: RANKED.startRating,
	startRd: 350,
	startVol: .06,
	/** Contrainte sur la volatilité (0,3 à 1,2 recommandé) : petit = cote plus stable. */
	tau: .5,
	/** Incertitude minimale : la cote d'un habitué bouge toujours d'au moins ~8 points par partie. */
	minRd: 50,
	maxRd: 350
};
var SCALE = 173.7178;
var EPS = 1e-6;
/** L'incertitude remonte quand on ne joue pas : `periods` = nombre de jours sans partie. */
function decay(p, periods) {
	if (!(periods > 0)) return { ...p };
	const phi = p.rd / SCALE;
	const rd = Math.sqrt(phi * phi + periods * p.vol * p.vol) * SCALE;
	return {
		...p,
		rd: Math.min(GLICKO.maxRd, rd)
	};
}
/** Nouvelle cote après une période de jeu (ici : une partie, ou plusieurs pour les tests du document de Glickman). */
function rate(p, results, clamp = true) {
	if (results.length === 0) return decay(p, 1);
	const mu = (p.rating - 1500) / SCALE;
	const phi = p.rd / SCALE;
	let vInv = 0;
	let sum = 0;
	for (const r of results) {
		const muJ = (r.opp.rating - 1500) / SCALE;
		const phiJ = r.opp.rd / SCALE;
		const g = 1 / Math.sqrt(1 + 3 * phiJ * phiJ / (Math.PI * Math.PI));
		const e = 1 / (1 + Math.exp(-g * (mu - muJ)));
		vInv += g * g * e * (1 - e);
		sum += g * (r.score - e);
	}
	const v = 1 / vInv;
	const delta = v * sum;
	const a = Math.log(p.vol * p.vol);
	const tau = GLICKO.tau;
	const f = (x) => {
		const ex = Math.exp(x);
		return ex * (delta * delta - phi * phi - v - ex) / (2 * (phi * phi + v + ex) ** 2) - (x - a) / (tau * tau);
	};
	let A = a;
	let B;
	if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
	else {
		let k = 1;
		while (f(a - k * tau) < 0 && k < 100) k++;
		B = a - k * tau;
	}
	let fA = f(A), fB = f(B);
	for (let i = 0; i < 100 && Math.abs(B - A) > EPS; i++) {
		const C = A + (A - B) * fA / (fB - fA);
		const fC = f(C);
		if (fC * fB <= 0) {
			A = B;
			fA = fB;
		} else fA /= 2;
		B = C;
		fB = fC;
	}
	const vol = Math.exp(A / 2);
	const phiStar = Math.sqrt(phi * phi + vol * vol);
	const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
	const muNew = mu + phiNew * phiNew * sum;
	let rd = phiNew * SCALE;
	if (clamp) rd = Math.min(GLICKO.maxRd, Math.max(GLICKO.minRd, rd));
	return {
		rating: muNew * SCALE + 1500,
		rd,
		vol
	};
}
/** Cotes des deux joueurs après une partie. `winner` : 0, 1 ou 'draw'. */
function rateMatch(a, b, winner) {
	const sa = winner === "draw" ? .5 : winner === 0 ? 1 : 0;
	return [rate(a, [{
		opp: b,
		score: sa
	}]), rate(b, [{
		opp: a,
		score: 1 - sa
	}])];
}
// src/server/rating.ts
var DAY = 864e5;
/** Nouvelles lignes des deux joueurs après une partie terminée à l'instant `now`. */
function settle(rows, winner, now) {
	const idle = (r) => r.lastPlayed === null ? 0 : Math.min(365, Math.floor(Math.max(0, now - r.lastPlayed) / DAY));
	const [a, b] = rows.map((r) => decay(r, idle(r)));
	const [na, nb] = rateMatch(a, b, winner);
	const next = (r, g, s) => ({
		rating: g.rating,
		rd: g.rd,
		vol: g.vol,
		games: r.games + 1,
		wins: r.wins + (winner === s ? 1 : 0),
		losses: r.losses + (winner !== "draw" && winner !== s ? 1 : 0),
		draws: r.draws + (winner === "draw" ? 1 : 0),
		lastPlayed: now
	});
	return [next(rows[0], na, 0), next(rows[1], nb, 1)];
}
export { HIDDEN, ONLINE, RANKED, TIMING, advance, chooseEnd, createRecord, isHero, parseChoice, parseMulligan, rankOf, redactPlayers, redactRound, roundStart, settle, viewFor };
