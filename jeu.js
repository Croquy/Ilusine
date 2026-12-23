// Îlusine : écran, dessin et doigts. La logique (tapis, bâtiments, tracé) est dans logique.js.
// Rendu avec des images (dossier img/) : fond de l'île, tapis, machines, objets. Une doigt trace, deux doigts déplacent et zooment.
const VERSION = '0.7.2';
const L = window.Logique, D = L.DIRS;
const $ = id => document.getElementById(id);

// ---- Sauvegarde (localStorage, convertie à la lecture, jamais effacée par une mise à jour) ----
const CLE = 'ilusine.sauvegarde';
let m = L.creerMonde();
try { const s = localStorage.getItem(CLE); if (s) L.importer(m, JSON.parse(s)); } catch (e) { /* sauvegarde illisible : on repart propre */ }
let sale = false, dernierSauve = 0;
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(L.exporter(m))); sale = false; dernierSauve = Date.now(); } catch (e) {} }
window.sauver = sauver;
const reg = Jeu.reglagesSonVibration('ilusine');
const modeTest = Jeu.reglage('ilusineTest', false);   // quantités des commandes divisées par cinq, pour essayer vite tous les paliers
L.reglerEchelle(modeTest.val ? .2 : 1);

// ---- Images ----
const MACHINE_BOIS = 'abatteuse-verte';   // l'engin qui coupe le bois : 'abatteuse-verte' ou 'abatteuse-jaune' (choix d'Élise à confirmer)
const NOMS = ['ile', 'tapis-droit', 'tapis-virage', 'tapis-debut', 'rondin-1', 'rondin-2', 'rondin-3', 'planche-1', 'planche-2', 'planche-3',
  'abatteuse-verte', 'abatteuse-jaune', 'scierie', 'hub', 'pont', 'repartiteur', 'croisement', 'excavatrice', 'concasseur', 'calcaire', 'bloc', 'gisement-calcaire'];
const IMG = {}; let chargees = 0;
NOMS.forEach(n => { const i = new Image(); i.onload = () => chargees++; i.src = 'img/' + n + '.webp?v=' + VERSION; IMG[n] = i; });
const pretes = () => chargees >= NOMS.length;

// ---- Personnages : Gaspard (chantier) et Mireille (recherche) ----
// Pour ajouter une réplique : une ligne dans la bonne liste. Humeurs : neutre, content, agace, surpris (une image par humeur dans img/).
const PERSOS = { gaspard: { nom: 'Gaspard' }, mireille: { nom: 'Mireille' } };
// Ce que dit le demandeur quand une commande s'ouvre (même numéro que COMMANDES dans logique.js). Après la dernière : DEMANDES_SUITE.
const ORDRES = [
  'Il me faut 20 planches pour lancer le chantier. Pas de blabla.',
  'Je peux te dessiner une pelleteuse, contre 30 planches.',
  'Apporte-moi 20 calcaire : il me faut des échantillons pour concevoir un concasseur.',
  'Avec 20 blocs et 20 planches, je te prépare des jonctions : de quoi réunir ou partager tes tapis.',
  '40 blocs, et je te montre comment croiser deux lignes sans les mélanger.',
  '60 planches et 40 blocs : on lance le pont vers le Volcan !'];
const DEMANDES_SUITE = ['Le chantier continue : {x}.', 'Encore {x}, et plus vite que ça !', '{x}. Les ouvriers s\'impatientent.'];
const MERCIS = { gaspard: ['Bon travail. Le chantier avance.', 'Pas mal du tout. Je dirais presque merci.', 'Voilà du travail propre.', 'Ça, c\'est de la planche. On y croit.'],
  mireille: ['Parfait, c\'est exactement ce qu\'il me fallait !', 'Merci ! Je retourne à mes calculs.', 'Excellent. J\'ai déjà une idée.'] };
