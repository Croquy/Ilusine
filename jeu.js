// Îlusine : écran, dessin et doigts. La logique (tapis, bâtiments, tracé) est dans logique.js.
// Rendu avec des images (dossier img/) : fond de l'île, tapis, machines, objets. Une doigt trace, deux doigts déplacent et zooment.
const VERSION = '0.2.0';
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

// ---- Images ----
const NOMS = ['ile', 'tapis-droit', 'tapis-virage', 'tapis-debut', 'rondin-1', 'rondin-2', 'rondin-3', 'planche-1', 'planche-2', 'planche-3',
  'excavatrice', 'scierie', 'hub', 'pont'];
const IMG = {}; let chargees = 0;
NOMS.forEach(n => { const i = new Image(); i.onload = () => chargees++; i.src = 'img/' + n + '.webp?v=' + VERSION; IMG[n] = i; });
const pretes = () => chargees >= NOMS.length;

// ---- Paroles du Hub ----
const DEMANDES = ['Je commence petit : {n} planches, s\'il te plaît.', '{n} planches ! J\'ai pris de l\'appétit.', '{n} planches. Je suis difficile, tu sais.',
  '{n} planches, et plus vite que ça !', '{n} planches. Tu me gâtes, je ne dis rien.'];
const MERCIS = ['Miam. Merci !', 'Délicieux. Maintenant je vois plus gros.', 'Tu as la main verte. Enfin, la main à planches.', 'Encore, encore !', 'Je ne dirai jamais « j\'en ai assez ».'];
const REFUS = ['Du bois brut ? Je ne suis pas un castor.', 'Bois non raboté refusé. Passe par la scierie !', 'Ça, c\'est un tronc. Moi je veux des planches.'];
let parole = null, paroleJusqua = 0;
function dit(t, s) { parole = t; paroleJusqua = performance.now() + s * 1000; }
function demande() { return DEMANDES[m.hub.idx % DEMANDES.length].replace('{n}', m.hub.total); }
function evenements() {
  m.events.splice(0).forEach(e => {
    if (e.t === 'commande') { dit(MERCIS[e.idx % MERCIS.length], 3.5); Jeu.vibre([30, 40, 30]); sale = true; }
    else if (e.t === 'refus') dit(REFUS[Math.floor(Math.random() * REFUS.length)], 3);
    else if (e.t === 'livre') sale = true;
  });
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
  $('app').style.height = Jeu.hauteurUtile() + 'px';
  W = toile.clientWidth; H = toile.clientHeight;
  const n = Jeu.nettete(3, 1.75);
  toile.width = Math.round(W * n); toile.height = Math.round(H * n);
  ctx.setTransform(n, 0, 0, n, 0, 0);
  if (premier) recentre(); else bornes();
}
addEventListener('resize', () => ajuste(false));

// ---- Doigts : un doigt trace (ou déplace la carte s'il part d'une case bloquée), deux doigts déplacent et zooment ----
const doigts = new Map();
let trace = null, geste = null, panSimple = false, bloque = false;
function pointDe(e) { const r = toile.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H }; }
function celluleDe(p) { const c = cell(); return { x: Math.floor((p.x - ox) / c), y: Math.floor((p.y - oy) / c) }; }
function geste2() {
  const [a, b] = [...doigts.values()];
  return { mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, d: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)) };
}
toile.addEventListener('pointerdown', e => {
  e.preventDefault();
  const p = pointDe(e); doigts.set(e.pointerId, p);
  try { toile.setPointerCapture(e.pointerId); } catch (err) { /* pointeur déjà fini : sans importance */ }
  if (doigts.size === 1 && !bloque) {
    const cc = celluleDe(p); trace = L.debutTrace(m, cc.x, cc.y); panSimple = !trace;
  } else if (doigts.size === 2) {
    trace = null; panSimple = false; bloque = true;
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
  } else if (trace) {
    const evts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    (evts.length ? evts : [e]).forEach(ev => { const cc = celluleDe(pointDe(ev)); L.deplacerTrace(m, trace, cc.x, cc.y); });
    sale = true;
  } else if (panSimple && !bloque) { ox += p.x - avant.x; oy += p.y - avant.y; bornes(); }
});
function leve(e) {
  if (!doigts.has(e.pointerId)) return;
  doigts.delete(e.pointerId);
  if (trace && doigts.size === 0) { L.finTrace(m, trace); sale = true; }
  if (doigts.size < 2) geste = null;
  if (doigts.size === 0) { trace = null; panSimple = false; bloque = false; }
}
toile.addEventListener('pointerup', leve);
toile.addEventListener('pointercancel', leve);
toile.addEventListener('contextmenu', e => e.preventDefault());

