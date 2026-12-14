# Travailler sur RPS Arena

**Jouer** : https://rps-arena-studio.github.io/rps-arena/ (mis à jour automatiquement à chaque fusion dans `main`).

## La façon simple : tout depuis Claude (rien à installer)

1. Ouvrir https://claude.ai/code et choisir le dépôt `rps-arena-studio/rps-arena`.
2. Demander ce qu'on veut, en français normal : « ajoute une carte Miroir qui… », « le Druide est trop fort, nerf-le », « rends les animations plus juteuses ».
3. Claude crée une branche, code, lance les tests et ouvre une Pull Request.
4. Quand la CI est verte, dire à Claude « fusionne » (ou cliquer « Squash and merge » sur GitHub). Deux minutes plus tard, le jeu en ligne est à jour.

Pour tester une PR avant de fusionner : demander à Claude « publie un aperçu jouable de cette branche ».

Pour éviter de se marcher dessus à deux : une PR = un sujet, et on fusionne souvent. Si deux PR se contredisent, demander à Claude « mets ma branche à jour avec main ».

## Pour ceux qui veulent coder en local (optionnel)

```bash
git clone https://github.com/rps-arena-studio/rps-arena.git
cd rps-arena
npm install
npm run dev      # http://localhost:5173
npm test
```

Même règle : une branche, une PR, jamais directement sur `main`.