const REFUS = ['Des troncs ? Je ne construis pas avec des troncs !', 'Du bois brut, vraiment ? Passe par la scierie !', 'Mais c\'est un arbre, ça ! Je veux des planches.'];
const NOUVEAU = ['Mes recherches avancent : on sait maintenant fabriquer ça !', 'Eurêka ! J\'ai fini le calcul. Tu peux construire :', 'Les plans sont prêts, enfin ! Nouveau :'];
const NOM_OBJET = { planche: 'planches', calcaire: 'calcaire', bloc: 'blocs' };
// Où en est la commande en cours : une ligne par objet demandé, avec ce qui est déjà au stock du Hub.
function progres(h) {
  const need = L.commande(h.idx).demande;
  return Object.keys(need).map(k => ({ k, nom: NOM_OBJET[k], vu: Math.min(h.stock[k] || 0, need[k]), need: need[k] }));
}
function demande() {
  const h = m.hub, c = L.commande(h.idx);
  if (ORDRES[h.idx]) return ORDRES[h.idx];
  const x = progres(h).map(p => p.need + ' ' + p.nom).join(' et ');
  return DEMANDES_SUITE[h.idx % DEMANDES_SUITE.length].replace('{x}', x);
}
// ---- Messages : historique façon SMS, popup à chaque nouveau message, pastille « non lus » ----
const CLE_MSG = 'ilusine.messages';
let hist = []; try { hist = JSON.parse(localStorage.getItem(CLE_MSG) || '[]'); } catch (e) { hist = []; }
let nonLus = 0, popups = [], popupFin = 0, panneauOuvert = false;
const visage = (qui, humeur) => 'img/' + qui + '-' + humeur + '.webp?v=' + VERSION;
['gaspard', 'mireille'].forEach(p => ['neutre', 'content', 'agace', 'surpris'].forEach(h => { new Image().src = visage(p, h); }));
function sauverMessages() { try { localStorage.setItem(CLE_MSG, JSON.stringify(hist.slice(-40))); } catch (e) { /* tant pis */ } }
function dit(qui, humeur, texte) {
  const dernier = hist[hist.length - 1];
  if (dernier && dernier.texte === texte) return;
  if (hist.some(x => x.texte === texte && Date.now() - x.t < 25000)) return;      // pas de répétition rapprochée (bois brut en rafale...)
  const msg = { qui, humeur, texte, t: Date.now() };
  hist.push(msg); sauverMessages();
  if (panneauOuvert) { rendPanneau(true); } else { nonLus++; popups.push(msg); if (popups.length > 3) popups.shift(); }
  derRappel = '';
}
function evenements() {
  let nouvelle = false;
  m.events.splice(0).forEach(e => {
    if (e.t === 'commande') {
      const qui = L.commande(e.idx).qui, liste = MERCIS[qui];
      dit(qui, 'content', liste[e.idx % liste.length]); Jeu.vibre([30, 40, 30]); sale = true; nouvelle = true;
    } else if (e.t === 'debloque') {
      dit('mireille', 'surpris', NOUVEAU[(m.hub.idx - 1) % NOUVEAU.length] + ' ' + e.ids.map(i => L.CATALOGUE[i].nom).join(', ') + '.'); majPalette();
    } else if (e.t === 'refus') dit('gaspard', 'agace', REFUS[Math.floor(Math.random() * REFUS.length)]);
    else if (e.t === 'livre') sale = true;
  });
  if (nouvelle) dit(L.commande(m.hub.idx).qui, 'neutre', demande());
}
if (!hist.length) hist.push({ qui: L.commande(m.hub.idx).qui, humeur: 'neutre', texte: demande(), t: Date.now() }), nonLus = 1;
function rendPanneau(garde) {
  const liste = $('pan-liste'), h = m.hub;
  $('cmd').textContent = 'Commande ' + (h.idx + 1);
  const pr = progres(h), vu = pr.reduce((a, p) => a + p.vu, 0), need = pr.reduce((a, p) => a + p.need, 0);
  $('prog').innerHTML = pr.map(p => p.nom + ' : ' + p.vu + ' / ' + p.need).join('<br>');
  $('tube').querySelector('i').style.width = (100 * vu / need) + '%';
  liste.innerHTML = '';
  hist.slice(-30).forEach((x, i, tab) => {
    const d = document.createElement('div'); d.className = 'msg' + (i >= tab.length - nonLus ? ' neuf' : '');
    d.innerHTML = '<img alt="" src="' + visage(x.qui, x.humeur) + '"><div><small>' + PERSOS[x.qui].nom + '</small></div>';
    d.querySelector('div').appendChild(document.createTextNode(x.texte));
    liste.appendChild(d);
  });
  liste.scrollTop = liste.scrollHeight;
  if (garde) { nonLus = 0; derRappel = ''; }
}
function ouvrePanneau() {
  panneauOuvert = true; $('panneau').hidden = false; $('popup').hidden = true; popups.length = 0;
  rendPanneau(false); nonLus = 0; derRappel = ''; setTimeout(() => { if (panneauOuvert) rendPanneau(false); }, 0);
}
function fermePanneau() { panneauOuvert = false; $('panneau').hidden = true; }
$('rappel').onclick = () => panneauOuvert ? fermePanneau() : ouvrePanneau();
$('pan-x').onclick = fermePanneau;
$('popup').onclick = ouvrePanneau;
let derRappel = '';
function talkie(now) {
  // popup : un message à la fois, 4,5 s (ou jusqu'au suivant, après 2 s)
  const pop = $('popup');
  if (!pop.hidden && (now > popupFin || (popups.length && now > popupFin - 2500))) pop.hidden = true;
  if (pop.hidden && popups.length && !panneauOuvert) {
    const x = popups.shift(); pop.hidden = false; popupFin = now + 4500;
    $('pop-visage').src = visage(x.qui, x.humeur); $('pop-nom').textContent = PERSOS[x.qui].nom; $('pop-texte').textContent = x.texte;
    pop.classList.remove('tremble'); void pop.offsetWidth; pop.classList.toggle('tremble', x.humeur === 'agace');
  }
  const h = m.hub, dernier = hist[hist.length - 1] || { qui: 'gaspard', humeur: 'neutre' };
  const pr = progres(h), r = pr.map(p => p.vu).join('/') + '|' + h.idx + '|' + nonLus + '|' + dernier.qui + dernier.humeur + '|' + panneauOuvert;
  if (r !== derRappel) {
    derRappel = r;
    $('rap-texte').textContent = pr.map(p => p.nom[0].toUpperCase() + p.nom.slice(1) + ' ' + p.vu + '/' + p.need).join(' · ');
    $('rap-barre').firstChild.style.width = (100 * pr.reduce((a, p) => a + p.vu, 0) / pr.reduce((a, p) => a + p.need, 0)) + '%';
    $('rap-visage').src = visage(dernier.qui, dernier.humeur);
    $('pastille').hidden = !nonLus; $('pastille').textContent = nonLus;
    if (panneauOuvert) rendPanneau(true);
  }
}

