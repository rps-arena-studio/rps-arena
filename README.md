# RPS Arena

Duel 1v1 de Pierre-Feuille-Ciseaux stratégique : héros, unités, cartes, choix simultanés, parties de 3 à 4 minutes.
Jouable contre un bot (3 niveaux) et en ligne : parties rapides et classées, amis, défis, classement (voir [docs/online.md](docs/online.md)).

**Jouer** : https://rps-arena-studio.github.io/rps-arena/

**Contribuer sans rien installer** : ouvrir le dépôt dans https://claude.ai/code et demander ce que vous voulez. Voir [CONTRIBUTING.md](CONTRIBUTING.md).

## Lancer le jeu

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # tests du moteur, de l'arbitre en ligne + rapport d'équilibrage
npm run test:db      # tests de la base de données (Postgres local requis)
npm run build:server # régénère supabase/functions/match/core.js après un changement du moteur
npm run build        # build web dans dist/
npm run build:single # un seul fichier HTML autonome dans dist-single/
```

Contrôles : `1` `2` `3` (ou `A` `Z` `E`) pour le symbole, clic sur un ennemi pour la cible, clic sur une carte pour la jouer, `U` (ou clic sur ton portrait) pour l'ultime. Pas de validation : chaque manche dure 12 s, la partie 3:00.

## Organisation du code

```
src/
  engine/        Règles pures en TypeScript, sans rendu (réutilisables côté serveur)
    types.ts     Types, constantes de règles (dégâts, énergie, timings)
    data.ts      Héros et cartes : c'est ici qu'on équilibre
    engine.ts    newGame / startRound / resolveRound (déterministe, renvoie les étapes à animer)
    ai.ts        Bot : simule ses coups, joue un mélange difficile à lire, 3 niveaux (réglages dans LEVELS)
    ai-read.ts   Bot : repère les habitudes de l'adversaire à partir des symboles révélés
    ai-value.ts  Bot : chances de victoire d'une position (poids appris, ai-weights.ts)
    rng.ts       Aléatoire à graine (replays, tests, arbitrage serveur)
    glicko2.ts   Cote Glicko-2 (parties rapides et classées)
  server/        Arbitre des parties en ligne (pur, testé ; empaqueté pour Supabase)
  net/           Compte, amis, défis, file d'attente, partie en ligne (côté navigateur)
  ui/            Rendu DOM + CSS 3D, fond WebGL, particules, sons synthétisés
  main.ts        Menus, sélection du héros, écran de fin
tests/           Vitest : règles, arbitre en ligne, Glicko-2, simulation d'équilibrage
supabase/        Base de données (migrations SQL + tests) et fonction serveur `match`
scripts/         Outils de simulation
```

Principe : le moteur ne connaît pas l'affichage. En ligne, le serveur (Supabase) fait tourner le même moteur et les navigateurs ne font qu'afficher les étapes.

## Équilibrage

`npm test -- balance` simule des milliers de parties bot contre bot et affiche les taux de victoire par héros et par niveau de bot.
`npx vite-node scripts/train-bot.mjs` réentraîne le bot : à relancer après un changement de règles ou de chiffres.
Les valeurs à modifier sont dans `src/engine/data.ts` (cartes, PV des héros) et `RULES` dans `src/engine/types.ts`.

## Feuille de route

1. Jouer au proto, noter ce qui est fun ou frustrant, ajuster les chiffres.
2. ~~1v1 en ligne~~ : fait (parties rapides et classées, amis, défis, Glicko-2, placements, saisons).
3. Deckbuilding, nouvelles cartes, sons et animations.
4. Compléter le ranked : historique des parties, revanche, saisons datées.
5. Version Steam via Electron ou Tauri autour du même build web.

## Travailler à deux

Voir [CONTRIBUTING.md](CONTRIBUTING.md). Le document de conception d'origine est dans [docs/concept.md](docs/concept.md), les consignes pour Claude dans [CLAUDE.md](CLAUDE.md).
