# Îlusine

Jeu mobile d'automatisation (PWA, portrait) : on trace des tapis au doigt pour amener du bois à la scierie, puis des planches au Hub.
Dossier de jeu : https://claude.ai/artifact/8conrhdooBDkwaACpfszXk

## État : prototype 0.1.0 (la Prairie seulement)
Question du proto : est-ce agréable de tracer des tapis au doigt ?
- Glisser le doigt d'un bûcheron à la scierie, puis de la scierie au pont (le Hub est en haut).
- Toucher un tapis sans bouger l'enlève ; revenir en arrière pendant un tracé défait la dernière case.
- Pas encore : pierre, moulin, autres îles, intro, production appli fermée, son.

## Fichiers
- `logique.js` : règles (tapis, bâtiments, tracé, sauvegarde), testées par `node --test tests/*.test.js`.
- `jeu.js` : dessin (canvas), doigt, interface. `index.html` : page.
- `jeu-mobile.js` : copie de `Ref_coding/snippets/jeu-mobile.js` (corriger là-bas d'abord).
- `pwa.js`, `sw.js`, `manifest.webmanifest`, `icons/` : appli installable, réseau d'abord.

## Pièges mobiles repris de My-Tools
Hauteur jamais en `100vh` (Brave « site pour ordinateur » : `Jeu.hauteurUtile()`), `viewport-fit=cover`, pas de voile bleu au toucher,
cadence 60 images/s (30 en économie d'énergie), sauvegarde `localStorage` migrable, vibration réglable. Zoom : seule la zone de jeu
bloque le geste (`touch-action:none` sur le canevas), pas la page.
À tester avant publication : Playwright `Pixel 7` et mode ordinateur (`viewport 980×2040`, `screen 384×800`, `hasTouch`).
