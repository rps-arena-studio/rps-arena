# Travailler à deux sur RPS Arena

## Installer une fois

1. Installer [Git](https://git-scm.com/downloads) et [Node.js 22 LTS](https://nodejs.org/).
2. Accepter l'invitation à l'organisation GitHub `rps-arena-studio` (mail ou https://github.com/orgs/rps-arena-studio/invitation).
3. Cloner et lancer :

```bash
git clone https://github.com/rps-arena-studio/rps-arena.git
cd rps-arena
npm install
npm run dev      # ouvre http://localhost:5173
npm test         # doit passer avant chaque PR
```

## La règle d'or : jamais directement sur `main`

`main` contient toujours une version qui marche. Chaque changement passe par une branche et une pull request (PR).

```bash
git checkout main
git pull                       # récupérer le travail de l'autre
git checkout -b feat/mode-en-ligne
# ... coder, tester ...
git add -A
git commit -m "Ajoute le lobby en ligne"
git push -u origin feat/mode-en-ligne
```

Puis ouvrir la PR sur GitHub (le lien s'affiche après le `push`).

- Noms de branches : `feat/...` (nouveauté), `fix/...` (bug), `balance/...` (chiffres), `art/...` (visuel, sons).
- La CI (GitHub Actions) vérifie automatiquement types, tests et build sur chaque PR. Elle doit être verte.
- **Relecture croisée** : celui qui n'a pas écrit la PR la relit, joue une partie avec, puis fusionne (« Squash and merge »).
- Petites PR fréquentes plutôt qu'une énorme : moins de conflits.

## Se répartir le travail

Pour éviter de modifier les mêmes fichiers en même temps :

| Zone | Fichiers |
| --- | --- |
| Règles et équilibrage | `src/engine/` (`data.ts` pour les chiffres) |
| Interface, effets, sons | `src/ui/`, `src/style.css` |
| Menus | `src/main.ts` |

Notez qui fait quoi dans les Issues GitHub du dépôt (une Issue par tâche, assignée à quelqu'un).

## Conflit Git ?

```bash
git checkout ma-branche
git pull origin main     # Git indique les fichiers en conflit
# ouvrir les fichiers, garder la bonne version, supprimer les marqueurs <<<<<<< >>>>>>>
git add -A && git commit
git push
```

Claude Code sait aussi le faire : « résous les conflits avec main sur ma branche ».

## Travailler avec Claude

Le fichier `CLAUDE.md` à la racine explique le projet à Claude (Claude Code, ou un projet claude.ai relié au dépôt). Demandez-lui de travailler sur une branche et d'ouvrir une PR, jamais de pousser sur `main`.
