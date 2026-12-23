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
  trace(m, [[1, 3], [3, 3]]);
  assert.strictEqual(m.tapis['1,3'].dir, 1);
  assert.strictEqual(m.tapis['2,3'].dir, 1);
  assert.strictEqual(m.tapis['3,3'].dir, 1);
  const tr = L.debutTrace(m, 1, 6);
  L.deplacerTrace(m, tr, 3, 6); // le lac bloque
  assert.strictEqual(m.tapis['2,6'], undefined);
});

test('demi-tour pendant le tracé : on défait la case', () => {
  const m = L.creerMonde();
  trace(m, [[1, 3], [3, 3], [2, 3]]);
  assert.strictEqual(m.tapis['3,3'], undefined);
  assert.ok(m.tapis['2,3']);
});

test('un toucher sur un tapis l\'enlève', () => {
  const m = L.creerMonde();
  trace(m, [[1, 3], [2, 3]]);
  trace(m, [[2, 3]]);
  assert.strictEqual(m.tapis['2,3'], undefined);
});

test('chaîne complète : bois -> scierie -> pont -> Hub', () => {
  const m = L.creerMonde();
  // bûcheron (0,3) -> (1,3) vers le bas jusqu'à (1,5) puis à droite jusqu'à la scierie (4,5)
  trace(m, [[1, 3], [1, 5], [3, 5]]);
  // sortie de la scierie par le haut : (4,4) puis (3,4)... jusqu'au pont (3,2)
  trace(m, [[4, 4], [4, 3], [3, 3], [3, 2]]);
  tourne(m, 40);
  assert.ok(m.stats.bois > 0, 'du bois arrive à la scierie');
  assert.ok(m.stats.planches > 0, 'la scierie fait des planches');
  assert.ok(m.hub.livreTotal > 0, 'le Hub reçoit des planches');
});

test('le Hub refuse le bois brut et le tapis se bloque', () => {
  const m = L.creerMonde();
  trace(m, [[1, 3], [1, 2]]);   // (1,2) est un arbre : s'arrête en (1,3)
  trace(m, [[1, 3], [3, 3], [3, 2]]);
  tourne(m, 20);
  assert.strictEqual(m.hub.livreTotal, 0);
  assert.ok(m.events.some(e => e.t === 'refus'));
});

test('sauvegarde : aller-retour', () => {
  const m = L.creerMonde();
  trace(m, [[1, 3], [3, 3]]);
  m.hub.idx = 2; m.hub.total = L.total(2); m.hub.livre = 5;
  const m2 = L.creerMonde();
  L.importer(m2, JSON.parse(JSON.stringify(L.exporter(m))));
  assert.strictEqual(Object.keys(m2.tapis).length, 3);
  assert.strictEqual(m2.hub.idx, 2);
  assert.strictEqual(m2.hub.livre, 5);
});