// ---- Écran et caméra ----
const toile = $('toile'), ctx = toile.getContext('2d');
let W = 0, H = 0;
let z = .85, ox = 0, oy = 0;                  // zoom ; décalage du coin haut-gauche de la carte, en px d'écran
const baseCase = () => W / 7;                 // 7 cases en largeur à zoom 1 : la taille de case que tu as validée sur téléphone
const cell = () => baseCase() * z;
function bornes() {
  const c = cell(), mw = m.w * c, mh = m.h * c, marge = c * .5;
  ox = mw + 2 * marge <= W ? (W - mw) / 2 : Math.min(marge, Math.max(W - mw - marge, ox));
  oy = mh + 2 * marge <= H ? (H - mh) / 2 : Math.min(marge, Math.max(H - mh - marge, oy));
}
function recentre() { z = .85; ox = W / 2 - 5.3 * cell(); oy = 6; bornes(); }
function ajuste(premier) {
  // Sur ordinateur : on force un format de téléphone au centre de la fenêtre, pour tester comme sur le S23 (hauteur x 0,52).
  const hauteur = Jeu.hauteurUtile(), largeur = Jeu.largeurUtile();
  $('app').style.height = hauteur + 'px';
  $('app').style.width = largeur > hauteur * .62 ? Math.round(Math.min(largeur, hauteur * .52)) + 'px' : '';
  W = toile.clientWidth; H = toile.clientHeight;
  const n = Jeu.nettete(3, 1.75);
  toile.width = Math.round(W * n); toile.height = Math.round(H * n);
  ctx.setTransform(n, 0, 0, n, 0, 0);
  if (premier) recentre(); else bornes();
}
addEventListener('resize', () => ajuste(false));
addEventListener('scroll', () => { if (scrollY || scrollX) scrollTo(0, 0); });   // la fenêtre ne doit jamais défiler : le haut et le bas du jeu restent visibles

