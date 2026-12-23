// Îlusine : écran, dessin et doigt. La logique (tapis, bâtiments, tracé) est dans logique.js.
const VERSION = '0.1.0';
const L = window.Logique, D = L.DIRS;
const C = { bg: '#0d0a1a', surf: '#1a1530', surf2: '#221c3d', violet: '#bd93f9', rose: '#ff79c6', cyan: '#8be9fd', menthe: '#98fbca', texte: '#f1eefc', dim: '#8b84a8' };
const $ = id => document.getElementById(id);

// ---- Sauvegarde (localStorage, convertie à la lecture, jamais effacée par une mise à jour) ----
const CLE = 'ilusine.sauvegarde';
let m = L.creerMonde();
try { const s = localStorage.getItem(CLE); if (s) L.importer(m, JSON.parse(s)); } catch (e) { /* sauvegarde illisible : on repart propre sans l'écraser avant le prochain changement */ }
let sale = false, dernierSauve = 0;
function sauver() { try { localStorage.setItem(CLE, JSON.stringify(L.exporter(m))); sale = false; dernierSauve = Date.now(); } catch (e) {} }
window.sauver = sauver;

const reg = Jeu.reglagesSonVibration('ilusine');

// ---- Paroles du Hub ----
const DEMANDES = ['Je commence petit : {n} planches, s\'il te plaît.', '{n} planches ! J\'ai pris de l\'appétit.', '{n} planches. Je suis difficile, tu sais.',
  '{n} planches, et plus vite que ça !', '{n} planches. Tu me gâtes, je ne dis rien.'];
const MERCIS = ['Miam. Merci !', 'Délicieux. Maintenant je vois plus gros.', 'Tu as la main verte. Enfin, la main à planches.', 'Encore, encore !', 'Je ne dirai jamais « j\'en ai assez ».'];
const REFUS = ['Du bois brut ? Je ne suis pas un castor.', 'Bois non raboté refusé. Passe par la scierie !', 'Ça, c\'est un tronc. Moi je veux des planches.'];
let parole = null, paroleJusqua = 0;
function dit(t, s) { parole = t; paroleJusqua = performance.now() + s * 1000; }
function demande() { return DEMANDES[m.hub.idx % DEMANDES.length].replace('{n}', m.hub.total); }

function vibre(p) { Jeu.vibre(p); }
function evenements() {
  m.events.splice(0).forEach(e => {
    if (e.t === 'commande') { dit(MERCIS[e.idx % MERCIS.length], 3.5); vibre([30, 40, 30]); sale = true; }
    else if (e.t === 'refus') dit(REFUS[Math.floor(Math.random() * REFUS.length)], 3);
    else if (e.t === 'livre') sale = true;
  });
}

// ---- Écran ----
const toile = $('toile'), ctx = toile.getContext('2d');
let W = 0, H = 0, c = 40, ox = 0, oy = 0;
function ajuste() {
  $('app').style.height = Jeu.hauteurUtile() + 'px';
  W = toile.clientWidth; H = toile.clientHeight;
  const n = Jeu.nettete(3, 1.75);
  toile.width = Math.round(W * n); toile.height = Math.round(H * n);
  ctx.setTransform(n, 0, 0, n, 0, 0);
  c = Math.floor(Math.min(W / m.w, H / m.h));
  ox = Math.round((W - c * m.w) / 2); oy = Math.round((H - c * m.h) / 2);
}
addEventListener('resize', ajuste);

// ---- Doigt ----
let trace = null;
function celluleDe(e) {
  const r = toile.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width * W, py = (e.clientY - r.top) / r.height * H;
  return { x: Math.floor((px - ox) / c), y: Math.floor((py - oy) / c) };
}
toile.addEventListener('pointerdown', e => {
  e.preventDefault();
  const p = celluleDe(e);
  trace = L.debutTrace(m, p.x, p.y);
  if (trace) toile.setPointerCapture(e.pointerId);
});
toile.addEventListener('pointermove', e => {
  if (!trace) return;
  e.preventDefault();
  const evts = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  (evts.length ? evts : [e]).forEach(ev => { const p = celluleDe(ev); L.deplacerTrace(m, trace, p.x, p.y); });
  sale = true;
});
function fini(e) {
  if (!trace) return;
  L.finTrace(m, trace); trace = null; sale = true;
}
toile.addEventListener('pointerup', fini);
toile.addEventListener('pointercancel', fini);
toile.addEventListener('contextmenu', e => e.preventDefault());

