# RPS ARENA — Document de conception global

## 1. Vision générale du jeu

**RPS ARENA** est un jeu de stratégie compétitif PvP en 1 contre 1, fondé sur le principe universel de Pierre-Feuille-Ciseaux.

L'idée centrale est de transformer un jeu extrêmement simple à comprendre en un véritable jeu de stratégie, avec de la profondeur, de l'anticipation, de la prise de risque et une dimension tactique importante.

Le principe fondamental reste :

- Pierre bat Ciseaux.
- Ciseaux battent Feuille.
- Feuille bat Pierre.

Mais le joueur ne se contente pas de choisir un symbole. Il doit également gérer un héros, construire un deck, placer des unités sur un plateau, utiliser des cartes, anticiper les décisions adverses et choisir ses cibles.

Le résultat recherché est un jeu :
- Facile à comprendre, difficile à maîtriser.
- Rapide, dynamique et compétitif.
- Avec une forte dimension psychologique et stratégique.
- Qui récompense l'anticipation, l'adaptation et la compréhension de l'adversaire.
- Dont les cartes enrichissent le Pierre-Feuille-Ciseaux sans jamais le rendre secondaire.

**Le Pierre-Feuille-Ciseaux doit rester le cœur du jeu.** Les cartes et les unités doivent amplifier les possibilités stratégiques, et non remplacer le duel psychologique entre les deux joueurs.

## 2. Les piliers fondamentaux du gameplay

Le jeu repose sur plusieurs piliers complémentaires.

### A. Le duel simultané

Les deux joueurs choisissent leur symbole en même temps, sans connaître le choix de l'adversaire.

C'est le cœur du mindgame : observer les habitudes adverses, anticiper, bluffer, varier ses décisions et essayer de comprendre la logique de l'autre.

Les décisions simultanées sont un choix fondamental du projet.

### B. Le plateau et les unités

Le placement des cartes et des unités doit avoir une véritable importance stratégique.

Le joueur peut invoquer des unités qui restent présentes sur le plateau et influencent les combats.

Ces unités ne sont pas simplement décoratives : elles peuvent modifier les dégâts, protéger le héros, soigner, perturber l'adversaire ou créer des synergies.

La direction visuelle envisagée est celle d'un **auto-battler stratégique**, avec un plateau lisible, des unités visibles et des effets visuels qui permettent de comprendre rapidement ce qui se passe.

### C. Les cartes

Les cartes doivent constituer une composante majeure du jeu.

Elles permettent de préparer des stratégies, de créer des combinaisons, de surprendre l'adversaire et de développer différentes façons de jouer.

Le deckbuilding doit être hybride :
- Des cartes universelles accessibles à plusieurs héros.
- Des cartes spécifiques à chaque héros, qui renforcent son identité et ses mécaniques.

### D. Le ciblage libre

Lorsqu'un joueur remporte un duel, il doit pouvoir choisir librement sa cible parmi les éléments adverses.

Il peut notamment viser :
- Le héros adverse.
- Une unité présente sur le plateau.

Cela introduit un véritable choix tactique : faut-il chercher à éliminer une unité gênante ou attaquer directement le héros pour gagner la partie ?

Il ne faut pas imposer une protection automatique du héros. Certaines unités peuvent toutefois posséder des capacités de garde ou de redirection.

## 3. Déroulement d'une partie

Le format envisagé est un duel 1v1 relativement court, d'environ 3 à 4 minutes.

Une partie se déroule en plusieurs manches successives.

Chaque manche comprend idéalement :
1. Une phase de préparation : gestion des cartes, des unités et des ressources.
2. Une phase de décision : choix simultané du symbole, de la cible et éventuellement d'une carte.
3. Une phase de verrouillage : les choix deviennent définitifs et secrets.
4. Une phase de révélation : les deux choix sont dévoilés simultanément.
5. Une phase de résolution : calcul des dégâts, déclenchement des effets, activation des unités et mise à jour du plateau.

