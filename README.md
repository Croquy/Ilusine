# Îlusine

Jeu mobile d'automatisation (PWA, portrait) : on trace des tapis au doigt pour amener du bois à la scierie, puis des planches au Hub.
Dossier de jeu : https://claude.ai/artifact/8conrhdooBDkwaACpfszXk

## État : prototype 0.7.4 (la Prairie seulement, rendu réaliste)
Question du proto : est-ce agréable de tracer des tapis au doigt ? (Élise : oui, validé sur téléphone avec la v0.1.)
- **On construit soi-même** : bouton Construire, on choisit dans la palette (abatteuse près des arbres, scierie, puis jonction et croisement), on glisse et on relâche pour poser. Toucher une machine la tourne, la glisser la déplace, Gomme la retire. Au départ il n'y a que le Hub et le pont.
- **Sens des tapis automatique** : on peut tracer dans n'importe quel sens, la bande roule de la sortie d'une machine vers une entrée (abatteuse vers scierie, scierie vers Hub). Les tapis d'une même ligne sont « liés » (`l` dans chaque case) ; `orienter()` de `logique.js` recalcule les sens après un tracé, une construction ou un retrait. Si rien ne dit le sens, on garde celui du tracé. Le bouton **Tourner** fait faire un quart de tour à un tapis : il est alors verrouillé (`fixe`).
- **Messages** : en haut, un petit rappel (« Planches 5/6 », avatar du dernier message, pastille de messages non lus). Toucher le rappel ou le Hub ouvre le panneau : objectif en cours et historique façon SMS de Gaspard (chantier) et Mireille (recherche), avec leurs portraits (4 humeurs dans `img/`). Chaque nouveau message arrive en popup (4,5 s, ne bloque pas le jeu, toucher l'ouvre). Répliques dans `DEMANDES`, `MERCIS`, `REFUS`, `NOUVEAU` de `jeu.js` ; historique gardé dans `localStorage` (`ilusine.messages`).
- **Pierre** : un gisement de calcaire (2 x 2 cases, à droite) ; la **pelleteuse** se pose contre lui, le **concasseur** (3 x 2) transforme 2 calcaire en 1 bloc. Le Hub range planches, calcaire et blocs dans un **stock** ; chaque commande demande un ou deux objets (liste `COMMANDES` dans `logique.js`, valeurs du dossier de jeu à tester), le surplus reste en stock. Une machine ne sort sa production que par un tapis qui s'éloigne ou un bout de ligne : une ligne qui la longe ne lui prend rien. Ordre : 20 planches (Gaspard), 30 planches (pelleteuse), 20 calcaire (concasseur), 20 blocs + 20 planches (jonction), 40 blocs (croisement), 60 planches + 40 blocs (pont du Volcan, à venir).
- **Relâchement du doigt** (v0.7.4) : ce qui est dessiné pendant le geste reste après. `uniformiser()` garantit qu'une ligne simple n'a que deux sens possibles (d'un bout à l'autre), jamais un mélange ; l'aimant ne prolonge plus que le bout où le doigt s'arrête, tout droit, sur 3 cases au plus, et jamais un bout posé contre une autre ligne ; une machine ne sort rien dans un tapis isolé ou qui longe sa paroi (`sorties()` demande un lien vers l'extérieur). Rondins et planches dessinés plus petits pour qu'une file arrêtée ne ressemble plus à un seul tronc.
- **Dessin des tapis** (v0.7.3) : un virage à gauche est le miroir haut-bas du virage à droite (avant, un double miroir le dessinait à l'envers dans 4 cas sur 8). Les flèches des ports suivent le sens de circulation (vert = vers la machine, orange = hors de la machine). Scierie et concasseur sont dessinés exactement dans leur emprise, donc leurs petits tapis peints tombent sur les cases de bord. Contrôle visuel des 8 virages : `/tmp/claude-0/shot15.js` (à refaire à chaque changement du dessin).
- **Branchement des tapis** (v0.7.2) : en fin de tracé, `aimanter()` prolonge un bout de ligne qui s'arrête à 3 cases au plus d'une machine qui lui va, `lierExtremites()` relie un tracé qui part ou arrive contre le bout d'une ligne établie (droit ou en angle), `joindre()` raccorde les bouts qui se touchent, puis `orienter()` règle les sens : d'abord d'après les machines, sinon d'après la ligne déjà établie (`ancrer()` : le dernier tapis d'une ligne tourne vers le tracé neuf, un tracé neuf qui arrive se jette dans la ligne). Banc d'essai : `node tests/outils/fuzz-tapis.js 400 1` simule des tracés « humains » (trop courts, à l'envers, en morceaux) et donne le taux de parties où des planches arrivent au Hub (92 à 98 %).
- **Mise à jour automatique** : le jeu compare sa `VERSION` à celle du serveur (au démarrage, chaque minute, au retour sur l'appli) et se recharge ; la version est écrite en haut à droite de la carte.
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
