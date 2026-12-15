// Textes français (langue par défaut). Les noms et textes des cartes et des héros restent
// dans src/engine/data.ts (source de vérité de l'équilibrage) : on les reprend ici tels quels.
import { CARDS, HEROES } from '../engine/data';
import type { CardTexts, HeroTexts } from './types';

export const ui = {
  'lang.name': 'Français',
  // symboles et difficultés
  'sym.R': 'Pierre', 'sym.P': 'Feuille', 'sym.S': 'Ciseaux',
  'diff.facile': 'facile', 'diff.normal': 'normal', 'diff.difficile': 'difficile',
  'kind.unit': 'Unité', 'kind.spell': 'Sort', 'kind.trap': 'Piège', 'kind.relic': 'Relique',
  'kinds.unit': 'Unités', 'kinds.spell': 'Sorts', 'kinds.trap': 'Pièges', 'kinds.relic': 'Reliques',
  hp: '{hp} PV',
  // commun
  colon: ' : ', back: '← Retour', soon: 'bientôt', menu: 'Menu', ok: 'OK', cancel: 'Annuler',
  // titre et menu
  'title.press': 'Appuie sur une touche', 'title.version': 'Prototype v0.1',
  'menu.play': 'Jouer', 'menu.play.sub': 'Choisis ton deck et ton mode',
  'menu.collection': 'Collection', 'menu.collection.sub': 'Cartes et decks',
  'menu.shop': 'Boutique', 'menu.shop.sub': 'Paquets de cartes',
  'menu.tuto': 'Tutoriel', 'menu.settings': 'Paramètres', 'menu.title': 'Écran titre',
  'sound.on': 'Activer le son', 'sound.off': 'Couper le son',
  // jouer
  'play.title': 'Jouer', 'play.deck': '1. Ton deck', 'play.mode': '2. Le mode',
  'play.incomplete': ' · incomplet', 'play.finishDeck': 'Deck incomplet : clique pour le terminer',
  'play.manage': 'Gérer mes decks',
  'play.ai': "Contre l'IA", 'play.ai.sub': 'Entraîne ta lecture contre un bot.', 'play.launch': 'Lancer',
  'play.quick': 'Partie rapide', 'play.quick.sub': 'Contre un joueur, sans enjeu.',
  'play.ranked': 'Classé', 'play.ranked.sub': 'Grimpe les rangs, saison après saison.',
  'play.ranked.see': 'Voir les rangs', 'menu.ranks': 'Classement',
  // classé : rangs et classement
  'rk.title': 'Classé', 'rk.board': 'Classement', 'rk.ladder': 'Les rangs', 'rk.season': 'Saison 1',
  'rank.bronze': 'Bronze', 'rank.silver': 'Argent', 'rank.gold': 'Or', 'rank.platinum': 'Platine',
  'rank.diamond': 'Diamant', 'rank.master': 'Maître', 'rank.grandmaster': 'Grand Maître', 'rank.challenger': 'Challenger',
  'rk.from': 'dès {n}', 'rk.top': 'top {n}', 'rk.low': 'Le plus bas', 'rk.high': 'Le plus haut', 'rk.how': 'Comment ça marche',
  'rk.r1': '{n} matchs de placement pour obtenir ton premier rang.',
  'rk.r2': 'Gagne et ta cote monte, perds et elle baisse. Battre un joueur plus fort rapporte plus.',
  'rk.r3': 'Du Bronze au Diamant : 3 divisions (III, II puis I) avant le rang suivant.',
  'rk.r4': 'Maître et Grand Maître : pas de division, seule la cote compte.',
  'rk.r5': 'Challenger : les {n} meilleurs joueurs de la saison, avec la cote de Grand Maître.',
  'rk.r6': 'À chaque nouvelle saison, les cotes se resserrent : tout le monde regrimpe.',
  'rk.skill': "Ton rang vient de ta lecture de l'adversaire, pas de ta collection.",
  'rk.mock': 'Exemple : le vrai classement ouvrira avec les parties en ligne.',
  'rk.place': '#', 'rk.player': 'Joueur', 'rk.rank': 'Rang', 'rk.rating': 'Cote', 'rk.wl': 'V / D',
  'rk.you': 'Toi', 'rk.unranked': 'Non classé', 'rk.placements': 'Placements : {n} / {max}',
  // tutoriel (fin)
  'tutoEnd.title': 'Tutoriel terminé',
  'tutoEnd.text': 'Tu connais les bases : symboles, unités, cartes, pièges, ultime et chrono.',
  'tutoEnd.play': 'Jouer contre le bot',
  // collection
  'col.title': 'Collection', 'col.cards': 'Cartes', 'col.decks': 'Mes decks',
  'col.all': 'Tout', 'col.allHeroes': 'Tous héros', 'col.none': 'Aucune carte.',
  'col.count': "{n} cartes. Les paquets arriveront avec la boutique : pour l'instant tout est débloqué.",
  'col.newDeck': 'Nouveau deck', 'col.newDeck.sub': 'Choisis un héros',
  'col.whichHero': 'Nouveau deck : quel héros ?',
  'col.lockedHero': 'À débloquer',
  'deck.new': 'Nouveau deck', 'deck.default': 'Deck {hero}', 'deck.starter': '{hero} de départ',
  // atelier
  'b.skin': 'Skin du héros', 'b.skin.base': 'Classique', 'b.title': 'Atelier',
  'b.hint': 'Glisse une carte dans ton deck, ou clique-la ({n} exemplaires max). Clic droit ou glisser hors du deck pour retirer.',
  'b.name': 'Nom du deck', 'b.slots': '{n} / {max} cartes',
  'b.empty': 'Deck vide : pioche dans les cartes à gauche.',
  'b.energy': 'Énergie', 'b.perSym': 'Unités par symbole',
  'b.public': 'Ton plateau est public : il annonce tes symboles préférés.',
  'b.ready': 'Deck prêt à jouer.', 'b.save': 'Enregistrer', 'b.delete': 'Supprimer',
  // boutique
  'shop.title': 'Boutique', 'cash.name': 'Billets',
  'cash.today': 'Gains du jour : {n} / {max}', 'cash.rule': '+{n} par victoire, {max} max par jour',
  'shop.packs': 'Paquets', 'shop.daily': 'Cartes du jour',
  'shop.pack.basic': 'Paquet classique', 'shop.pack.basic.sub': '5 cartes au hasard',
  'shop.pack.hero': 'Paquet héros', 'shop.pack.hero.sub': '5 cartes, dont 1 exclusive à ton héros',
  'shop.pack.mega': 'Méga paquet', 'shop.pack.mega.sub': '12 cartes, dont au moins 1 rayée ou mieux',
  'shop.skins': 'Skins de héros', 'shop.skins.sub': 'Change le look de ton héros en combat. Aucun effet sur le jeu.',
  'skin.magma': 'Colosse de magma', 'skin.tortue': 'Colosse tortue', 'skin.neon': 'Assassin néon', 'skin.givre': 'Druide du givre',
  'shop.finishes': 'Finitions de cartes', 'shop.finishes.sub': "Même carte, même effet : seule l'apparence change.",
  'fin.normal': 'Normale', 'fin.stripe': 'Rayée', 'fin.holo': 'Holographique', 'fin.full': 'Full art',
  'fin.fullHint': 'Survole pour lire le texte', 'shop.packOnly': 'En paquet seulement', 'shop.base': 'De base',
  'shop.odds': 'Chances de drop', 'shop.odds.sub': "Tirées pour chaque carte d'un paquet.",
  'odds.all': 'Toutes les cartes', 'odds.units': 'Unités et cartes de héros', 'odds.oneIn': '1 carte sur {n}',
  'odds.mega': 'Méga paquet : au moins 1 carte rayée ou mieux.',
  'odds.note': 'Une carte qui tire Full art sans y avoir droit devient Holographique.',
  'shop.best': 'Meilleure offre', 'shop.buy': 'Acheter',
  'shop.mock': "Maquette : les achats ouvriront avec les paquets. Pour l'instant, toutes les cartes sont débloquées.",
  // paramètres
  'set.title': 'Paramètres', 'set.sfx': 'Effets sonores', 'set.music': 'Musique', 'set.lang': 'Langue',
  'set.saved': 'Réglages enregistrés sur cet appareil.',
  'set.inGame': 'Le chrono continue pendant ce temps.', 'set.resume': 'Reprendre',
  // fin de partie
  'end.cash': '+{n} billets', 'end.cashCap': 'Limite de {max} par jour atteinte : reviens demain.',
  'end.win': 'Victoire', 'end.draw': 'Égalité parfaite', 'end.forfeit': 'Abandon', 'end.loss': 'Défaite',
  'end.vs': '{a} contre {b}', 'end.byForfeit': 'abandon à la manche {r}', 'end.byTime': 'fin du chrono, aux PV',
  'end.byKO': 'KO à la manche {r}, {time} de jeu',
  'end.wins': 'duels gagnés', 'end.ties': 'égalités', 'end.losses': 'duels perdus', 'end.dealt': 'dégâts infligés',
  'end.syms': 'Tes symboles', 'end.hint': "Un joueur qui lit ces barres saura quoi contrer. Varier, c'est survivre.",
  'end.again': 'Rejouer',
  // abandon
  'ff.title': 'Voulez-vous vraiment abandonner ?',
  'ff.text': 'La partie compte comme une défaite. Le chrono continue pendant que tu réfléchis.',
  'ff.no': 'Non, je reste', 'ff.yes': 'Oui', 'ff.yesArmed': 'Oui, abandonner',
  // zoom
  'zoom.close': 'Clique à côté ou Échap pour fermer',
  // combat
  'g.quitTuto': 'Quitter le tuto', 'g.round': 'Manche {r} / {n}',
  'g.you': 'Toi', 'g.youLow': 'toi', 'g.bot': 'Bot {d}', 'g.botLow': 'bot {d}',
  'g.mull.title': 'Ta main de départ', 'g.mull.text': 'Clique les cartes que tu veux remplacer. Elles repartent dans le deck.',
  'g.mull.replace': 'Remplacer', 'g.mull.foe': 'En face :', 'g.mull.go': "C'est parti",
  'g.choose': 'Choisis', 'g.hurry': 'Vite !', 'g.reveal': 'Révélation',
  'g.soundSet': 'Paramètres du son', 'g.forfeit': 'Abandonner', 'g.forfeitTip': 'Abandonner (Échap)',
  'g.noEnergyBoth': 'Pas assez d’énergie pour les deux cartes',
  'g.passive': 'Passif · {name}', 'g.energy': 'Énergie', 'g.momentum': 'Élan +{n}',
  'g.ult.armed': ' · activé', 'g.ult.readyKey': ' · prêt (U)', 'g.ult.ready': ' · prêt',
  'g.lastMoves': 'Derniers coups', 'g.none': 'aucun',
  'g.resonance': 'Résonance {sym}', 'g.guard': 'Garde', 'g.guardLetter': 'G',
  'g.unit.golem': 'Gagne en Pierre : +2 dégâts',
  'g.unit.dryade': 'Gagne en Feuille : soin 3',
  'g.unit.faucheur': 'Gagne en Ciseaux : 2 dégâts',
  'g.unit.sentinelle': 'Garde : protège le héros',
  'g.myTrap': 'Ton piège : {sym}', 'g.foeTrapTip': 'Piège posé sur un symbole secret',
  'g.trapOn': 'Piège {sym}', 'g.trapHidden': 'Piège ?',
  'g.ghostTip': 'Glisse-la ailleurs ou dans ta main',
  'g.foeDeck': 'Deck adverse', 'g.myDeck': 'Ton deck',
  'g.foeDeckTip': 'Adversaire : {n} cartes dans son deck',
  'g.myDeckTip': 'Toi : {n} cartes dans ton deck · {d} à remélanger',
  'g.foeHandTip': 'Adversaire : {h} en main · {n} au deck\nToi : {m} au deck · {d} à remélanger',
  'g.trapAsk': 'Quel symbole l’adversaire va-t-il jouer ?', 'g.hover': 'Survole une carte pour la lire.',
  'g.beats': '{a} bat {b} (touche {n})',
  'g.stagedTip': 'Glisse-la dans ta main pour la reprendre', 'g.dropZone': 'Glisse<br>une carte',
  'g.on': 'sur {sym}', 'g.pickSym': 'choisis un symbole', 'g.hero': 'héros',
  'g.sudden': 'Mort subite', 'g.lastRound': 'Dernière manche', 'g.suddenTag': 'Mort subite · dégâts ×1,5',
  'g.randomSym': 'Temps écoulé : symbole au hasard', 'g.timeUp': 'Temps écoulé',
  'g.ambush': 'Embuscade !', 'g.tie': 'Égalité', 'g.won': 'Gagné', 'g.lost': 'Perdu',
  'g.feintWin': 'Feinte gagnante', 'g.feintFoe': 'Feinte adverse',
  // textes produits par le moteur (traduits à l'affichage)
  'eng.sentinel': 'La Sentinelle intercepte !',
  'eng.noCard': 'Carte absente', 'eng.noEnergy': 'Pas assez d’énergie', 'eng.boardFull': 'Plateau plein (3 unités)',
  'eng.needUnit': 'Cible une unité adverse', 'eng.badTarget': 'Cible invalide', 'eng.relicActive': 'Relique déjà active',
  'eng.deckSize': 'Le deck doit contenir {a} cartes ({b} actuellement).', 'eng.unknown': 'Carte inconnue : {a}.',
  'eng.reserved': '{a} est réservée à {b}.', 'eng.maxCopies': '{a} : {b} exemplaires maximum.',
  // tutoriel
  'tuto.header': 'Tutoriel · {n} / {total}', 'tuto.yourTurn': 'À toi de jouer', 'tuto.next': 'Suivant',
  'tuto.go': 'C’est parti', 'tuto.launch': 'Lancer la manche', 'tuto.finish': 'Terminer',
  'tuto.1.1': 'Bienvenue dans l’arène ! Pendant ce tutoriel, <b>le temps est figé</b> : prends le temps de lire.',
  'tuto.1.2': 'Voici <b>ton héros, le Colosse</b>. Il a 22 PV. Son symbole est <b>Pierre</b> : il inflige +2 dégâts quand il gagne avec.',
  'tuto.1.3': 'En face, <b>l’Assassin</b>, joué par le bot. Fais tomber ses PV à 0 pour gagner.',
  'tuto.1.4': 'Le cœur du jeu : <b>Pierre bat Ciseaux, Ciseaux bat Feuille, Feuille bat Pierre</b>. Chaque manche, vous choisissez un symbole en secret. Le gagnant du duel inflige 5 dégâts.',
  'tuto.1.5': 'L’Assassin aime les Ciseaux. <b>Choisis Pierre.</b>',
  'tuto.1.6': 'Ton symbole apparaît dans l’arène. Le bot ne le verra qu’à la révélation, et tu peux changer d’avis jusqu’à la fin du chrono.',
  'tuto.1.7': 'Voici ton <b>énergie</b> : 2 éclairs. Elle remonte de 1 à chaque manche (5 au maximum). Le chiffre en haut à gauche d’une carte est son coût.',
  'tuto.1.8': '<b>Glisse la Sentinelle sur un emplacement</b> de ton plateau. Elle coûte 2, tu as 2 d’énergie.',
  'tuto.1.9': 'Une unité par manche, 3 au maximum sur le plateau. La Sentinelle a <b>Garde</b> : quand tu perds un duel, c’est elle qui encaisse à la place de ton héros.',
  'tuto.1.10': 'Une manche dure <b>12 secondes</b> : 9 pour choisir, puis 3 de révélation où tout se résout. Lance la manche et regarde !',
  'tuto.2.1': '<b>Gagné !</b> Pierre bat Ciseaux : 5 dégâts, +2 car Pierre est le symbole du Colosse.',
  'tuto.2.2': 'Le bot a posé une <b>Dryade</b>. Tu peux viser une unité au lieu du héros : <b>clique sur la Dryade</b>.',
  'tuto.2.3': 'Tu as maintenant <b>4 d’énergie</b>. <b>Glisse le Golem</b> (3) sur un emplacement libre.',
  'tuto.2.4': 'En plus de l’unité, tu peux jouer <b>une autre carte</b> si l’énergie suffit : 3 + 1 = 4. <b>Glisse l’Éclair</b> dans la zone de carte.',
  'tuto.2.5': 'L’Éclair fera 2 dégâts à ta cible, la Dryade, quel que soit le duel. Maintenant, <b>choisis Pierre</b> pour profiter du Golem.',
  'tuto.2.6': 'Prêt ? Le bot a vu que tu aimes Pierre…',
  'tuto.3.1': '<b>Perdu</b> : le bot a lu ton jeu et joué Feuille. Heureusement, ta <b>Sentinelle a encaissé à ta place</b>, puis elle est tombée.',
  'tuto.3.2': 'Sa Dryade l’a soigné : c’est sa <b>Résonance</b>, un bonus quand on gagne avec le symbole de l’unité. Ton Golem donne +2 dégâts quand tu gagnes avec Pierre.',
  'tuto.3.3': 'Les <b>derniers coups</b> de chacun sont publics. Lire les habitudes de l’adversaire (et varier les tiennes), c’est tout le jeu.',
  'tuto.3.4': 'Un <b>piège</b> se pose en secret sur un symbole. <b>Glisse l’Embuscade</b> dans la zone de carte.',
  'tuto.3.5': 'Choisis le symbole piégé : <b>Ciseaux</b>. Si le bot joue Ciseaux, cette manche ou plus tard, il subit 3 dégâts.',
  'tuto.3.6': 'Et pour le duel, <b>choisis Pierre</b>.',
  'tuto.3.7': 'Ta cible est revenue sur le héros adverse : elle se remet à zéro à chaque manche.',
  'tuto.4.1': '<b>Gagné</b> : le bot a joué Ciseaux, ton Embuscade l’a touché et ton Golem a ajouté +2 dégâts ! Un piège mal lu, lui, reste posé jusqu’à ce qu’il se déclenche.',
  'tuto.4.2': 'Chaque duel remplit ta <b>jauge d’ultime</b>. Pour le tuto, on l’a remplie d’un coup. <b>Clique dessus</b> pour lancer Séisme : 3 dégâts à toutes les unités adverses et 2 au héros.',
  'tuto.4.3': 'Le chrono de la partie : <b>3:00</b>. Les 3 dernières manches sont en <b>mort subite</b> (dégâts ×1,5). Sans KO, le héros qui a le plus de PV gagne.',
  'tuto.4.4': 'Finis-le : <b>choisis Pierre</b> !',
  'tuto.4.5': 'Tout est prêt.',
  'tuto.end.1': '<b>KO !</b> Ton ultime et ton duel ont fait tomber l’Assassin.',
  'tuto.end.2': 'En vraie partie, tu pourras aussi <b>remplacer des cartes de ta main de départ</b>, et le bot ne te fera pas de cadeau. Lis-le, surprends-le, et bonne chance !',
};

export type UiKey = keyof typeof ui;

export const cards: CardTexts = Object.fromEntries(Object.values(CARDS).map(c => [c.id, { name: c.name, text: c.text }]));

export const heroes: HeroTexts = {
  colosse: { ...pick('colosse'), short: 'Colosse' },
  assassin: { ...pick('assassin'), short: 'Assassin' },
  druide: { ...pick('druide'), short: 'Druide' },
};
function pick(id: keyof typeof HEROES) {
  const h = HEROES[id];
  return { name: h.name, passive: h.passive, ultName: h.ultName, ultText: h.ultText };
}

/** Mots-clés : en gras sur les cartes, définis dans la bulle du zoom de la collection. */
export const keywords: Record<string, string> = {
  'Résonance': "Effet bonus de l'unité, déclenché chaque fois que tu gagnes le duel avec le symbole indiqué.",
  'Garde': 'Protège ton héros : les attaques du duel qui le visent frappent d’abord cette unité.',
  'Relique': 'Reste en jeu toute la partie et applique son effet en continu.',
  'Piège': 'Carte posée en secret, déclenchée quand l’adversaire fait le bon choix.',
};
