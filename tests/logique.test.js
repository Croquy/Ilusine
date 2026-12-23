const test = require('node:test');
const assert = require('node:assert');
const L = require('../logique.js');

function trace(m, pts) {
  const tr = L.debutTrace(m, pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) L.deplacerTrace(m, tr, x, y);
  L.finTrace(m, tr);
  return tr;
}
function tourne(m, s) { for (let i = 0; i < s * 20; i++) L.maj(m, 0.05); }

test('un tracé crée des tapis orientés et ne traverse pas le décor', () => {
  const m = L.creerMonde();
  trace(m, [[4, 5], [6, 5]]);
  assert.strictEqual(m.tapis['4,5'].dir, 1);
  assert.strictEqual(m.tapis['5,5'].dir, 1);
  assert.strictEqual(m.tapis['6,5'].dir, 1);
  const tr = L.debutTrace(m, 6, 12);
  L.deplacerTrace(m, tr, 9, 12); // le lac bloque
  assert.strictEqual(m.tapis['7,12'], undefined);
});

test('demi-tour pendant le tracé : on défait la case', () => {
  const m = L.creerMonde();
  trace(m, [[4, 5], [6, 5], [5, 5]]);
  assert.strictEqual(m.tapis['6,5'], undefined);
  assert.ok(m.tapis['5,5']);
});

test('un toucher sur un tapis l\'enlève', () => {
  const m = L.creerMonde();
  trace(m, [[4, 5], [5, 5]]);
  trace(m, [[5, 5]]);
  assert.strictEqual(m.tapis['5,5'], undefined);
});

test('chaîne complète : bois -> scierie -> pont -> Hub', () => {
  const m = L.creerMonde();
  trace(m, [[4, 5], [4, 9], [5, 9]]);              // bûcheron du haut -> scierie (case 6,9)
  trace(m, [[4, 7], [4, 8]]);                      // le deuxième bûcheron rejoint le même tapis
  trace(m, [[6, 8], [6, 4], [5, 4], [5, 3]]);      // sortie de la scierie par le haut -> pont
  tourne(m, 40);
  assert.ok(m.stats.bois > 0, 'du bois arrive à la scierie');
  assert.ok(m.stats.planches > 0, 'la scierie fait des planches');
  assert.ok(m.hub.livreTotal > 0, 'le Hub reçoit des planches');
});

test('le Hub refuse le bois brut', () => {
  const m = L.creerMonde();
  trace(m, [[4, 5], [4, 4], [5, 4], [5, 3]]);
  tourne(m, 20);
  assert.strictEqual(m.hub.livreTotal, 0);
  assert.ok(m.events.some(e => e.t === 'refus'));
});

test('sauvegarde : aller-retour', () => {
  const m = L.creerMonde();
  trace(m, [[4, 5], [6, 5]]);
  m.hub.idx = 2; m.hub.total = L.total(2); m.hub.livre = 5;
  const m2 = L.creerMonde();
  L.importer(m2, JSON.parse(JSON.stringify(L.exporter(m))));
  assert.strictEqual(Object.keys(m2.tapis).length, 3);
  assert.strictEqual(m2.hub.idx, 2);
  assert.strictEqual(m2.hub.livre, 5);
});