// ---- Doigts : un doigt trace / construit / gomme (ou déplace la carte s'il part d'une case bloquée), deux doigts déplacent et zooment ----
const doigts = new Map();
let trace = null, geste = null, panSimple = false, bloque = false, mode = 'tapis', gomme = false;
let piece = null, rotC = 0, fantome = null, origine = null, deplace = false;   // mode Construire
function pointDe(e) { const r = toile.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
function celluleDe(p) { const c = cell(); return { x: Math.floor((p.x - ox) / c), y: Math.floor((p.y - oy) / c) }; }
function efface(p) {
  const cc = celluleDe(p), r = L.ramassable(m, cc.x, cc.y);
  if (r) { L.retirer(m, r); sale = true; Jeu.vibre(12); return; }
  if (!L.batAt(m, cc.x, cc.y) && m.tapis[L.cle(cc.x, cc.y)]) { L.enleverTapis(m, cc.x, cc.y); sale = true; Jeu.vibre(8); }
}
// Le doigt cache la case : sur écran tactile, le fantôme se place 1,4 case au-dessus du doigt.
function ancre(p, tactile) {
  const d = L.dims(piece, rotC), cc = celluleDe({ x: p.x, y: p.y - (tactile ? cell() * 1.4 : 0) });
  return { x: cc.x - Math.floor((d[0] - 1) / 2), y: cc.y - Math.floor((d[1] - 1) / 2) };
}
function majFantome(p, e) {
  if (!piece) return;
  const a = ancre(p, e.pointerType !== 'mouse'), v = L.peutConstruire(m, piece, a.x, a.y, rotC);
  const x0 = fantome ? fantome.x0 : a.x, y0 = fantome ? fantome.y0 : a.y;
  fantome = { x: a.x, y: a.y, x0, y0, ok: v.ok, raison: v.raison, bouge: a.x !== x0 || a.y !== y0 || (fantome && fantome.bouge) };
}
function geste2() {
  const [a, b] = [...doigts.values()];
  return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
}
function debutConstruction(p, e) {
  if (!piece) {                                  // rien en main : on ramasse ce qu'on touche (toucher = tourner, glisser = déplacer)
    const cc = celluleDe(p), r = L.ramassable(m, cc.x, cc.y);
    if (!r) { panSimple = true; return; }
    const b = r.bat;
    origine = { type: r.type, x: b ? b.x : cc.x, y: b ? b.y : cc.y, rot: r.rot };
    L.retirer(m, r); piece = r.type; rotC = r.rot; deplace = true; sale = true;
  }
  majFantome(p, e);
}
function finConstruction() {
  const f = fantome;
  if (origine && f && !f.bouge) {                // simple toucher sur une machine : quart de tour si elle tourne et si ça tient
    const c = L.CATALOGUE[origine.type];
    if (!(c.tourne && L.construire(m, origine.type, origine.x, origine.y, (origine.rot + 1) % 4))) L.construire(m, origine.type, origine.x, origine.y, origine.rot);
    sale = true;
  } else if (f && f.ok) { L.construire(m, piece, f.x, f.y, rotC); sale = true; Jeu.vibre(15); }
  else if (origine) { L.construire(m, origine.type, origine.x, origine.y, origine.rot); sale = true; }
  fantome = null; origine = null;
  if (deplace) { piece = null; deplace = false; majPalette(); }
}
toile.addEventListener('pointerdown', e => {
  e.preventDefault();
  const p = pointDe(e); doigts.set(e.pointerId, p);
  try { toile.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà fini : sans importance */ }
  if (doigts.size === 1 && !bloque) {
    if (e.button > 0) { panSimple = true; return; }                       // clic droit ou milieu : déplacer la carte
    { const c0 = celluleDe(p), b0 = L.batAt(m, c0.x, c0.y); if (b0 && (b0.type === 'hub' || b0.type === 'pont') && (mode === 'gomme' || mode === 'tourner')) { ouvrePanneau(); return; } }
    if (mode === 'gomme') { gomme = true; efface(p); return; }
    if (mode === 'tourner') { const cc = celluleDe(p); if (L.tournerTapis(m, cc.x, cc.y)) { sale = true; Jeu.vibre(10); } else panSimple = true; return; }
    if (mode === 'construire') { debutConstruction(p, e); return; }
    const cc = celluleDe(p); trace = L.debutTrace(m, cc.x, cc.y); panSimple = !trace;
  } else if (doigts.size === 2) {
    trace = null; panSimple = false; bloque = true; gomme = false;
    if (deplace && origine) { L.construire(m, origine.type, origine.x, origine.y, origine.rot); piece = null; deplace = false; majPalette(); }
    fantome = null; origine = null;
    const g = geste2(); geste = { z: z, wx: (g.mx - ox) / cell(), wy: (g.my - oy) / cell(), d: g.d };
  }
});
toile.addEventListener('pointermove', e => {
  if (!doigts.has(e.pointerId)) return;
  e.preventDefault();
  const avant = doigts.get(e.pointerId), p = pointDe(e); doigts.set(e.pointerId, p);
  if (doigts.size >= 2 && geste) {
    const g = geste2();
    z = Math.min(1.8, Math.max(.5, geste.z * g.d / geste.d));
    ox = g.mx - geste.wx * cell(); oy = g.my - geste.wy * cell(); bornes();
  } else if (gomme) { efface(p);
  } else if (fantome || (mode === 'construire' && piece && doigts.size === 1 && !panSimple)) {
    majFantome(p, e);
  } else if (trace) {
    const evts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    (evts.length ? evts : [e]).forEach(ev => { const cc = celluleDe(pointDe(ev)); L.deplacerTrace(m, trace, cc.x, cc.y); });
    sale = true;
  } else if (panSimple && !bloque) { ox += p.x - avant.x; oy += p.y - avant.y; bornes(); }
});
function leve(e) {
  if (!doigts.has(e.pointerId)) return;
  doigts.delete(e.pointerId);
  if (doigts.size === 0) {
    if (trace && !trace.bouge && !bloque && (() => { const b = L.batAt(m, trace.x, trace.y); return b && (b.type === 'hub' || b.type === 'pont'); })()) ouvrePanneau();
    if (trace) { L.finTrace(m, trace); sale = true; }
    if (mode === 'construire' && !bloque && (fantome || origine)) finConstruction(e);
  }
  if (doigts.size < 2) geste = null;
  if (doigts.size === 0) { trace = null; panSimple = false; bloque = false; gomme = false; fantome = null; }
}
// Souris : la molette zoome autour du curseur
toile.addEventListener('wheel', e => {
  e.preventDefault();
  const p = pointDe(e), wx = (p.x - ox) / cell(), wy = (p.y - oy) / cell();
  z = Math.min(1.8, Math.max(.5, z * Math.exp(-e.deltaY * .0015)));
  ox = p.x - wx * cell(); oy = p.y - wy * cell(); bornes();
}, { passive: false });
toile.addEventListener('pointerup', leve);
toile.addEventListener('pointercancel', leve);
toile.addEventListener('contextmenu', e => e.preventDefault());

// ---- Dessin ----
const ANGLE = d => (d - 1) * Math.PI / 2;     // les sprites de tapis vont vers la droite
const PAS = .25;                              // écart des rayures de la bande, en cases

// Forme d'un tapis : droit, début (rien ne l'alimente) ou virage. `tourne` : +1 virage à droite, -1 à gauche.
function forme(x, y, b) {
  let ent = -1;
  for (let d = 0; d < 4; d++) {
    const v = m.tapis[L.cle(x - D[d][0], y - D[d][1])];
    const alim = v && ((!v.kind && v.dir === d) || v.kind === 'jonction' || (v.kind === 'croisement' && d === b.dir));
    if (alim) { if (ent < 0 || d === b.dir) ent = d; }
  }
  if (ent < 0) return { type: 'debut', ent: b.dir };
  if (ent === b.dir || (ent + 2) % 4 === b.dir) return { type: 'droit', ent: b.dir };
  return { type: 'virage', ent, tourne: (b.dir - ent + 4) % 4 === 1 ? 1 : -1 };
}

// Le virage est fabriqué à partir de l'image du tapis droit, courbée en tranches : les bords tombent donc exactement
// sur ceux des tapis droits voisins. Dessiné une fois pour un virage à droite (entrée à gauche, sortie en bas) ;
// les autres sont ce dessin tourné ou retourné. Repère : unité = 1 case, origine au centre de la case.
const P = 256, DEMI = .45, R0 = .5;           // taille du dessin, demi-largeur de la bande, rayon de l'axe
let virageImg = null;
function virage() {
  if (virageImg) return virageImg;
  const src = IMG['tapis-droit'], cv = document.createElement('canvas'); cv.width = cv.height = P;
  const g = cv.getContext('2d'), N = 48, iw = src.naturalWidth, ih = src.naturalHeight;
  g.translate(P / 2, P / 2); g.scale(P, P); g.translate(-.5, .5);            // centre de l'arc = coin bas-gauche de la case
  for (let i = 0; i < N; i++) {
    const t0 = i / N, th = -Math.PI / 2 + (t0 + .5 / N) * Math.PI / 2, dw = R0 * Math.PI / 2 / N * 1.25;
    g.save(); g.rotate(th); g.transform(0, 1, -1, 0, 0, 0);
    g.drawImage(src, Math.floor(t0 * iw), 0, Math.ceil(iw / N) + 1, ih, -dw / 2, -(R0 + DEMI), dw, 2 * DEMI);
    g.restore();
  }
  return virageImg = cv;
}

// Jonction : une plaque et un bout de tapis vers chaque voisin ; croisement : l'image du croisement.
function dessineNoeud(x, y, b, c) {
  const cx = ox + (x + .5) * c, cy = oy + (y + .5) * c;
  if (b.kind === 'croisement') { ctx.drawImage(IMG.croisement, cx - c / 2, cy - c / 2, c, c); return; }
  for (let d = 0; d < 4; d++) {
    const nx = x + D[d][0], ny = y + D[d][1];
    if (!(m.tapis[L.cle(nx, ny)] || L.batAt(m, nx, ny))) continue;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ANGLE(d)); ctx.beginPath(); ctx.rect(0, -c / 2, c / 2 + 1, c); ctx.clip();
    ctx.drawImage(IMG['tapis-droit'], -c * .52, -c * .45, c * 1.04, c * .9); ctx.restore();
  }
  ctx.fillStyle = '#3a3d41'; ctx.strokeStyle = '#8b9096'; ctx.lineWidth = Math.max(1.5, c * .035);
  ctx.beginPath(); ctx.roundRect(cx - c * .3, cy - c * .3, c * .6, c * .6, c * .1); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#9aa0a6';
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.arc(cx + dx * c * .21, cy + dy * c * .21, c * .035, 0, 7); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,.28)'; ctx.lineWidth = Math.max(1, c * .02); ctx.beginPath(); ctx.moveTo(cx - c * .18, cy); ctx.lineTo(cx + c * .18, cy); ctx.moveTo(cx, cy - c * .18); ctx.lineTo(cx, cy + c * .18); ctx.stroke();
}

