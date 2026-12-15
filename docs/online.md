# Jeu en ligne : comptes, parties rapides et classées, amis, défis

Ce document suit la convention de `concept.md` : fonctionnement, intérêt, interactions, risques, priorité.
La deuxième partie explique comment l'entretenir.

## 1. Ce que voit le joueur

- **Compte** : e-mail + mot de passe, puis un pseudo unique (3 à 16 caractères). Sans compte, on joue contre le bot comme avant.
- **Partie rapide** : file d'attente, adversaire de niveau proche. Une cote cachée existe (pour bien apparier) mais aucun rang n'est affiché.
- **Partie classée** : même file, mais la cote compte. 5 matchs de placement, puis un rang (Bronze III → Champion, Gladiateur = top 50 Champion).
- **Amis** : ajout par pseudo, demande à accepter. Pour chaque ami : en ligne / en partie / hors ligne, sa cote classée, et le bilan **victoires / défaites / nuls** entre vous deux (toutes parties confondues).
- **Défi** : on peut défier tout ami qui n'est pas déjà en partie (60 s pour accepter). S'il semble hors ligne, le défi part quand même et l'attend. La partie amicale ne change aucune cote.
- **Classement** : les 100 meilleurs de la saison (après les placements), et sa propre place.

## 2. Fonctionnement

### Le serveur est l'arbitre

Le navigateur n'est jamais cru sur parole. Il envoie seulement ses intentions (symbole, cible, cartes) :

1. les choix passent par des fonctions de la base de données (`submit_choice`, `submit_mulligan`) qui vérifient le joueur, la partie et le chrono ;
2. à la fin de chaque chrono, la fonction serveur `match` (Supabase Edge Function) rejoue la manche avec **le même moteur** que le jeu (`src/engine`, empaqueté dans `supabase/functions/match/core.js`), enregistre tout en une seule opération et renvoie à chaque joueur **sa** vue ;
3. la vue d'un joueur ne contient jamais la main ni la pioche adverses, ni la graine du hasard, ni le symbole d'un piège adverse non déclenché.

Le calendrier est fixe (comme contre le bot) : face-à-face 3,5 s, mulligan 15 s, 5,6 s d'animation, puis 15 manches de 12 s (9 s de choix). Un joueur qui n'a rien choisi joue un symbole au hasard (tiré par le serveur), sans carte. Un choix envoyé jusqu'à 0,6 s après la fin du chrono compte encore (latence).

Si un joueur ferme l'onglet, la partie continue sans lui ; il la retrouve en revenant sur le jeu. S'il abandonne, l'autre gagne.

### Matchmaking

La file est une table de la base. À chaque tentative, on cherche l'adversaire dont la cote est la plus proche dans une fenêtre qui s'élargit avec l'attente : ±150 points, +25 par seconde, puis n'importe qui après 30 s. Un joueur qui ne donne plus signe de vie depuis 12 s sort de la file. Un joueur ne peut être que dans une partie à la fois.

### Présence des amis et défis

Deux sources, pour ne jamais bloquer un défi à tort :

1. le temps réel (canal `lobby`) dit instantanément qui est au menu ou en file ;
2. la base : le jeu ouvert appelle `heartbeat()` toutes les 30 s ; `friends_list()` en déduit « en ligne » (signe de vie depuis moins de 75 s) et « en partie » (présent dans `active_players`). La table `presence` n'est lisible par personne directement.