// ---- Dessin ----
function rond(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function pos(cx, cy) { return { x: ox + cx * c, y: oy + cy * c }; }

function dessineDecor(t) {
  for (const k in m.decor) {
    const [x, y] = k.split(',').map(Number), g = m.decor[k], p = pos(x, y);
    if (g === 'mer') {
      ctx.fillStyle = 'rgba(56,189,248,.06)'; ctx.fillRect(p.x, p.y, c, c);
      ctx.strokeStyle = 'rgba(139,233,253,.22)'; ctx.lineWidth = 1.5; ctx.beginPath();
      const o = Math.sin(t + x * 1.7 + y) * 3;
      ctx.moveTo(p.x + c * .2, p.y + c * .55 + o); ctx.quadraticCurveTo(p.x + c * .35, p.y + c * .4 + o, p.x + c * .5, p.y + c * .55 + o); ctx.quadraticCurveTo(p.x + c * .65, p.y + c * .7 + o, p.x + c * .8, p.y + c * .55 + o);
      ctx.stroke();
    } else if (g === 'lac') {
      ctx.fillStyle = 'rgba(56,189,248,.14)'; rond(p.x + 1, p.y + 1, c - 2, c - 2, 8); ctx.fill();
      ctx.strokeStyle = 'rgba(139,233,253,.35)'; ctx.lineWidth = 1.5; ctx.beginPath();
      const o = Math.sin(t * 1.3 + x * 2 + y) * 2;
      ctx.moveTo(p.x + c * .25, p.y + c * .5 + o); ctx.quadraticCurveTo(p.x + c * .5, p.y + c * .3 + o, p.x + c * .75, p.y + c * .5 + o); ctx.stroke();
    } else if (g === 'arbre') {
      arbre(p.x + c / 2, p.y + c / 2, c * .8, .55);
    } else if (g === 'cristal') {
      ctx.strokeStyle = C.violet; ctx.fillStyle = 'rgba(189,147,249,.18)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x + c * .5, p.y + c * .15); ctx.lineTo(p.x + c * .72, p.y + c * .5); ctx.lineTo(p.x + c * .5, p.y + c * .85); ctx.lineTo(p.x + c * .28, p.y + c * .5); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }
}
function arbre(cx, cy, h, a) {
  ctx.globalAlpha = a; ctx.strokeStyle = C.menthe; ctx.fillStyle = 'rgba(152,251,202,.10)'; ctx.lineWidth = 2; ctx.lineJoin = 'round';
  for (let i = 0; i < 2; i++) {
    const by = cy + h * (.2 - i * .28), w = h * (.36 - i * .08);
    ctx.beginPath(); ctx.moveTo(cx, by - h * .34); ctx.lineTo(cx + w, by + h * .12); ctx.lineTo(cx - w, by + h * .12); ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function dessineTapis(t) {
  const phase = (t * L.VITESSE * .5) % 1;
  for (const k in m.tapis) {
    const [x, y] = k.split(',').map(Number), b = m.tapis[k], p = pos(x, y);
    ctx.fillStyle = C.surf2; rond(p.x + 2, p.y + 2, c - 4, c - 4, c * .22); ctx.fill();
    ctx.strokeStyle = 'rgba(189,147,249,.35)'; ctx.lineWidth = 1; ctx.stroke();
    const v = D[b.dir], cx = p.x + c / 2, cy = p.y + c / 2;
    ctx.strokeStyle = C.cyan; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.globalAlpha = .75;
    for (let i = 0; i < 2; i++) {
      const u = (phase + i / 2) % 1, ax = cx + v[0] * (u - .5) * c * .8, ay = cy + v[1] * (u - .5) * c * .8, s = c * .13;
      const px = -v[1], py = v[0];
      ctx.beginPath(); ctx.moveTo(ax - v[0] * s + px * s, ay - v[1] * s + py * s); ctx.lineTo(ax, ay); ctx.lineTo(ax - v[0] * s - px * s, ay - v[1] * s - py * s); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}
function dessineObjets() {
  for (const k in m.tapis) {
    const [x, y] = k.split(',').map(Number), b = m.tapis[k];
    b.items.forEach(it => {
      const de = D[it.de], v = D[b.dir];
      const cx = x + .5 + (it.t < .5 ? de[0] * (it.t - .5) : v[0] * (it.t - .5));
      const cy = y + .5 + (it.t < .5 ? de[1] * (it.t - .5) : v[1] * (it.t - .5));
      const px = ox + cx * c, py = oy + cy * c, r = c * .17;
      if (it.type === 'bois') {
        ctx.fillStyle = 'rgba(255,121,198,.25)'; ctx.beginPath(); ctx.arc(px, py, r * 1.7, 0, 7); ctx.fill();
        ctx.fillStyle = C.rose; ctx.beginPath(); ctx.arc(px, py, r, 0, 7); ctx.fill();
        ctx.strokeStyle = C.bg; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(px, py, r * .5, 0, 7); ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(139,233,253,.22)'; rond(px - r * 1.6, py - r * 1.1, r * 3.2, r * 2.2, 4); ctx.fill();
        ctx.fillStyle = C.cyan; rond(px - r * 1.2, py - r * .7, r * 2.4, r * 1.4, 3); ctx.fill();
      }
    });
  }
}

function etiquette(txt, x, y) {
  ctx.font = '700 11px Quicksand, sans-serif'; ctx.fillStyle = C.dim; ctx.textAlign = 'center'; ctx.fillText(txt, x, y);
}
function dessineBatiments(t) {
  m.bat.forEach(b => {
    const p = pos(b.x, b.y), w = b.w * c, h = b.h * c;
    if (b.type === 'bucheron') {
      ctx.fillStyle = 'rgba(255,121,198,.10)'; rond(p.x + 2, p.y + 2, w - 4, h - 4, c * .22); ctx.fill();
      ctx.strokeStyle = C.rose; ctx.lineWidth = 2; ctx.stroke();
      arbre(p.x + w / 2, p.y + h * .46, c * .8, 1);
      const k = Math.min(1, b.t / 2.4); // jauge sous l'arbre
      ctx.fillStyle = 'rgba(255,121,198,.35)'; ctx.fillRect(p.x + c * .2, p.y + c * .86, c * .6 * k, 3);
    } else if (b.type === 'scierie') {
      ctx.fillStyle = 'rgba(139,233,253,.08)'; rond(p.x + 3, p.y + 3, w - 6, h - 6, c * .3); ctx.fill();
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 2; ctx.stroke();
      const cx = p.x + w / 2, cy = p.y + h / 2 - 3, R = c * .62, a = b.actif ? t * 6 : 0;
      ctx.strokeStyle = C.cyan; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, R * .7, 0, 7); ctx.stroke();
      ctx.beginPath(); for (let i = 0; i < 8; i++) { const an = a + i * Math.PI / 4; ctx.moveTo(cx + Math.cos(an) * R * .7, cy + Math.sin(an) * R * .7); ctx.lineTo(cx + Math.cos(an + .25) * R, cy + Math.sin(an + .25) * R); ctx.lineTo(cx + Math.cos(an + .5) * R * .7, cy + Math.sin(an + .5) * R * .7); } ctx.stroke();
      ctx.fillStyle = C.cyan; ctx.beginPath(); ctx.arc(cx, cy, 3, 0, 7); ctx.fill();
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i < b.stock ? C.rose : 'rgba(255,255,255,.12)'; ctx.fillRect(p.x + w / 2 - 22 + i * 12, p.y + h - 10, 9, 4); }
      etiquette('Scierie', p.x + w / 2, p.y + 12);
    } else if (b.type === 'pont') {
      ctx.fillStyle = 'rgba(189,147,249,.12)'; rond(p.x + 3, p.y + 3, w - 6, h - 6, 8); ctx.fill();
      ctx.strokeStyle = C.violet; ctx.lineWidth = 2; ctx.setLineDash([6, 5]); ctx.lineDashOffset = -t * 20; ctx.stroke(); ctx.setLineDash([]);
      etiquette('Pont', p.x + w / 2, p.y + h / 2 + 4);
    } else if (b.type === 'hub') dessineHub(b, p, w, h, t);
  });
}
function dessineHub(b, p, w, h, t) {
  const g = ctx.createLinearGradient(p.x, p.y, p.x + w, p.y + h);
  g.addColorStop(0, '#a855f7'); g.addColorStop(.55, '#ec4899'); g.addColorStop(1, '#38bdf8');
  ctx.fillStyle = C.surf; rond(p.x + 3, p.y + 6, w - 6, h - 8, c * .45); ctx.fill();
  ctx.strokeStyle = g; ctx.lineWidth = 3; ctx.stroke();
  const cx = p.x + w / 2, cy = p.y + h * .5, he = m.hub, ey = cy - c * .12, dx = c * .42;
  const regard = he.refus > 0 ? [0, .0] : [0, .25]; // vers le bas, vers le pont
  [-dx, dx].forEach(o => {
    ctx.fillStyle = C.texte; ctx.beginPath(); ctx.arc(cx + o, ey, c * .2, 0, 7); ctx.fill();
    ctx.fillStyle = C.bg; ctx.beginPath(); ctx.arc(cx + o + regard[0] * c * .1, ey + regard[1] * c * .2, c * .09, 0, 7); ctx.fill();
  });
  ctx.strokeStyle = C.rose; ctx.fillStyle = C.rose; ctx.lineWidth = 3; ctx.lineCap = 'round';
  const my = cy + c * .38;
  if (he.mange > 0) { ctx.beginPath(); ctx.ellipse(cx, my, c * .2, c * .14 + Math.sin(t * 25) * 2, 0, 0, 7); ctx.fill(); }
  else if (he.refus > 0) { ctx.beginPath(); ctx.arc(cx, my + c * .12, c * .2, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
  else { ctx.beginPath(); ctx.arc(cx, my - c * .1, c * .22, .2, Math.PI - .2); ctx.stroke(); }
}

function dessine(t) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(189,147,249,.16)';
  for (let x = 0; x <= m.w; x++) for (let y = 2; y <= m.h; y++) ctx.fillRect(ox + x * c - 1, oy + y * c - 1, 2, 2);
  dessineDecor(t); dessineTapis(t); dessineBatiments(t); dessineObjets();
  // Coup de pouce visuel : le tracé en cours
  if (trace) { const p = pos(trace.x, trace.y); ctx.strokeStyle = C.menthe; ctx.lineWidth = 2; rond(p.x + 1, p.y + 1, c - 2, c - 2, c * .22); ctx.stroke(); }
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
    if (!Object.keys(m.tapis).length) aide = 'Glisse ton doigt d\'un bûcheron (arbre rose) jusqu\'à la scierie.';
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
$('bt-vib').onclick = () => { reg.vibration.bascule(); texteVib(); if (reg.vibration.val) vibre(40); };
Jeu.boutonEco($('bt-eco'), ajuste);
let confirmeVider = 0;
$('bt-vider').onclick = () => {
  if (Date.now() - confirmeVider > 3000) { confirmeVider = Date.now(); $('bt-vider').textContent = 'Sûre ? Touche encore pour effacer'; return; }
  m = L.creerMonde(); sauver(); $('bt-vider').textContent = 'Tout effacer'; confirmeVider = 0;
};
$('bt-reg').onclick = () => $('reglages').classList.add('ouvert');
$('bt-fermer').onclick = () => $('reglages').classList.remove('ouvert');
$('bt-maj').onclick = () => MT.refresh();
$('vers').textContent = 'v' + VERSION;
texteVib();
// Après pwa.js : son zoom (mode « site pour ordinateur » de Brave) doit être posé avant qu'on mesure l'écran.
function demarre() { ajuste(); requestAnimationFrame(boucle); }
if (document.readyState === 'loading') addEventListener('DOMContentLoaded', demarre); else demarre();
window.__ilusine = { get m() { return m; }, L };