function dessineTapis(t, c) {
  const decal = (t * L.VITESSE) % PAS;
  for (const k in m.tapis) {
    const [x, y] = k.split(',').map(Number), b = m.tapis[k];
    if ((x + 1) * c + ox < 0 || x * c + ox > W || (y + 1) * c + oy < 0 || y * c + oy > H) continue;
    if (b.kind) { dessineNoeud(x, y, b, c); continue; }
    const f = forme(x, y, b);
    ctx.save(); ctx.translate(ox + (x + .5) * c, oy + (y + .5) * c); ctx.rotate(ANGLE(f.ent));
    if (f.type === 'virage') {
      ctx.scale(f.tourne, 1);                                // le virage à gauche est le miroir du virage à droite
      ctx.scale(1, f.tourne);
      ctx.drawImage(virage(), -c / 2, -c / 2, c, c);
      ctx.save(); ctx.translate(-c / 2, c / 2); ctx.fillStyle = 'rgba(255,255,255,.10)';   // rayures qui défilent dans la courbe
      for (let i = -1; i < 4; i++) {
        const th = -Math.PI / 2 + (i * PAS + decal) / R0;
        if (th < -Math.PI / 2 - .01 || th > .01) continue;
        ctx.save(); ctx.rotate(th); ctx.fillRect((R0 - DEMI * .7) * c, -c * .015, DEMI * 1.4 * c, c * .03); ctx.restore();
      }
      ctx.restore();
    } else {
      if (f.type === 'debut') ctx.rotate(Math.PI);
      ctx.drawImage(IMG[f.type === 'debut' ? 'tapis-debut' : 'tapis-droit'], -c * .52, -c * .45, c * 1.04, c * .9);
      if (f.type === 'droit') {
        ctx.beginPath(); ctx.rect(-c * .46, -c * .3, c * .92, c * .6); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,.10)';
        for (let i = -3; i < 5; i++) ctx.fillRect((i * PAS + decal) * c, -c * .3, Math.max(1.5, c * .03), c * .6);
      }
    }
    ctx.restore();
  }
}
function dessineItem(it, px, py, ang, c) {
  const bois = it.type === 'bois', brut = it.type === 'calcaire', bloc = it.type === 'bloc';
  const img = bois ? IMG['rondin-' + (1 + (it.id % 3))] : brut ? IMG.calcaire : bloc ? IMG.bloc : IMG['planche-' + (1 + (it.id % 3))];
  const long = c * (bois ? .45 : brut ? .34 : bloc ? .3 : .42), haut = long * img.naturalHeight / img.naturalWidth;
  ctx.save(); ctx.translate(px, py); ctx.rotate(ang);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(1.5, haut * .55, long * .5, haut * .55, 0, 0, 7); ctx.fill();
  ctx.drawImage(img, -long / 2, -haut / 2, long, haut);
  ctx.restore();
}
const angleAxe = d => (d === 0 || d === 2) ? ANGLE(d) : 0;      // une pièce posée vers la gauche se dessine comme vers la droite
function dessineObjets(c) {
  for (const k in m.tapis) {
    const [x, y] = k.split(',').map(Number), b = m.tapis[k];
    if (!b.items.length && !(b.items2 && b.items2.length)) continue;
    if (b.kind) {                                               // jonction : entre par un côté puis attend au centre ; croisement : tout droit
      [b.items, b.items2 || []].forEach(l => l.forEach(it => {
        const v = D[it.dm], r = b.kind === 'croisement' || it.t < .5 ? (it.t - .5) : 0;
        dessineItem(it, ox + (x + .5 + v[0] * r) * c, oy + (y + .5 + v[1] * r) * c, angleAxe(it.dm), c);
      }));
      continue;
    }
    const f = forme(x, y, b);
    b.items.forEach(it => {
      let px, py, ang;
      if (f.type === 'virage') {                                // suit la courbe
        const th = -Math.PI / 2 + it.t * Math.PI / 2;
        let lx = -.5 + R0 * Math.cos(th), ly = .5 + R0 * Math.sin(th), a = th + Math.PI / 2;
        if (f.tourne < 0) { ly = -ly; a = -a; }
        const r = ANGLE(f.ent), co = Math.cos(r), si = Math.sin(r);
        px = ox + (x + .5 + lx * co - ly * si) * c; py = oy + (y + .5 + lx * si + ly * co) * c; ang = a + r;
      } else {
        const de = D[it.de], v = D[b.dir];
        const cx = x + .5 + (it.t < .5 ? de[0] * (it.t - .5) : v[0] * (it.t - .5));
        const cy = y + .5 + (it.t < .5 ? de[1] * (it.t - .5) : v[1] * (it.t - .5));
        px = ox + cx * c; py = oy + cy * c; ang = angleAxe(b.dir);
      }
      dessineItem(it, px, py, ang, c);
    });
  }
}
function dessineBatiment(img, cx, cy, largeur) {
  const h = largeur * img.naturalHeight / img.naturalWidth;
  ctx.drawImage(img, cx - largeur / 2, cy - h / 2, largeur, h);
  return h;
}
// Le gisement de calcaire (2 x 2 cases) : un décor sur lequel on ne pose rien, mais contre lequel se pose la pelleteuse.
function dessineGisements(c) {
  if (!IMG['gisement-calcaire'].complete) return;
  ctx.drawImage(IMG['gisement-calcaire'], ox + 8 * c - c * .08, oy + 5 * c - c * .08, c * 2.16, c * 2.16);
}
function dessineBatiments(t, c) {
  m.bat.forEach(b => {
    const p = { x: ox + b.x * c, y: oy + b.y * c }, w = b.w * c, h = b.h * c;
    if (p.x > W || p.y > H || p.x + w < 0 || p.y + h < 0) return;
    const cx = p.x + w / 2, cy = p.y + h / 2;
    if (b.type === 'bucheron' || b.type === 'pelleteuse') {
      const tremble = b.t > (b.type === 'bucheron' ? 1.9 : 3.3) ? Math.sin(t * 60) * .8 : 0;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate((b.rot || 0) * Math.PI / 2);
      const L2 = (b.rot & 1 ? h : w) * 1.0;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(4, c * .34, L2 * .42, c * .16, 0, 0, 7); ctx.fill();
      dessineBatiment(IMG[b.type === 'bucheron' ? MACHINE_BOIS : 'excavatrice'], tremble, 0, L2);
      ctx.restore();
    } else if (b.type === 'scierie') {
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx + 5, p.y + h * .98, w * .5, h * .14, 0, 0, 7); ctx.fill();
      const hh = dessineBatiment(IMG.scierie, cx, cy, w);
      if (b.actif) {                                         // fumée des cheminées
        for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
          const u = ((t * .5 + i / 4 + k * .3) % 1), fx = cx + w * (k ? .14 : .01) + Math.sin(u * 6 + k) * 5, fy = cy - hh * .42 - u * c * 1.2;
          ctx.fillStyle = 'rgba(210,210,210,' + (.35 * (1 - u)) + ')'; ctx.beginPath(); ctx.arc(fx, fy, c * (.07 + u * .15), 0, 7); ctx.fill();
        }
      }
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < b.stock ? '#c98f5a' : 'rgba(255,255,255,.18)'; ctx.fillRect(p.x + w * .12 + i * c * .2, p.y + h + c * .06, c * .15, c * .06); }
    } else if (b.type === 'concasseur') {
      const img = IMG.concasseur, lg = Math.min(w, h * img.naturalWidth / img.naturalHeight), vib = b.actif ? Math.sin(t * 50) * .9 : 0;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx + 4, p.y + h * .96, w * .46, h * .1, 0, 0, 7); ctx.fill();
      dessineBatiment(img, cx + vib, cy, lg);
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < b.stock ? '#d0d0c8' : 'rgba(255,255,255,.18)'; ctx.fillRect(p.x + w * .12 + i * c * .2, p.y + h + c * .06, c * .15, c * .06); }
    } else if (b.type === 'pont') {
      ctx.save(); ctx.translate(cx, p.y + c * .15); ctx.rotate(-Math.PI / 2);
      ctx.drawImage(IMG.pont, -c * .85, -c * .45, c * 1.7, c * .9); ctx.restore();
    } else if (b.type === 'hub') {
      const s = w * 1.22;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx + 5, cy + h * .08, s * .42, s * .34, 0, 0, 7); ctx.fill();
      dessineBatiment(IMG.hub, cx, cy, s);
    }
  });
}