Le bouton Défier n'est grisé que si l'ami est **en partie**. Toutes les 5 s, le jeu vérifie aussi par la base les défis reçus et la réponse à son propre défi : si le temps réel décroche (onglet en veille, réseau d'entreprise, etc.), le défi arrive quand même.

### Cote : Glicko-2

On utilise Glicko-2 (`src/engine/glicko2.ts`, vérifié sur l'exemple officiel de Glickman) :

- départ 1200, incertitude 350 : les premières parties font beaucoup bouger la cote (environ ±160), puis de moins en moins ;
- l'incertitude ne descend jamais sous 50 : un habitué bouge toujours un peu ;
- elle remonte doucement quand on ne joue pas (par jour d'absence) ;
- la partie rapide et la partie classée ont chacune leur cote ;
- nouvelle saison : la cote est rapprochée de 1200 (de moitié) et l'incertitude remonte, on refait les placements.

Les rangs viennent de `src/engine/ranks.ts` (déjà utilisés par l'écran de classement).

## 3. Intérêt stratégique

- Le cœur reste la lecture de l'adversaire : un humain n'est pas le bot, ses habitudes changent.
- Glicko-2 apparie des niveaux proches, ce qui garde des parties serrées et vise la cible du jeu (un bien meilleur joueur gagne ~65 à 75 %, pas 95 %).
- Le bilan entre amis donne une rivalité directe, comme les défis entre amis des jeux de cartes ou d'échecs en ligne.

## 4. Interactions avec le reste du jeu

- Les decks construits sont acceptés ; un deck invalide est remplacé par celui du héros (même règle que le moteur).
- Les cosmétiques (avatar, cadre, titre) sont envoyés au profil et visibles par l'adversaire.
- Les statistiques locales (profil) continuent de compter les parties en ligne.

## 5. Risques à surveiller

- **Hasard pour les absents** : un joueur qui ne choisit jamais joue au hasard, ce qui gagne parfois. Si ça devient un abus, compter les manches sans choix et donner la défaite après 3 manches vides.
- **Cote trop nerveuse au début** : ±160 points sur les premières parties est normal en Glicko-2 ; si les joueurs trouvent ça frustrant, baisser `startRd`.
- **Peu de joueurs** : la file accepte n'importe quel adversaire après 30 s pour ne pas attendre indéfiniment.
- **Mot de passe oublié** : pas encore d'écran ; il faudra régler l'adresse du site dans Supabase (Auth > URL Configuration) avant de l'ajouter.

## 6. Priorité

Priorité 2 de la feuille de route (« 1v1 en ligne entre amis ») et une bonne partie de la priorité 4 (ranked, Glicko-2, placements, rangs, saisons). Prochaines étapes possibles : boosters et collection enregistrés sur le compte (aujourd'hui dans le navigateur, voir `boosters.md`), historique des parties, revanche directe, abandon automatique des absents, saisons datées.

---

## Entretien (pour les développeurs et pour Claude)

### Où est quoi

```
src/server/        Arbitre pur (aucun accès réseau) : match.ts (déroulement, masquage), rating.ts (cotes)
src/net/           Côté navigateur : compte, appels à la base, présence en ligne, partie en ligne
supabase/migrations/   Tables et fonctions SQL (dans l'ordre des noms de fichiers)
supabase/functions/match/   Fonction serveur ; core.js est GÉNÉRÉ depuis src/server
supabase/tests/    Tests de la base (lancés par scripts/test-db.sh et par la CI)
```

Projet Supabase : `rps-arena` (référence `fsbfzituogfsbsxgagru`). L'adresse et la clé publique sont dans `src/net/config.ts` : elles sont faites pour être publiques. **Aucune clé secrète ne doit jamais être écrite dans le dépôt** (il est public).

### Règles

- Modifier `src/server` ou `src/engine` → `npm run build:server` pour régénérer `core.js` (la CI échoue s'il n'est pas à jour), puis redéployer la fonction `match` avec `verify_jwt` désactivé (la fonction vérifie elle-même le joueur).
- Changer la base → **nouveau** fichier de migration (ne jamais modifier une migration déjà appliquée), un test dans `supabase/tests/online.test.sql`, `npm run test:db`, puis l'appliquer au projet Supabase.
- Toute nouvelle fonction SQL est fermée par défaut : écrire explicitement `revoke execute ... from public, anon, authenticated` puis `grant` seulement à qui en a besoin.
- Nouvelle saison : ajouter une ligne dans la table `seasons` (numéro suivant, nom, date de début). Elle démarre toute seule à cette date.
- Les durées du calendrier existent en double (TypeScript et SQL) : un test vérifie qu'elles concordent.