// ---- Dessin ----
const ANGLE = d => (d - 1) * Math.PI / 2;     // les sprites de tapis vont vers la droite
function dessineTapis(t, c) {
  const phase = (t * L.VITESSE * .5) % 1;
  for (const k in m.tapis) {
    const [x, y] = k.split(',').map(Number), b = m.tapis[k];
    if ((x + 1) * c + ox < 0 || x * c + ox > W || (y + 1) * c + oy < 0 || y * c + oy > H) continue;
    // d'où vient le bois ? un tapis voisin qui pointe vers nous
    let entrant = -1;
    for (let d = 0; d < 4; d++) {
      const v = m.tapis[L.cle(x - D[d][0], y - D[d][1])];
      if (v && v.dir === d) { if (entrant < 0 || d === b.dir) entrant = d; }
    }
    ctx.save(); ctx.translate(ox + (x + .5) * c, oy + (y + .5) * c);
    if (entrant >= 0 && entrant !== b.dir && (entrant + 2) % 4 !== b.dir) {
      // virage : le sprite relie le bas et la droite ; on le tourne pour relier le côté d'entrée et le côté de sortie
      const a = (entrant + 2) % 4, s = (b.dir === (a + 1) % 4) ? a : b.dir;
      ctx.rotate(((s - 1 + 4) % 4) * Math.PI / 2);
      ctx.drawImage(IMG['tapis-virage'], -c / 2, -c / 2, c, c);
    } else {
      ctx.rotate(ANGLE(b.dir) + (entrant < 0 ? Math.PI : 0));
      ctx.drawImage(IMG[entrant < 0 ? 'tapis-debut' : 'tapis-droit'], -c * .52, -c * .45, c * 1.04, c * .9);
      if (entrant >= 0) {                                  // la bande défile
        ctx.beginPath(); ctx.rect(-c * .46, -c * .3, c * .92, c * .6); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,.10)';
        for (let i = -1; i < 7; i++) ctx.fillRect(-c * .5 + ((i + phase) / 6) * c * 1.1, -c * .3, Math.max(1, c * .03), c * .6);
      }
    }
    ctx.restore();
  }
}
function dessineObjets(c) {
  for (const k in m.tapis) {
    const [x, y] = k.split(',').map(Number), b = m.tapis[k];
    b.items.forEach(it => {
      const de = D[it.de], v = D[b.dir];
      const cx = x + .5 + (it.t < .5 ? de[0] * (it.t - .5) : v[0] * (it.t - .5));
      const cy = y + .5 + (it.t < .5 ? de[1] * (it.t - .5) : v[1] * (it.t - .5));
      const px = ox + cx * c, py = oy + cy * c;
      const img = it.type === 'bois' ? IMG['rondin-' + (1 + (Math.floor(it.t * 7 + x + y) % 3 + 3) % 3)] : IMG['planche-' + (1 + ((x * 3 + y) % 3 + 3) % 3)];
      const long = c * (it.type === 'bois' ? .6 : .55), haut = long * img.naturalHeight / img.naturalWidth;
      ctx.save(); ctx.translate(px, py); ctx.rotate(ANGLE(b.dir) * (D[b.dir][1] ? 1 : 0) + (D[b.dir][1] ? 0 : 0));
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(1.5, haut * .55, long * .5, haut * .55, 0, 0, 7); ctx.fill();
      ctx.drawImage(img, -long / 2, -haut / 2, long, haut);
      ctx.restore();
    });
  }
}
function dessineBatiment(img, cx, cy, largeur) {
  const h = largeur * img.naturalHeight / img.naturalWidth;
  ctx.drawImage(img, cx - largeur / 2, cy - h / 2, largeur, h);
  return h;
}
function dessineBatiments(t, c) {
  m.bat.forEach(b => {
    const p = { x: ox + b.x * c, y: oy + b.y * c }, w = b.w * c, h = b.h * c;
    if (p.x > W || p.y > H || p.x + w < 0 || p.y + h < 0) return;
    const cx = p.x + w / 2, cy = p.y + h / 2;
    if (b.type === 'bucheron') {
      const tremble = b.t > 1.9 ? Math.sin(t * 60) * .8 : 0;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx + 4, cy + h * .38, w * .46, h * .16, 0, 0, 7); ctx.fill();
      dessineBatiment(IMG.excavatrice, cx + tremble, cy, w * 1.08);
    } else if (b.type === 'scierie') {
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(cx + 5, p.y + h * .98, w * .5, h * .14, 0, 0, 7); ctx.fill();
      const hh = dessineBatiment(IMG.scierie, cx, cy + h * .02, w * 1.12);
      if (b.actif) {                                         // fumée des cheminées
        for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
          const u = ((t * .5 + i / 4 + k * .3) % 1), fx = cx + w * (k ? .14 : .01) + Math.sin(u * 6 + k) * 5, fy = cy - hh * .42 - u * c * 1.2;
          ctx.fillStyle = 'rgba(210,210,210,' + (.35 * (1 - u)) + ')'; ctx.beginPath(); ctx.arc(fx, fy, c * (.07 + u * .15), 0, 7); ctx.fill();
        }
      }
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < b.stock ? '#c98f5a' : 'rgba(255,255,255,.18)'; ctx.fillRect(p.x + w * .12 + i * c * .2, p.y + h + c * .06, c * .15, c * .06); }
    } else if (b.type === 'pont') {
      ctx.save(); ctx.translate(cx, p.y + c * .15); ctx.rotate(-Math.PI / 2);
      ctx.drawImage(IMG.pont, -c * .85, -c * .45, c * 1.7, c * .9); ctx.restore();
    } else if (b.type === 'hub') {
      const he = m.hub, s = w * 1.22;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(cx + 5, cy + h * .08, s * .42, s * .34, 0, 0, 7); ctx.fill();
      dessineBatiment(IMG.hub, cx, cy, s);
      // la bouche s'ouvre quand il mange, grimace quand on lui donne du bois brut
      const bx = cx, by = cy + s * .135;
      if (he.mange > 0) { ctx.fillStyle = '#050308'; ctx.beginPath(); ctx.ellipse(bx, by, s * .1, s * .045 + Math.sin(t * 25) * 2, 0, 0, 7); ctx.fill(); ctx.strokeStyle = 'rgba(255,121,198,.8)'; ctx.lineWidth = 2; ctx.stroke(); }
      else if (he.refus > 0) { ctx.strokeStyle = '#050308'; ctx.lineWidth = s * .03; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(bx, by + s * .06, s * .09, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      if (he.mange > 0 || he.refus > 0) {                    // voyants roses
        ctx.strokeStyle = 'rgba(255,121,198,' + (he.refus > 0 ? .5 + .4 * Math.sin(t * 20) : .8) + ')'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cx, cy, s * .36, 0, 7); ctx.stroke();
      }
    }
  });
}