// Raccords : sur chaque case qui touche une machine, une flèche verte (le tapis entre dans la machine), orange (il en sort) ou une croix rouge
// (le tapis ne sert à rien à cette machine). En mode Tapis ou Tourner, de petits points montrent où on peut brancher.
function dessinePorts(t, c) {
  const voir = mode === 'tapis' || mode === 'tourner', D4 = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  m.bat.forEach(b => {
    const es = L.ES[b.type];
    if (!es || b.type === 'pont') return;
    for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) for (let d = 0; d < 4; d++) {
      const nx = x + D4[d][0], ny = y + D4[d][1];
      if (nx >= b.x && nx < b.x + b.w && ny >= b.y && ny < b.y + b.h) continue;
      const g = L.genreCase(m, nx, ny), bt = m.tapis[L.cle(nx, ny)];
      const mx = ox + (x + .5 + D4[d][0] * .5) * c, my = oy + (y + .5 + D4[d][1] * .5) * c;
      if (mx < -c || my < -c || mx > W + c || my > H + c) continue;
      if (g === 'tapis' && !bt.kind) {
        const vers = bt.dir, dedans = vers === (d + 2) % 4, dehors = vers === d;
        if (!dedans && !dehors) continue;
        const bon = dedans ? es.acc.length > 0 : !!es.prod;
        ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.atan2(dedans ? -D4[d][1] : D4[d][1], dedans ? -D4[d][0] : D4[d][0]) + (dedans ? 0 : Math.PI) + (dedans ? 0 : 0));
        if (bon) {
          // la pointe va vers le sens de circulation : vers la machine (entrée) ou loin d'elle (sortie)
          ctx.rotate(0);
          ctx.fillStyle = dedans ? '#59e08a' : '#ffb347'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
          const k = c * .17; ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(-k * .8, -k * .9); ctx.lineTo(-k * .8, k * .9); ctx.closePath(); ctx.stroke(); ctx.fill();
        } else {
          ctx.rotate(-Math.atan2(dedans ? -D4[d][1] : D4[d][1], dedans ? -D4[d][0] : D4[d][0]) - (dedans ? 0 : Math.PI));
          ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 3.5; ctx.lineCap = 'round'; const k = c * .1;
          ctx.beginPath(); ctx.moveTo(-k, -k); ctx.lineTo(k, k); ctx.moveTo(k, -k); ctx.lineTo(-k, k); ctx.stroke();
        }
        ctx.restore();
      } else if (g === 'vide' && voir) {
        ctx.fillStyle = 'rgba(130,230,255,' + (.35 + .2 * Math.sin(t * 3 + x + y)) + ')';
        ctx.beginPath(); ctx.arc(mx, my, c * .06, 0, 7); ctx.fill();
      }
    }
  });
}
function dessineVerrous(c) {
  if (mode !== 'tourner') return;
  for (const k in m.tapis) {
    const b = m.tapis[k]; if (!b.fixe) continue;
    const [x, y] = k.split(',').map(Number), px = ox + (x + .84) * c, py = oy + (y + .16) * c;
    ctx.fillStyle = '#ffb347'; ctx.strokeStyle = 'rgba(0,0,0,.7)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, c * .09, 0, 7); ctx.stroke(); ctx.fill();
  }
}
function dessineFantome(c) {
  const d = L.dims(piece, rotC), x = ox + fantome.x * c, y = oy + fantome.y * c, w = d[0] * c, h = d[1] * c;
  const cat = L.CATALOGUE[piece], img = IMG[cat.sprite], ok = fantome.ok;
  ctx.save(); ctx.globalAlpha = .65;
  if (cat.w > 1 || cat.h > 1) {
    ctx.translate(x + w / 2, y + h / 2); ctx.rotate(cat.tourne ? rotC * Math.PI / 2 : 0);
    const asp = img.naturalWidth / img.naturalHeight, L2 = cat.tourne ? (rotC & 1 ? h : w) : Math.min(w, h * asp), hh = L2 / asp;
    ctx.drawImage(img, -L2 / 2, -hh / 2, L2, hh);
  } else ctx.drawImage(img, x + c * .05, y + c * .05, c * .9, c * .9);
  ctx.restore();
  ctx.fillStyle = ok ? 'rgba(120,255,170,.18)' : 'rgba(255,90,90,.28)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = ok ? 'rgba(150,255,190,.9)' : 'rgba(255,110,110,.95)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
  if (!ok && fantome.raison) { ctx.font = '700 12px Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(fantome.raison, x + w / 2, y - 6); }
}

function dessine(t) {
  ctx.clearRect(0, 0, W, H);
  const c = cell();
  ctx.fillStyle = '#0b0a10'; ctx.fillRect(0, 0, W, H);
  if (!pretes()) { ctx.fillStyle = '#c9c2e0'; ctx.font = '700 14px Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Chargement…', W / 2, H / 2); return; }
  ctx.drawImage(IMG.ile, ox, oy, m.w * c, m.h * c);
  dessineGisements(c); dessineTapis(t, c); dessineObjets(c); dessineBatiments(t, c); dessinePorts(t, c); dessineVerrous(c);
  if (fantome && piece) dessineFantome(c);
  if (trace) {                                               // case sous le doigt
    const x = ox + trace.x * c, y = oy + trace.y * c;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, c - 2, c - 2);
  }
}

