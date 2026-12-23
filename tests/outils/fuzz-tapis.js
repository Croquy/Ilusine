// Banc d'essai du tracé des tapis : simule des joueurs « humains » (tracés en plusieurs fois, dans les deux sens, un peu trop courts)
// et compte combien de parties finissent avec des planches livrées au Hub.   Utilisation : node tests/outils/fuzz-tapis.js [nombre] [graine]
const L = require('../../logique.js');
const N = +process.argv[2] || 300; let graine = +process.argv[3] || 1;
const alea = () => (graine = (graine * 1664525 + 1013904223) % 4294967296) / 4294967296;
const ent = (a, b) => a + Math.floor(alea() * (b - a + 1));
const DIRS = L.DIRS;

function libre(m, x, y) { const g = L.genre(m, x, y); return g === 'vide'; }
// plus court chemin de cases libres d'une case de départ à l'une des cases d'arrivée (BFS), avec un coude choisi au hasard
function chemin(m, dep, arrivees, evite) {
  const cle = (x, y) => x + ',' + y, file = [dep], prec = { [cle(dep[0], dep[1])]: null };
  const but = new Set(arrivees.map(a => cle(a[0], a[1])));
  const ordre = alea() < .5 ? [0, 1, 2, 3] : [1, 0, 3, 2];
  while (file.length) {
    const c = file.shift();
    if (but.has(cle(c[0], c[1]))) { const r = []; let k = cle(c[0], c[1]); while (k) { r.unshift(k.split(',').map(Number)); k = prec[k]; } return r; }
    for (const d of ordre) {
      const n = [c[0] + DIRS[d][0], c[1] + DIRS[d][1]], k = cle(n[0], n[1]);
      if (k in prec || !libre(m, n[0], n[1]) || (evite && evite.has(k))) continue;
      prec[k] = cle(c[0], c[1]); file.push(n);
    }
  }
  return null;
}
function autour(m, b) {   // cases libres qui touchent une machine
  const res = [];
  for (let x = b.x - 1; x <= b.x + b.w; x++) for (let y = b.y - 1; y <= b.y + b.h; y++) {
    const dedans = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
    const coin = (x < b.x || x >= b.x + b.w) && (y < b.y || y >= b.y + b.h);
    if (!dedans && !coin && libre(m, x, y)) res.push([x, y]);
  }
  return res;
}
function drag(m, pts) {
  const tr = L.debutTrace(m, pts[0][0], pts[0][1]); if (!tr) return;
  for (const [x, y] of pts.slice(1)) L.deplacerTrace(m, tr, x, y);
  L.finTrace(m, tr);
}
function essai(strategie) {
  const m = L.creerMonde(); m.hub.idx = 9;
  const y1 = ent(3, 12), f = L.construire(m, 'bucheron', 2, y1, 0);
  let sx, sy, s = null;
  for (let t = 0; t < 40 && !s; t++) { sx = ent(4, 8); sy = ent(6, 12); s = L.construire(m, 'scierie', sx, sy, 0); }
  if (!f || !s) return null;
  const pont = m.bat.find(b => b.type === 'pont');
  // départ = case contre l'abatteuse ; les trajets
  const a1 = chemin(m, autour(m, f)[ent(0, autour(m, f).length - 1)], autour(m, s));
  const evite = new Set(a1 ? a1.map(p => p[0] + ',' + p[1]) : []);
  const voisin = (c) => !a1 || a1.some(p => Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) <= 1);
  const departs = autour(m, s).filter(c => !voisin(c)), arrivees = autour(m, pont).filter(c => !voisin(c));
  if (!a1 || a1.length < 2 || !departs.length || !arrivees.length) return null;
  const a2 = chemin(m, departs[ent(0, departs.length - 1)], arrivees, evite);
  if (!a1 || !a2) return null;
  const morceaux = (p) => {              // coupe un trajet en 1 à 3 morceaux d'au moins 2 cases
    const n = strategie === 'pieces' ? ent(2, 3) : 1; if (n === 1 || p.length < 4 * (n - 1) + 2) return [p];
    let reste = p.slice(), r = [];
    for (let k = 0; k < n - 1; k++) { const l = ent(2, Math.max(2, reste.length - 2 * (n - 1 - k))); r.push(reste.slice(0, l)); reste = reste.slice(l); }
    r.push(reste); return r.filter(x => x.length >= 2);
  };
  const joue = (p) => {
    let ps = morceaux(p);
    if (strategie === 'court') ps = [p.slice(0, Math.max(2, p.length - ent(1, 2)))];
    if (strategie === 'envers') ps = ps.map(x => x.slice().reverse());
    if (strategie === 'pieces') ps = ps.map(x => alea() < .5 ? x.slice().reverse() : x).sort(() => alea() - .5);
    ps.forEach(x => drag(m, x));
  };
  // pour « court », le premier trajet est complet : seul le second s'arrête avant le pont
  if (strategie === 'court') { drag(m, a1); joue(a2); } else { joue(a1); joue(a2); }
  for (let i = 0; i < 1500 && m.hub.livreTotal === 0; i++) L.maj(m, 0.05);
  return m.hub.livreTotal > 0;
}
const res = {};
for (const strat of ['complet', 'court', 'envers', 'pieces']) {
  let ok = 0, tot = 0;
  for (let i = 0; i < N; i++) { const r = essai(strat); if (r === null) continue; tot++; if (r) ok++; }
  res[strat] = ok + ' / ' + tot + ' (' + Math.round(100 * ok / tot) + ' %)';
}
console.log(res);