Le rythme doit rester soutenu. Le joueur doit constamment prendre des décisions intéressantes sans passer trop de temps dans les menus.

Une proposition de durée pour une manche est d'environ 15 secondes :
- 8 secondes de préparation.
- 2 secondes de verrouillage.
- 2 secondes de révélation.
- 3 secondes de résolution.

Ces durées sont indicatives et devront être testées.

## 4. Les règles fondamentales du combat

Le résultat du duel dépend du rapport Pierre-Feuille-Ciseaux.

### Victoire

Le joueur gagnant inflige des dégâts à la cible qu'il a choisie.

Les dégâts peuvent être modifiés par :
- Les caractéristiques du héros.
- Les cartes jouées.
- Les unités présentes.
- Les capacités passives.
- Les effets temporaires.

### Défaite

Le joueur perdant subit les conséquences du duel et les dégâts prévus par les règles de combat.

### Égalité

Une égalité ne provoque idéalement aucun dégât direct lié au duel.

Cependant, elle peut déclencher certains effets spécifiques :
- Capacités de héros.
- Effets de cartes.
- Passifs d'unités.
- Bonus ou mécanismes conditionnels.

L'égalité ne doit donc pas nécessairement être une manche inutile.

### Gestion des unités

Les unités persistent sur le plateau tant qu'elles ne sont pas éliminées ou retirées par un effet.

Elles ne doivent pas automatiquement subir des dégâts à chaque manche.

Leur intérêt repose principalement sur leurs capacités, leurs interactions et les décisions de ciblage des joueurs.

## 5. Les héros

Chaque joueur choisit un héros qui définit une partie de son identité stratégique.

Les héros disposent de leurs propres caractéristiques, capacités et cartes spécifiques.

Trois archétypes ont été envisagés pour commencer.

### Le Colosse — Pierre

Un héros orienté vers la puissance et les dégâts directs.

Identité :
- Force brute.
- Dégâts importants.
- Capacité à mettre une pression constante.
- Stratégies fondées sur la puissance et la résistance.

### Le Druide — Feuille

Un héros orienté vers le soutien, la régénération et le contrôle.

Identité :
- Soin.
- Synergies avec les unités.
- Capacité à prolonger les combats.
- Stratégies fondées sur la gestion du plateau.

### L'Assassin — Ciseaux

Un héros orienté vers la précision, les éliminations et les combinaisons.

Identité :
- Dégâts ciblés.
- Combos.
- Élimination des unités adverses.
- Stratégies fondées sur l'opportunisme et la prise de risque.

Ces trois héros sont des archétypes de départ. Ils doivent avoir des identités suffisamment différentes pour offrir des styles de jeu reconnaissables.

## 6. Les unités

Les unités sont des cartes qui peuvent être invoquées sur le plateau et y rester pendant plusieurs manches.

Le plateau pourrait accueillir un maximum de trois unités persistantes par joueur.

Quelques exemples de concepts envisagés :

**Golem**
- Unité résistante.
- Peut renforcer les effets associés à Pierre.
- Représente une présence défensive et offensive.

**Dryade**
- Unité de soutien.
- Peut soigner le héros ou d'autres unités.
- Favorise les stratégies de survie et de régénération.

**Faucheur mécanique**
- Unité offensive.
- Peut infliger des dégâts aux unités adverses.
- Permet de développer une stratégie orientée vers le contrôle du plateau.

Ces exemples sont des pistes de conception, pas une liste définitive.

Il faudra développer des unités avec des fonctions variées :
- Attaque.
- Défense.
- Soin.
- Contrôle.
- Perturbation.
- Synergie avec un symbole.
- Synergie avec un héros.
- Effets conditionnels.

L'objectif est que les unités puissent modifier profondément les décisions des joueurs.

## 7. Le système de cartes et le deckbuilding

Le deckbuilding est un pilier important de RPS ARENA.

Une première proposition consiste à construire un deck de 12 cartes :
- 8 cartes universelles.
- 4 cartes spécifiques au héros.

