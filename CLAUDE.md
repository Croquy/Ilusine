# Îlusine : consignes
Lire `README.md`, puis `PROJECT_GUIDELINES.md` du dépôt `croquy/Ref_coding` avant de coder.
Style (décidé par Élise le 23/12/2026) : **réaliste**, vue de dessus, bois et métal rouillé, forêt de conifères. Plus de néon pour le décor
(la charte Croquy ne vaut que pour l'interface sobre). Écran en portrait. Pas d'emoji décoratif.
Les images viennent d'Élise (générées par IA, sur fond blanc) : on les découpe avec `outils/decouper.py`. Ne jamais mettre dans ce dépôt public
des assets d'un pack tiers (dépôt privé `assets-packs`).
Élise n'est pas développeuse : expliquer simplement, en français. Version dans `jeu.js` (`VERSION`) et dans les `?v=` de `index.html`.
Tests : `node --test tests/*.test.js`. Avant de publier : Playwright en 384 x 740 et en mode ordinateur de Brave (980 x 2040, screen 384 x 800).

Pour ajouter une machine : une ligne dans `CATALOGUE` (logique.js : taille, palier, rotation, sprite), son comportement dans `maj()` et `accepter()`, son dessin dans `dessineBatiments()` (jeu.js). La sauvegarde (v2) garde les machines construites ; une vieille v1 est convertie sans rien perdre.
