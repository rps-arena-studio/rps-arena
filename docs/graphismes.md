# Graphismes pixel art

Le combat est une scène de profil : ton héros à gauche, l'adversaire à droite, leurs
créatures posées devant eux en profondeur, la main de cartes en bas. Tout ce qu'on voit
vient de **sprites pixel art** (`src/assets/sprites/*.png`). Les animations ne sont pas
dessinées image par image : elles sont faites par le code (`src/combat.css`), ce qui marche
pour n'importe quel sprite, sans coût et sans limite.

## D'où viennent les images

1. **La liste** : `art/sprites.json` décrit chaque image (identifiant, type, description).
   L'identifiant est celui du héros ou de la carte (`druide`, `golem`, `eclair`…), plus `arena` pour le décor.
2. **L'image brute** va dans `art/raw/<identifiant>.png` (ou `.jpg`). Deux façons de l'obtenir :
   - **à la main**, avec l'outil de votre choix (ChatGPT, Gemini, PixelLab, Leonardo…), puis la déposer
     dans `art/raw/`. Une image déposée à la main est prioritaire et n'est jamais écrasée ;
   - **automatiquement** : à chaque push qui touche `art/`, le workflow GitHub
     « Graphismes (génération IA) » génère les images manquantes avec l'API gratuite de
     [Pollinations](https://pollinations.ai) (sans compte : une image toutes les ~45 s).
     Le résultat est un paquet « sprites » à télécharger dans l'onglet Actions : on le relit,
     puis on committe ce qui nous plaît. Pour régénérer une image précise : onglet Actions →
     « Graphismes » → *Run workflow* → identifiants séparés par des espaces (changer `seed`
     dans `art/sprites.json` donne une autre proposition).
3. **La conversion pixel art** (`scripts/art/pixelize.mjs`) : fond retiré, recadrage, grille de
   pixels nette (chaque pixel = couleur dominante de sa case), palette limitée à 40 couleurs,
   petites poussières supprimées, contour sombre d'un pixel. En local : `npm run art`
   (ou `node scripts/art/pixelize.mjs <entrée> <sortie.png> <hauteur>`).

Conseils pour les prompts : une seule créature, de profil tournée vers la droite, en pied, sur
**fond magenta uni** (#FF00FF, retiré automatiquement), sans texte ni sol. Les cartes de sort
sont des scènes plein cadre (pas de fond à retirer).

Tant qu'un sprite manque, le jeu affiche l'ancienne icône : rien ne casse.

## Les animations (toutes par le code)

| Moment | Effet |
|---|---|
| Repos | respiration en 6 images (écrasement léger), créatures volantes qui flottent, ombre au sol |
| Attaque (duel gagné, Faucheur) | prise d'élan, bond vers l'adversaire, retour |
| Sort / carte | le lanceur se grandit avec une lueur, un projectile de pixels file vers la cible |
| Ultime | même chose, plus grand et doré, secousse d'écran |
| Dégâts | flash blanc, recul, teinte rouge, chiffre qui saute, éclats |
| Soin | lueur verte et étincelles qui montent |
| Invocation | la créature tombe du ciel, s'écrase, rebondit, nuage de poussière |
| Mort | flash, la créature se cabre, bascule et s'efface |
| PV bas | le héros clignote en rouge |

Les réglages par personnage (taille à l'écran, créature volante, vitesse de respiration) sont
dans `LOOK` (`src/ui/sprites.ts`).

## Plus tard

- Planches d'animation dessinées (vraie marche, vraie attaque) pour les héros : PixelLab les
  fait bien mais c'est payant (abonnement) ; le code sait déjà jouer des animations par code,
  on pourra ajouter des planches héros par héros sans tout refaire.
- Skins : un sprite par skin (`colosse-<skin>.png`).