Cela permettrait de combiner une base de cartes communes avec une identité propre à chaque personnage.

Quatre grandes catégories de cartes ont été envisagées.

### A. Unités persistantes

Cartes permettant d'invoquer des unités sur le plateau.

Elles apportent des effets qui peuvent influencer plusieurs manches.

### B. Sorts instantanés

Cartes produisant un effet immédiat :
- Dégâts.
- Soin.
- Protection.
- Modification d'un duel.
- Effet tactique ponctuel.

### C. Pièges conditionnels

Cartes qui se déclenchent lorsqu'une condition précise est remplie.

Elles permettent de préparer des surprises et de punir certains comportements adverses.

### D. Reliques passives

Cartes qui apportent des bonus permanents ou des modifications aux règles du joueur.

Elles peuvent notamment créer des synergies avec un héros, un symbole ou une catégorie d'unités.

### Gestion des ressources

Une première proposition de fonctionnement :
- Main initiale de 3 cartes.
- Pioche d'une carte par manche.
- Main maximale de 5 cartes.
- Ressource d'énergie initiale de 2.
- Gain d'une énergie supplémentaire par manche.
- Maximum de 5 énergies.
- Une carte jouable par manche.

Ces chiffres sont provisoires.

Il faudra trouver le bon équilibre entre la liberté de jouer des cartes et la nécessité de conserver des décisions stratégiques intéressantes.

Le joueur ne doit pas être noyé sous les effets : chaque carte doit avoir une utilité identifiable et un impact compréhensible.

## 8. Les capacités ultimes

Chaque héros pourrait disposer d'une capacité ultime qui se charge progressivement pendant la partie.

Une première proposition de génération de charge :
- Victoire : +20.
- Défaite : +10.
- Égalité : +15.
- Élimination d'une unité : +10.

Cette mécanique permettrait de récompenser les joueurs même lorsqu'ils perdent un duel.

L'ultime doit être suffisamment puissante pour représenter un moment important de la partie, sans devenir une victoire automatique.

Elle doit également refléter l'identité du héros.

## 9. La fin de partie et la mort subite

Une partie dure exactement 3 minutes : 15 manches de 12 secondes (9 s pour choisir, 3 s de révélation). Il n'y a pas de bouton Valider, donc le nombre de manches est connu d'avance et le chrono se déduit du numéro de manche (le serveur en ligne n'aura qu'à compter les manches).

Mort subite sur les 3 dernières manches :
- Les dégâts augmentent de 50 %.
- Les dégâts augmentent ensuite de 10 % supplémentaires par manche.
- Les soins sont réduits de moitié.

Si aucun héros n'est éliminé à 0:00, les PV des deux héros descendent ensemble, un par un : celui qui a le moins de PV tombe en premier et perd. À PV égaux, c'est un match nul.

L'objectif est de garantir des parties rapides et de maintenir une tension croissante.

Ces règles devront être testées pour éviter que la mort subite ne favorise excessivement le joueur déjà en avance.

## 10. La dimension compétitive

RPS ARENA doit être pensé dès sa conception comme un jeu PvP compétitif.

Le système de classement envisagé comprend :
- Bronze.
- Silver.
- Gold.
- Platinum.
- Diamond.
- Master.
- Grandmaster.
- Challenger.

Le classement pourrait s'appuyer sur un système de MMR, avec :
- Matchs de placement.
- Progression de rang.
- Saisons compétitives.
- Statistiques individuelles.
- Historique des parties.

Les statistiques pourraient notamment mesurer :
- Le taux de victoire.
- Les performances avec chaque héros.
- Les symboles les plus utilisés.
- Les performances contre différents archétypes.
- Les cartes et decks les plus performants.

La compétition doit récompenser la maîtrise réelle du jeu, et non uniquement la possession de cartes puissantes.

Il est important de préserver une certaine équité entre les joueurs.

## 11. L'expérience recherchée