// ---- Texte du haut et conseils ----
let derAide = '';
function interface_() {
  const h = m.hub, now = performance.now();
  talkie(now);
  let aide = '';
  const aBois = m.bat.some(x => x.type === 'bucheron'), aScie = m.bat.some(x => x.type === 'scierie');
  if (h.livreTotal === 0) {
    if (!aBois) aide = mode === 'construire' ? 'Choisis l\'abatteuse, glisse-la jusqu\'à la forêt (à gauche) et relâche.' : 'Touche Construire, prends une abatteuse et pose-la contre les arbres.';
    else if (!aScie) aide = 'Construis maintenant une scierie, n\'importe où dans la clairière.';
    else if (!Object.keys(m.tapis).length) aide = 'Mode Tapis : glisse ton doigt de l\'abatteuse jusqu\'à la scierie.';
    else if (m.stats.bois === 0) aide = 'Continue jusqu\'à la scierie : le tapis doit pointer vers elle.';
    else if (m.stats.planches === 0) aide = 'Le bois arrive. Les planches vont sortir.';
    else aide = 'Trace maintenant de la scierie jusqu\'au pont, vers le Hub.';
  }
  if (!aide && h.idx >= 2 && !m.bat.some(x => x.type === 'pelleteuse')) aide = 'Nouveau : la pelleteuse. Construire, puis pose-la contre le gisement de calcaire (à droite).';
  else if (!aide && h.idx >= 3 && !m.bat.some(x => x.type === 'concasseur') && m.bat.some(x => x.type === 'pelleteuse')) aide = 'Le concasseur transforme le calcaire en blocs : pose-le sur le trajet du calcaire, puis relie-le au Hub.';
  if (mode === 'tourner') aide = 'Touche un tapis pour le tourner d\'un quart de tour. Un point orange = sens verrouillé. Au bout de 4 touches, il redevient automatique.';
  if (mode === 'construire' && piece && !aide) aide = 'Glisse sur la carte, relâche pour poser. Touche une machine pour la tourner, glisse-la pour la déplacer.';
  if (panneauOuvert) aide = '';
  if (aide !== derAide) { $('aide').textContent = aide; $('aide').hidden = !aide; derAide = aide; }
}

// ---- Boucle ----
const cadence = Jeu.cadence();
function boucle(ms) {
  requestAnimationFrame(boucle);
  const dt = cadence(ms);
  if (!dt) return;
  L.maj(m, Math.min(dt, .1));
  evenements(); interface_(); dessine(ms / 1000);
  if (sale && Date.now() - dernierSauve > 2000) sauver();
}

