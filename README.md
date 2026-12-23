# Îlusine

Jeu mobile d'automatisation (PWA, portrait) : on trace des tapis au doigt pour amener du bois à la scierie, puis des planches au Hub.
Dossier de jeu : https://claude.ai/artifact/8conrhdooBDkwaACpfszXk

## État : prototype 0.4.0 (la Prairie seulement, rendu réaliste)
Question du proto : est-ce agréable de tracer des tapis au doigt ? (Élise : oui, validé sur téléphone avec la v0.1.)
- **On construit soi-même** : bouton Construire, on choisit dans la palette (abatteuse près des arbres, scierie, puis jonction et croisement), on glisse et on relâche pour poser. Toucher une machine la tourne, la glisser la déplace, Gomme la retire. Au départ il n'y a que le Hub et le pont.
- **Paliers** : chaque commande finie du Hub peut débloquer de nouveaux éléments (table `CATALOGUE` dans `logique.js`, champ `palier`). Jonction à la commande 2, croisement à la commande 3 (réglage provisoire).
- Barre du bas en métal : Tapis, Gomme (efface en glissant), Construire (bientôt), Réglages. Viseur : recentrer.
- Un doigt trace (abatteuse -> scierie -> pont vers le Hub, en haut). Deux doigts : déplacer et zoomer.
- Toucher un tapis sans bouger l'enlève ; revenir en arrière pendant un tracé défait la dernière case.
- Carte de 12 x 16 cases ; à zoom 1, 7 cases en largeur (taille de case de la v0.1).
- Pas encore : pierre, moulin, autres îles, intro, production appli fermée, son.

## Fichiers
- `logique.js` : règles (tapis, bâtiments, tracé, sauvegarde), testées par `node --test tests/*.test.js`.
- `jeu.js` : dessin (canvas), caméra, doigts, interface. `index.html` : page.
- `img/` : images (fond de l'île, tapis, rondins, planches, abatteuse, scierie, Hub, pont), générées par Élise, découpées par `outils/decouper.py`. Les zones bloquées (`logique.js`, `creerMonde`) suivent le décor de `img/ile.webp`.
- `jeu-mobile.js` : copie de `Ref_coding/snippets/jeu-mobile.js` (corriger là-bas d'abord).
- `pwa.js`, `sw.js`, `manifest.webmanifest`, `icons/` : appli installable, réseau d'abord.

## Pièges mobiles repris de My-Tools
Hauteur jamais en `100vh` (Brave « site pour ordinateur » : `Jeu.hauteurUtile()`), `viewport-fit=cover`, pas de voile bleu au toucher,
cadence 60 images/s (30 en économie d'énergie), sauvegarde `localStorage` migrable, vibration réglable. Zoom : seule la zone de jeu
bloque le geste (`touch-action:none` sur le canevas), pas la page.
À tester avant publication : Playwright `Pixel 7` et mode ordinateur (`viewport 980×2040`, `screen 384×800`, `hasTouch`).