Le jeu doit donner envie de rejouer immédiatement après une partie.

La profondeur doit venir de plusieurs niveaux de décision :

**Niveau 1 : le mindgame**
- Quel symbole l'adversaire va-t-il choisir ?
- Est-ce qu'il répète une stratégie ?
- Est-ce qu'il essaie de me manipuler ?
- Dois-je prendre un risque ou jouer la sécurité ?

**Niveau 2 : la tactique**
- Quelle cible dois-je attaquer ?
- Quelle unité dois-je éliminer ?
- Dois-je protéger mon héros ?
- Est-ce le bon moment pour jouer une carte ?

**Niveau 3 : la stratégie**
- Comment construire mon deck ?
- Quelles synergies développer ?
- Quel héros correspond à mon style ?
- Comment adapter ma stratégie à l'adversaire ?

**Niveau 4 : la maîtrise**
- Comprendre les probabilités et les habitudes adverses.
- Savoir quand varier ses décisions.
- Exploiter les timings.
- Anticiper les combinaisons.
- Savoir prendre des risques calculés.

Le jeu doit être simple à prendre en main, mais laisser suffisamment de possibilités pour que deux joueurs expérimentés puissent développer des styles très différents.

## 12. Les risques de conception à surveiller

Plusieurs problèmes devront être surveillés pendant le développement du concept.

**Le hasard du Pierre-Feuille-Ciseaux**

Le jeu repose sur une mécanique intrinsèquement incertaine. Les cartes et les unités doivent donner davantage de contrôle stratégique au joueur sans supprimer l'incertitude du duel.

**La domination des cartes**

Une carte ne doit pas être tellement puissante qu'elle rende le choix du symbole secondaire.

**Les combos excessifs**

Les synergies doivent être satisfaisantes, mais ne doivent pas provoquer des situations où un joueur ne peut plus réellement répondre.

**La lisibilité**

Même avec de nombreuses unités et cartes, le joueur doit toujours comprendre pourquoi il a gagné, perdu ou subi des dégâts.

**L'équilibrage des héros**

Chaque héros doit disposer de forces, de faiblesses et de possibilités de contre-jeu.

**La durée des parties**

Le jeu doit conserver un rythme dynamique. La profondeur stratégique ne doit pas se transformer en lenteur.

---

# 13. Feuille de route : développer progressivement, sans se disperser

Le projet doit grandir par étapes. Il faut éviter de vouloir construire immédiatement un jeu complet avec des dizaines de héros, des centaines de cartes, un système de classement et une multitude de fonctionnalités.

La priorité est de vérifier que le concept de base est réellement amusant.

## PRIORITÉ 1 — Prouver que le duel est amusant

**Objectif : construire le cœur de RPS ARENA.**

Commencer avec :
- Deux joueurs.
- Un héros de chaque côté.
- Les trois symboles Pierre, Feuille et Ciseaux.
- Des choix simultanés.
- Un système de dégâts et de points de vie.
- Une condition de victoire et de défaite.
- Une interface très simple.

À ce stade, aucune collection de cartes, aucun classement, aucune boutique et aucune progression complexe ne sont nécessaires.

Question essentielle : est-ce que le duel est amusant à jouer plusieurs fois de suite ?

Si le cœur du jeu ne fonctionne pas, tout le reste est secondaire.

## PRIORITÉ 2 — Ajouter la dimension tactique

**Objectif : donner davantage de profondeur au duel.**

Ajouter progressivement :
- Le plateau.
- Le système de ciblage libre.
- Quelques unités persistantes.
- Les premières interactions entre unités.
- Quelques cartes simples.
- Une première gestion de l'énergie.

Commencer avec très peu de contenu.

Par exemple :
- Le Colosse et l'Assassin.
- Deux ou trois unités différentes.
- Une petite sélection de cartes.

Question essentielle : est-ce que les unités et les cartes rendent les décisions plus intéressantes sans faire disparaître le mindgame ?

