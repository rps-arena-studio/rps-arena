# Boosters et finitions de cartes

Ce document suit la convention de `concept.md` : fonctionnement, intérêt, interactions, risques, priorité.

## 1. Fonctionnement

**Les boosters sont purement cosmétiques.** Les 14 cartes restent jouables par tout le monde, dès la première partie. Un booster ne donne que des **finitions**, c'est-à-dire l'habillage d'une carte :

| Finition | Chance par carte | Particularité |
|---|---|---|
| Normale | 87 % | tout le monde l'a déjà |
| Rayée | 10 % | rayures diagonales |
| Holographique | 2,8 % | reflet irisé qui bouge |
| Full art | 0,2 % | illustration en grand ; seulement les unités et les cartes de héros (sinon elle devient Holographique) |

Trois paquets dans la boutique, payés avec les billets gagnés en jouant (+25 par victoire, 100 par jour au plus) :

- **Paquet classique** (100 billets) : 5 cartes au hasard.
- **Paquet héros** (150) : 5 cartes, dont la première est une carte exclusive du héros choisi.
- **Méga paquet** (300) : 12 cartes, au moins une Rayée.

Règles qui évitent la frustration :

- **Filet anti-malchance** : au plus tard au 10e paquet sans Holographique, la dernière carte du paquet est Holographique. Le compteur est affiché dans la boutique.
- **Doublons remboursés** : une finition déjà possédée rend des billets (Normale 4, Rayée 25, Holo 60, Full art 250).
- **Cartes du jour** : trois finitions précises à acheter directement (Rayée 150, Holographique 400), qui changent chaque jour. On n'est jamais obligé de passer par le hasard.
- Les chances exactes sont écrites dans la boutique.

Dans la **collection**, un clic sur une carte montre ses finitions : on choisit celle affichée en partie (par défaut, la plus rare possédée). L'adversaire en ligne ne la voit pas encore.

### L'ouverture

Tout est dans la DA du jeu (pixel art, animations par paliers, pas de flou ni de dégradés lisses) :

1. le sachet tombe sur la table ; s'il cache une Holographique, son liseré scintille ; s'il cache une Full art, il tremble et luit d'or ;
2. clic (ou Espace) : il se secoue, se déchire, éclat de particules ;
3. les cartes sont distribuées face cachée, triées de la plus commune à la plus rare : **la meilleure se retourne en dernier** ;
4. clic sur une carte pour la retourner. Une carte rare tremble avant de se révéler ; une Full art déclenche un flash blanc, des rayons et la bannière « FULL ART ! » ;
5. étiquettes « NOUVEAU » ou « +billets » pour les doublons, bouton « Tout révéler », puis un résumé avec « Voir la collection » et « Encore un ».

## 2. Intérêt

- Donner un but aux billets gagnés en jouant et une raison de revenir, **sans jamais acheter de puissance** : le skill vient de la lecture de l'adversaire, pas de la collection (principe absolu du jeu).
- La montée en tension (sachet qui trahit sa rareté, meilleure carte en dernier) crée le moment fort sans rien changer au gameplay.

## 3. Interactions avec le reste du jeu

- Les finitions apparaissent sur les cartes en main pendant les parties (contre le bot comme en ligne).
- Les billets sont les mêmes que pour les skins de héros.
- Le moteur (`src/engine`) et l'arbitre serveur ne sont pas touchés : aucune carte, aucun chiffre de jeu ne change.

## 4. Risques à surveiller

- **Collection stockée dans le navigateur** (comme les billets) : changer d'appareil ou vider le navigateur la perd, et un joueur bricoleur peut se donner des finitions. Sans conséquence sur le jeu (cosmétique), mais à déplacer sur le compte en ligne avant toute vente réelle.
- **Paiement réel** : aucun pour l'instant. Si un jour les billets s'achètent, il faudra afficher les chances (déjà fait), respecter les lois sur les « loot boxes » (certains pays les interdisent aux mineurs), et garder l'achat direct des cartes du jour.
- **Inflation des billets** : si les joueurs ont tout trop vite, baisser le remboursement des doublons ou ajouter des finitions.

## 5. Priorité

Priorité 5 (univers et contenu) de `concept.md`, version simple. Étape suivante : enregistrer collection et billets sur le compte en ligne et montrer la finition à l'adversaire.

## Où est le code

- `src/ui/packs.ts` : règles pures (tirage, filet anti-malchance, remboursements, collection), testées dans `tests/packs.test.ts`.
- `src/ui/cosmetics.ts` : finitions et leurs chances.
- `src/ui/opening.ts` : animation d'ouverture.
- `src/main.ts` : boutique et collection.