function dessine(t) {
  ctx.clearRect(0, 0, W, H);
  const c = cell();
  ctx.fillStyle = '#0b0a10'; ctx.fillRect(0, 0, W, H);
  if (!pretes()) { ctx.fillStyle = '#c9c2e0'; ctx.font = '700 14px Quicksand, sans-serif'; ctx.textAlign = 'center'; ctx.fillText('Chargement…', W / 2, H / 2); return; }
  ctx.drawImage(IMG.ile, ox, oy, m.w * c, m.h * c);
  dessineTapis(t, c); dessineObjets(c); dessineBatiments(t, c);
  if (trace) {                                               // case sous le doigt
    const x = ox + trace.x * c, y = oy + trace.y * c;
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, c - 2, c - 2);
  }
}

// ---- Texte du haut et conseils ----
let derTexte = '', derProg = '', derAide = '';
function interface_() {
  const h = m.hub, now = performance.now();
  const txt = parole && now < paroleJusqua ? parole : demande();
  if (txt !== derTexte) { $('texte').textContent = txt; derTexte = txt; }
  const prog = h.livre + ' / ' + h.total + ' planches';
  if (prog !== derProg) {
    $('barre').firstElementChild.style.width = (100 * h.livre / h.total) + '%';
    $('cmd').textContent = 'Commande ' + (h.idx + 1); $('prog').textContent = prog; derProg = prog;
  }
  let aide = '';
  if (h.livreTotal === 0) {
    if (!Object.keys(m.tapis).length) aide = 'Glisse ton doigt d\'une excavatrice jusqu\'à la scierie. Deux doigts : déplacer et zoomer.';
    else if (m.stats.bois === 0) aide = 'Continue jusqu\'à la scierie : le tapis doit pointer vers elle.';
    else if (m.stats.planches === 0) aide = 'Le bois arrive. Les planches vont sortir.';
    else aide = 'Trace maintenant de la scierie jusqu\'au pont, vers le Hub.';
  }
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
function texteVib() { $('bt-vib').textContent = 'Vibration : ' + (reg.vibration.val ? 'oui' : 'non'); }
$('bt-vib').onclick = () => { reg.vibration.bascule(); texteVib(); if (reg.vibration.val) Jeu.vibre(40); };
Jeu.boutonEco($('bt-eco'), () => ajuste(false));
let confirmeVider = 0;
$('bt-vider').onclick = () => {
  if (Date.now() - confirmeVider > 3000) { confirmeVider = Date.now(); $('bt-vider').textContent = 'Sûre ? Touche encore pour effacer'; return; }
  m = L.creerMonde(); sauver(); $('bt-vider').textContent = 'Tout effacer'; confirmeVider = 0;
};
$('bt-reg').onclick = () => $('reglages').classList.add('ouvert');
$('bt-fermer').onclick = () => $('reglages').classList.remove('ouvert');
$('bt-maj').onclick = () => MT.refresh();
$('bt-centre').onclick = () => recentre();
$('vers').textContent = 'v' + VERSION;
texteVib();
// Après pwa.js : son zoom (mode « site pour ordinateur » de Brave) doit être posé avant qu'on mesure l'écran.
function demarre() { ajuste(true); requestAnimationFrame(boucle); }
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', demarre); else demarre();
window.__ilusine = { get m() { return m; }, L, cam: () => ({ z, ox, oy, c: cell() }), recentre };
