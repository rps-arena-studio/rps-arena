# CLAUDE.md — RPS Arena

Jeu vidéo développé par deux amis (Lilian et son associé), en français. Réponds et commente en français.

## Le jeu

Duel 1v1 de Pierre-Feuille-Ciseaux stratégique, parties de 3 à 4 minutes, navigateur d'abord puis Steam.
Chaque manche : les deux joueurs choisissent en secret un symbole, une cible (héros ou unité adverse) et au plus une carte, puis tout est révélé et résolu.
Héros (Colosse/Pierre, Assassin/Ciseaux, Druide/Feuille), 3 unités max par joueur, deck de 12 cartes (unités, sorts, pièges, reliques), ultime, mort subite à 3:00.

Principe absolu : **le Pierre-Feuille-Ciseaux reste le cœur du jeu**. Une carte ne doit jamais rendre le choix du symbole secondaire. Le skill vient de la lecture de l'adversaire, pas de la collection. Cible : un bien meilleur joueur gagne ~65 à 75 % du temps, pas 95 %.
Le jeu doit rester original : ne recopier aucun jeu existant (noms, visuels, cartes).

## Architecture

- `src/engine/` : règles pures en TypeScript, **sans aucun import DOM**. Déterministe (RNG à graine dans `rng.ts`). Ce code tournera côté serveur pour le jeu en ligne : garder cette séparation.
  - `types.ts` : types et constantes (`RULES`, `TIMING`).
  - `data.ts` : héros et cartes. Équilibrage ici.
  - `engine.ts` : `newGame`, `startRound`, `resolveRound(state, choices, elapsed)` qui mute l'état et renvoie des `Step` (événement + instantané) que l'UI anime.
  - `ai.ts` : bot (prédiction à partir de l'historique public).
- `src/ui/` : rendu DOM + CSS 3D sur une scène fixe 1280x720 mise à l'échelle, fond WebGL (`background.ts`), particules (`fx.ts`), sons synthétisés (`audio.ts`), icônes SVG maison (`icons.ts`). Pas d'assets externes.
- `src/main.ts` : menus, sélection du héros, écran de fin.
- `tests/` : Vitest. `engine.test.ts` = règles ; `balance.test.ts` = rapport d'équilibrage par simulation bot contre bot.

## Commandes

```bash
npm install
npm run dev           # serveur local
npm run typecheck
npm test              # règles + simulation d'équilibrage
npm test -- balance   # seulement le rapport d'équilibrage
npm run build:single  # un seul fichier HTML jouable (dist-single/)
```

## Règles de travail

- Toujours une branche + une PR, jamais de push sur `main`. Voir `CONTRIBUTING.md`.
- Toute nouvelle règle : un test dans `tests/engine.test.ts`.
- Tout changement de chiffres : lancer `npm test -- balance` et mettre l'avant / après dans la PR.
- Nouvelle mécanique : expliquer fonctionnement, intérêt stratégique, interactions, risques d'équilibrage, priorité (convention du document de conception).
- Le document de conception d'origine est `docs/concept.md` ; ne pas développer toutes les fonctionnalités d'un coup, faire grandir le jeu par étapes.

## Où on en est (v0.1)

Fait : moteur complet, 3 héros, 17 cartes, bot 3 niveaux, interface arcade jouable, tests, CI.
Prochaines étapes, dans l'ordre :
1. Faire jouer des humains, ajuster les chiffres (le Druide est un peu fort contre l'Assassin).
2. 1v1 en ligne entre amis : serveur Node autoritaire qui exécute `resolveRound`, lien d'invitation.
3. Deckbuilding simple, nouvelles cartes, sons et animations.
4. Ranked : Glicko-2, placements, rangs Bronze → Challenger, saisons.
5. Build Steam via Electron ou Tauri.