// ---- Réglages ----
function texteTest() { $('bt-test').textContent = 'Mode test (quantités ÷ 5) : ' + (modeTest.val ? 'oui' : 'non'); }
$('bt-test').onclick = () => { modeTest.bascule(); L.reglerEchelle(modeTest.val ? .2 : 1); texteTest(); derRappel = ''; };
function texteVib() { $('bt-vib').textContent = 'Vibration : ' + (reg.vibration.val ? 'oui' : 'non'); }
$('bt-vib').onclick = () => { reg.vibration.bascule(); texteVib(); if (reg.vibration.val) Jeu.vibre(40); };
Jeu.boutonEco($('bt-eco'), () => ajuste(false));
let confirmeVider = 0;
$('bt-vider').onclick = () => {
  if (Date.now() - confirmeVider > 3000) { confirmeVider = Date.now(); $('bt-vider').textContent = 'Sûre ? Touche encore pour effacer'; return; }
  m = L.creerMonde(); sauver(); hist.length = 0; hist.push({ qui: L.commande(m.hub.idx).qui, humeur: 'neutre', texte: demande(), t: Date.now() }); nonLus = 1; sauverMessages(); derRappel = ''; $('bt-vider').textContent = 'Tout effacer'; confirmeVider = 0;
};
$('bt-reg').onclick = () => $('reglages').classList.add('ouvert');
$('bt-fermer').onclick = () => $('reglages').classList.remove('ouvert');
$('bt-maj').onclick = () => MT.refresh();
$('radar').onclick = () => recentre();
function choisit(nom) {
  mode = nom; if (nom !== 'construire') { piece = null; fantome = null; origine = null; deplace = false; }
  ['tapis', 'tourner', 'gomme', 'construire'].forEach(k => $('bt-' + k).classList.toggle('actif', nom === k));
  majPalette();
}
$('bt-tapis').onclick = () => choisit('tapis');
$('bt-tourner').onclick = () => choisit(mode === 'tourner' ? 'tapis' : 'tourner');
$('bt-gomme').onclick = () => choisit('gomme');
$('bt-construire').onclick = () => choisit(mode === 'construire' ? 'tapis' : 'construire');
function tourner() { if (piece && L.CATALOGUE[piece].tourne) rotC = (rotC + 1) % 4; }
addEventListener('keydown', e => { if (e.key === 'r' || e.key === 'R') tourner(); });
// Palette : une carte par élément du catalogue ; les éléments pas encore débloqués sont grisés et disent à quelle commande.
const pal = $('palette');
Object.keys(L.CATALOGUE).forEach(id => {
  const c = L.CATALOGUE[id], b = document.createElement('button'); b.className = 'carte'; b.dataset.id = id;
  b.innerHTML = '<img src="img/' + c.sprite + '.webp" alt=""><span>' + c.nom + '</span><small></small>';
  b.onclick = () => {
    if (!L.disponible(m, id)) { dit('« ' + c.nom + ' » : pas encore. Je te l\'offre à la commande ' + (c.palier + 1) + '.', 3); return; }
    piece = piece === id ? null : id; rotC = 0; fantome = null; majPalette();
  };
  pal.appendChild(b);
});
const bTourner = document.createElement('button'); bTourner.className = 'tourner'; bTourner.textContent = 'Tourner'; bTourner.onclick = tourner; pal.appendChild(bTourner);
function majPalette() {
  const etait = pal.hidden; pal.hidden = mode !== 'construire';
  if (etait !== pal.hidden && W) ajuste(false);        // la carte rétrécit quand la palette s'ouvre
  if (pal.hidden) return;
  pal.querySelectorAll('.carte').forEach(b => {
    const id = b.dataset.id, ok = L.disponible(m, id);
    b.classList.toggle('sel', piece === id); b.classList.toggle('verrou', !ok);
    b.querySelector('small').textContent = ok ? '' : 'Commande ' + (L.CATALOGUE[id].palier + 1);
  });
  bTourner.hidden = !(piece && L.CATALOGUE[piece].tourne);
}
$('vers').textContent = 'Version ' + VERSION;
// ---- Mise à jour automatique : on compare la version qui tourne avec celle du serveur, et on recharge (la partie est sauvée avant) ----
$('vers-coin').textContent = 'v' + VERSION;
const tentee = () => sessionStorage.getItem('ilusine.majTentee');
async function verifieVersion() {
  try {
    const r = await fetch('jeu.js?c=' + Date.now(), { cache: 'no-store' }), t = await r.text();
    const v = (t.match(/const VERSION = '([^']+)'/) || [])[1];
    if (!v || v === VERSION) return;
    if (doigts.size) return;                                   // pas en plein geste : on réessaiera
    if (tentee() === v) { $('vers-coin').textContent = 'v' + VERSION + ' : v' + v + ' dispo, touche ici'; $('vers-coin').classList.add('dispo'); return; }
    sessionStorage.setItem('ilusine.majTentee', v);
    $('vers-coin').textContent = 'mise à jour vers v' + v + '...'; $('vers-coin').classList.add('dispo');
    setTimeout(() => MT.refresh(), 900);
  } catch (e) { /* hors ligne : tant pis */ }
}
$('vers-coin').onclick = () => MT.refresh();
setTimeout(verifieVersion, 1500); setInterval(verifieVersion, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) verifieVersion(); });
texteVib(); texteTest(); majPalette();
// Après pwa.js : son zoom (mode « site pour ordinateur » de Brave) doit être posé avant qu'on mesure l'écran.
function demarre() { ajuste(true); requestAnimationFrame(boucle); }
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', demarre); else demarre();
window.__ilusine = { get m() { return m; }, L, cam: () => ({ z, ox, oy, c: cell() }), recentre };