## PRIORITÉ 3 — Construire les identités stratégiques

**Objectif : faire émerger plusieurs styles de jeu.**

Ajouter :
- Le Druide.
- Des cartes spécifiques à chaque héros.
- Des cartes universelles supplémentaires.
- Les quatre catégories de cartes.
- Les premières synergies.
- Les capacités ultimes.
- Les premières possibilités de deckbuilding.

À ce stade, il faut commencer à vérifier si les joueurs ont réellement des stratégies différentes et s'il existe plusieurs façons de gagner.

Question essentielle : est-ce que les joueurs peuvent développer leur propre style de jeu ?

## PRIORITÉ 4 — Transformer le jeu en véritable expérience compétitive

**Objectif : rendre le jeu durable et rejouable.**

Ajouter progressivement :
- Le matchmaking.
- Les matchs classés.
- Le MMR.
- Les rangs.
- Les statistiques.
- L'historique des parties.
- Un système de progression.
- Un équilibrage plus approfondi.

Il faudra également travailler les animations, les effets visuels, les retours sonores et la lisibilité des combats.

Question essentielle : est-ce que le jeu donne envie de progresser, de s'améliorer et de se confronter à des joueurs plus forts ?

## PRIORITÉ 5 — Développer l'univers et enrichir le contenu

**Objectif : faire de RPS ARENA un jeu complet.**

Une fois les fondations solides, envisager :
- De nouveaux héros.
- De nouvelles unités.
- De nouvelles cartes.
- De nouvelles mécaniques.
- Des archétypes de decks supplémentaires.
- Des saisons compétitives.
- Des événements.
- Des modes de jeu alternatifs.
- Une identité artistique et sonore plus développée.
- Une éventuelle dimension narrative ou un univers plus approfondi.

Cette étape ne doit commencer que lorsque le jeu possède déjà une boucle de gameplay solide et un intérêt compétitif démontré.

Question essentielle : comment faire évoluer le jeu sans dénaturer ce qui le rend amusant ?

---

# 14. Consignes générales pour accompagner la conception

Tu dois considérer ce document comme le socle de référence du projet.

Quelques principes importants :

1. Ne cherche pas à développer toutes les fonctionnalités immédiatement.
2. Ne complexifie pas artificiellement les règles.
3. Ne considère pas les valeurs numériques proposées comme définitives.
4. Préserve systématiquement la place centrale du Pierre-Feuille-Ciseaux.
5. Privilégie la profondeur stratégique à la quantité de contenu.
6. Chaque nouvelle mécanique doit apporter une véritable décision intéressante.
7. Chaque héros doit avoir une identité et un style de jeu reconnaissables.
8. Le jeu doit rester lisible, dynamique et compréhensible.
9. Privilégie les tests et les retours concrets plutôt que de multiplier les mécaniques théoriques.
10. N'hésite pas à remettre en question une proposition si elle nuit à l'équilibrage ou à la qualité du gameplay, mais explique pourquoi et propose une alternative.

Lorsque tu proposes une nouvelle mécanique, explique :
- Son fonctionnement.
- Son intérêt stratégique.
- Son interaction avec les mécaniques existantes.
- Ses risques d'équilibrage.
- Son niveau de priorité.

Il faut également distinguer les décisions déjà retenues des propositions encore expérimentales.

# 15. Résumé en une phrase

**RPS ARENA est un jeu PvP stratégique inspiré de Pierre-Feuille-Ciseaux, dans lequel deux joueurs s'affrontent simultanément à travers des mindgames, des héros aux identités distinctes, du deckbuilding, des unités placées sur un plateau et des cartes qui transforment chaque duel en une succession de décisions tactiques.**

L'ambition est de créer un jeu dont les règles sont immédiatement accessibles, mais dont la maîtrise demande du temps, de l'intelligence stratégique, de l'adaptation et une réelle compréhension de l'adversaire.

**La priorité absolue : construire un petit jeu amusant avant de chercher à construire un grand jeu complet.**