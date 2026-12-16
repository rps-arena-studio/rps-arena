# CLAUDE.md — RPS Arena

Jeu vidéo développé par deux amis (Lilian et son associé), en français. Réponds et commente en français.

## Le jeu

Duel 1v1 de Pierre-Feuille-Ciseaux stratégique, parties de 3 à 4 minutes, navigateur d'abord puis Steam.
Chaque manche : les deux joueurs choisissent en secret un symbole, une cible (héros ou unité adverse), au plus une unité (posée sur l’emplacement de leur choix) et au plus une autre carte (sort, piège ou relique), dans la limite de leur énergie, puis tout est révélé et résolu.
Héros (Colosse/Pierre, Assassin/Ciseaux, Druide/Feuille), 3 unités max par joueur, deck de 12 cartes (unités, sorts, pièges, reliques), ultime, mort subite à 3:00.

Principe absolu : **le Pierre-Feuille-Ciseaux reste le cœur du jeu**. Une carte ne doit jamais rendre le choix du symbole secondaire. Le skill vient de la lecture de l'adversaire, pas de la collection. Cible : un bien meilleur joueur gagne ~65 à 75 % du temps, pas 95 %.
Le jeu doit rester original : ne recopier aucun jeu existant (noms, visuels, cartes).

## Architecture

- `src/engine/` : règles pures en TypeScript, **sans aucun import DOM**. Déterministe (RNG à graine dans `rng.ts`). Ce code tournera côté serveur pour le jeu en ligne : garder cette séparation.
  - `types.ts` : types et constantes (`RULES`, `TIMING`).
  - `data.ts` : héros et cartes. Équilibrage ici.
  - `engine.ts` : `newGame`, `startRound`, `resolveRound(state, choices, elapsed)` qui mute l'état et renvoie des `Step` (événement + instantané) que l'UI anime.
  - `ai.ts` : bot (prédiction à partir de l'historique public).
- `src/server/` : arbitre des parties en ligne, pur et testé (`match.ts` : calendrier, `advance`, masquage des infos secrètes ; `rating.ts` : Glicko-2 via `src/engine/glicko2.ts`). Empaqueté par `npm run build:server` dans `supabase/functions/match/core.js` (fichier généré, la CI vérifie qu'il est à jour).
- `src/net/` : côté navigateur du jeu en ligne (compte, RPC, présence, `NetMatch`). Config publique dans `config.ts`.
- `supabase/` : migrations SQL (tables, RLS, fonctions : file d'attente, amis, défis, envoi des choix, classement), tests SQL (`npm run test:db`), fonction serveur `match`. Projet Supabase `fsbfzituogfsbsxgagru`. Détails et règles d'entretien : `docs/online.md`.
- `src/ui/` : rendu DOM + CSS 3D sur une scène fixe 1280x720 mise à l'échelle, fond WebGL (`background.ts`), particules (`fx.ts`), sons synthétisés (`audio.ts`), icônes SVG maison (`icons.ts`, en secours).
- Graphismes : sprites pixel art dans `src/assets/sprites/` (`sprites.ts`), fabriqués par `scripts/art/` à partir de `art/sprites.json` ; combat et animations par code dans `src/combat.css`. Voir `docs/graphismes.md`.
- `src/main.ts` : menus, sélection du héros, écran de fin.
- `tests/` : Vitest. `engine.test.ts` = règles ; `balance.test.ts` = rapport d'équilibrage par simulation bot contre bot.

## Commandes

```bash
npm install
npm run dev           # serveur local
npm run typecheck
npm test              # règles + simulation d'équilibrage
npm test -- balance   # seulement le rapport d'équilibrage
npm run test:db       # tests de la base (Postgres local)
npm run build:server  # régénère core.js de la fonction serveur
npm run build:single  # un seul fichier HTML jouable (dist-single/)
npm run art           # génère / convertit les sprites manquants (art/sprites.json)
```

## Règles de travail

Les deux associés travaillent surtout depuis claude.ai/code, sans terminal : c'est toi qui fais tout le travail Git.

- Toujours une branche (`feat/...`, `fix/...`, `balance/...`) + une Pull Request, jamais de push sur `main`.
- Avant d'ouvrir la PR : `npm run typecheck` et `npm test` doivent passer. Explique la PR simplement, en français, avec « comment tester ».
- Quand l'utilisateur dit « fusionne » et que la CI est verte : squash-merge. Le workflow `deploy.yml` publie alors le jeu sur https://rps-arena-studio.github.io/rps-arena/.
- Pour un aperçu jouable d'une branche : `npm run build:single` puis publier `dist-single/index.html` comme artifact.
- Toute nouvelle règle : un test dans `tests/engine.test.ts`. Tout changement de chiffres : `npm test -- balance`, avant / après dans la PR.
- Nouvelle mécanique : expliquer fonctionnement, intérêt stratégique, interactions, risques d'équilibrage, priorité (convention de `docs/concept.md`). Faire grandir le jeu par étapes.
- Jeu en ligne : le dépôt est public, **jamais de clé secrète dans le code**. Changement de base = nouvelle migration + test SQL + `revoke`/`grant` explicites pour toute nouvelle fonction. Changement de `src/engine` ou `src/server` = `npm run build:server` puis redéployer la fonction `match` (`verify_jwt` désactivé).
- Les utilisateurs ne sont pas forcément développeurs : évite le jargon, propose la prochaine étape.

## Où on en est (v0.2)

Fait : moteur complet, 3 héros, 14 cartes, bot 3 niveaux, interface arcade jouable, tests, CI, déploiement automatique.
En ligne (Supabase) : comptes, parties rapides et classées avec matchmaking, arbitre serveur, amis + bilan V/D/N, défis (présence par la base + secours toutes les 5 s), Glicko-2, placements, rangs, saisons, classement.
Boosters cosmétiques (finitions Rayée / Holo / Full art, animation d'ouverture, collection) : `docs/boosters.md`. Collection et billets encore stockés dans le navigateur.
Prochaines étapes, dans l'ordre :
1. Faire jouer des humains en ligne, ajuster les chiffres (le Druide est un peu fort contre l'Assassin).
2. Compléter le ranked : historique des parties, revanche, défaite auto des absents, mot de passe oublié.
3. Deckbuilding simple, nouvelles cartes, sons et animations ; collection et billets sur le compte en ligne.
4. Build Steam via Electron ou Tauri.
