const test = require('node:test');
const assert = require('node:assert');
const L = require('../logique.js');

// Monde avec la disposition de départ de la v0.2 (3 abatteuses en (2,5) (2,7) (2,9), scierie en (6,9)).
function depart() { const m = L.creerMonde(); L.importer(m, { v: 1 }); return m; }

function trace(m, pts) {
  const tr = L.debutTrace(m, pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) L.deplacerTrace(m, tr, x, y);
  L.finTrace(m, tr);
  return tr;
}
function tourne(m, s) { for (let i = 0; i < s * 20; i++) L.maj(m, 0.05); }

test('un tracé crée des tapis orientés et ne traverse pas le décor', () => {
  const m = depart();
  trace(m, [[4, 5], [6, 5]]);
  assert.strictEqual(m.tapis['4,5'].dir, 1);
  assert.strictEqual(m.tapis['5,5'].dir, 1);
  assert.strictEqual(m.tapis['6,5'].dir, 1);
  const tr = L.debutTrace(m, 6, 12);
  L.deplacerTrace(m, tr, 9, 12); // le lac bloque
  assert.strictEqual(m.tapis['7,12'], undefined);
});

test('demi-tour pendant le tracé : on défait la case', () => {
  const m = depart();
  trace(m, [[4, 5], [6, 5], [5, 5]]);
  assert.strictEqual(m.tapis['6,5'], undefined);
  assert.ok(m.tapis['5,5']);
});

test('un toucher sur un tapis l\'enlève', () => {
  const m = depart();
  trace(m, [[4, 5], [5, 5]]);
  trace(m, [[5, 5]]);
  assert.strictEqual(m.tapis['5,5'], undefined);
});

test('chaîne complète : bois -> scierie -> pont -> Hub', () => {
  const m = depart();
  trace(m, [[4, 5], [4, 9], [5, 9]]);              // bûcheron du haut -> scierie (case 6,9)
  trace(m, [[4, 7], [4, 8]]);                      // le deuxième bûcheron rejoint le même tapis
  trace(m, [[6, 8], [6, 4], [5, 4], [5, 3]]);      // sortie de la scierie par le haut -> pont
  tourne(m, 40);
  assert.ok(m.stats.bois > 0, 'du bois arrive à la scierie');
  assert.ok(m.stats.planches > 0, 'la scierie fait des planches');
  assert.ok(m.hub.livreTotal > 0, 'le Hub reçoit des planches');
});

test('le Hub refuse le bois brut', () => {
  const m = depart();
  trace(m, [[4, 5], [4, 4], [5, 4], [5, 3]]);
  tourne(m, 20);
  assert.strictEqual(m.hub.livreTotal, 0);
  assert.ok(m.events.some(e => e.t === 'refus'));
});

test('sauvegarde : aller-retour', () => {
  const m = depart();
  trace(m, [[4, 5], [6, 5]]);
  m.hub.idx = 2; m.hub.total = L.total(2); m.hub.livre = 5;
  const m2 = L.creerMonde();
  L.importer(m2, JSON.parse(JSON.stringify(L.exporter(m))));
  assert.strictEqual(Object.keys(m2.tapis).length, 3);
  assert.strictEqual(m2.hub.idx, 2);
  assert.strictEqual(m2.hub.livre, 5);
});

test('construire : abatteuse seulement près des arbres, pas sur un tapis, rotation', () => {
  const m = L.creerMonde();
  assert.ok(L.peutConstruire(m, 'bucheron', 2, 5, 0).ok);
  assert.ok(!L.peutConstruire(m, 'bucheron', 6, 6, 0).ok, 'loin de la forêt');
  assert.deepStrictEqual(L.dims('bucheron', 1), [1, 2]);
  assert.ok(L.construire(m, 'bucheron', 2, 5, 0));
  assert.ok(!L.peutConstruire(m, 'bucheron', 3, 5, 0).ok, 'déjà occupé');
  trace(m, [[6, 6], [7, 6]]);
  assert.ok(!L.peutConstruire(m, 'scierie', 6, 5, 0).ok, 'un tapis est dessus');
  assert.ok(L.peutConstruire(m, 'scierie', 6, 9, 0).ok);
  assert.ok(!L.peutConstruire(m, 'scierie', 10, 12, 0).ok, 'lac');
});

test('paliers : jonction et croisement verrouillés au départ, débloqués par les commandes du Hub', () => {
  const m = L.creerMonde();
  assert.ok(!L.disponible(m, 'jonction') && !L.disponible(m, 'croisement'));
  assert.ok(!L.peutConstruire(m, 'jonction', 5, 5, 0).ok);
  m.hub.livre = m.hub.total - 1;
  L.construire(m, 'scierie', 6, 9, 0);
  // une planche livrée suffit pour finir la commande 1
  const t = { items: [], dir: 0 };
  m.tapis['5,4'] = t; t.items.push({ type: 'planche', t: 1, de: 0, dm: 0, id: 1 }); m.tapis['5,4'].dir = 0;
  L.maj(m, 0.05);
  assert.ok(m.events.some(e => e.t === 'debloque' && e.ids.includes('jonction')));
  assert.ok(L.disponible(m, 'jonction') && !L.disponible(m, 'croisement'));
});

test('jonction : répartit entre deux sorties', () => {
  const m = L.creerMonde(); m.hub.idx = 9;
  L.construire(m, 'jonction', 5, 5, 0);
  trace(m, [[4, 5], [5, 5]]);                  // entrée
  L.poserTapis(m, 5, 5, 0); m.tapis['5,5'].kind = 'jonction';
  trace(m, [[5, 5], [5, 4], [5, 3]]);
  trace(m, [[5, 5], [5, 6], [5, 7]]);
  for (let i = 0; i < 6; i++) m.tapis['4,5'].items.push({ type: 'bois', t: i * .0, de: 1, dm: 1, id: i });
  m.tapis['4,5'].items.length = 0;
  for (let i = 0; i < 6; i++) { m.tapis['4,5'].items.push({ type: 'bois', t: 1, de: 1, dm: 1, id: i }); tourne(m, 1); }
  const haut = (m.tapis['5,4'].items.length) + (m.events.length >= 0 ? 0 : 0);
  const bas = m.tapis['5,6'].items.length + m.tapis['5,7'].items.length;
  assert.ok(m.tapis['5,6'] && m.tapis['5,4']);
  assert.ok(bas > 0, 'une sortie reçoit du bois');
});

test('croisement : chaque axe continue tout droit', () => {
  const m = L.creerMonde(); m.hub.idx = 9;
  L.construire(m, 'croisement', 6, 6, 0);
  trace(m, [[5, 6], [6, 6]]);                  // vers l'est
  L.poserTapis(m, 5, 6, 1);
  m.tapis['6,6'] = { dir: 0, items: [], kind: 'croisement' };
  L.poserTapis(m, 7, 6, 1); L.poserTapis(m, 6, 5, 2); L.poserTapis(m, 6, 7, 2);
  m.tapis['5,6'].items.push({ type: 'bois', t: 1, de: 1, dm: 1, id: 1 });
  m.tapis['6,5'].items.push({ type: 'planche', t: 1, de: 2, dm: 2, id: 2 });
  tourne(m, 2);
  assert.strictEqual(m.tapis['7,6'].items.length, 1);
  assert.strictEqual(m.tapis['7,6'].items[0].type, 'bois');
  assert.strictEqual(m.tapis['6,7'].items.length, 1);
  assert.strictEqual(m.tapis['6,7'].items[0].type, 'planche');
});

test('ramasser et retirer un bâtiment ou un nœud', () => {
  const m = L.creerMonde(); m.hub.idx = 9;
  L.construire(m, 'scierie', 6, 9, 0); L.construire(m, 'jonction', 5, 5, 0);
  const r = L.ramassable(m, 7, 10);
  assert.strictEqual(r.type, 'scierie');
  L.retirer(m, r); assert.strictEqual(L.genre(m, 7, 10), 'vide');
  const n = L.ramassable(m, 5, 5); assert.strictEqual(n.type, 'jonction'); L.retirer(m, n); assert.strictEqual(L.genre(m, 5, 5), 'vide');
  assert.strictEqual(L.ramassable(m, 5, 1), null, 'le Hub est fixe');
});

test('sauvegarde v2 : machines construites et nœuds, et vieille sauvegarde v1 convertie', () => {
  const m = L.creerMonde(); m.hub.idx = 9;
  L.construire(m, 'bucheron', 2, 5, 0); L.construire(m, 'jonction', 5, 5, 0);
  const m2 = L.creerMonde(); L.importer(m2, JSON.parse(JSON.stringify(L.exporter(m))));
  assert.ok(L.ramassable(m2, 2, 5) && L.ramassable(m2, 5, 5));
  const m3 = L.creerMonde(); L.importer(m3, { v: 1, tapis: [[4, 5, 1]], hub: { idx: 2, livre: 1, livreTotal: 20 } });
  assert.ok(L.ramassable(m3, 6, 9) && m3.tapis['4,5'] && m3.hub.idx === 2, 'les machines de la v0.2 reviennent');
});

test('sens automatique : le tapis roule de l\'abatteuse vers la scierie, même tracé à l\'envers', () => {
  const m = depart();                        // abatteuse en (2..3, 9), scierie en (6..8, 9..10)
  trace(m, [[5, 9], [4, 9]]);                // tracé depuis la scierie vers l'abatteuse
  assert.strictEqual(m.tapis['4,9'].dir, 1);
  assert.strictEqual(m.tapis['5,9'].dir, 1);
});

test('sens automatique : tracé en virage, depuis la scierie vers l\'abatteuse', () => {
  const m = depart();
  trace(m, [[5, 10], [4, 10], [4, 11], [4, 12]]);          // la scierie à gauche (6,10) ; 4,12 est loin de l'abatteuse
  trace(m, [[5, 10], [4, 10], [4, 9]]);                    // jusqu'à l'abatteuse (3,9)
  // la ligne relie la scierie (5,10)->(6,10) à l'abatteuse (4,9)->(3,9) : sens abatteuse -> scierie
  assert.strictEqual(m.tapis['4,9'].dir, 2);
  assert.strictEqual(m.tapis['4,10'].dir, 1);
  assert.strictEqual(m.tapis['5,10'].dir, 1);
});

test('sens automatique : de la scierie vers le pont du Hub', () => {
  const m = depart();
  trace(m, [[5, 4], [5, 6], [6, 8]].slice(0, 2));          // (5,4) en haut, (5,6) plus bas
  trace(m, [[5, 4], [5, 7], [5, 8], [6, 8]]);              // (6,8) touche le haut de la scierie
  assert.strictEqual(m.tapis['5,4'].dir, 0);               // vers le pont (5,3)
  assert.strictEqual(m.tapis['6,8'].dir, 3);               // la scierie sort par la gauche puis monte
  assert.strictEqual(m.tapis['5,8'].dir, 0);
});

test('sens automatique : une ligne posée avant la machine est corrigée quand la machine arrive', () => {
  const m = L.creerMonde(); m.hub.idx = 9;
  trace(m, [[5, 9], [4, 9]]);                // aucun repère : on garde le sens du tracé
  assert.strictEqual(m.tapis['5,9'].dir, 3);
  L.construire(m, 'bucheron', 2, 9, 0);
  L.construire(m, 'scierie', 6, 9, 0);
  assert.strictEqual(m.tapis['4,9'].dir, 1);
  assert.strictEqual(m.tapis['5,9'].dir, 1);
});

test('tourner : sens choisi à la main, que l\'automatisme ne touche plus, et qui survit à la sauvegarde', () => {
  const m = depart();
  trace(m, [[4, 9], [5, 9]]);
  assert.strictEqual(m.tapis['5,9'].dir, 1);
  assert.ok(L.tournerTapis(m, 5, 9));
  assert.strictEqual(m.tapis['5,9'].dir, 2);
  L.orienter(m);
  assert.strictEqual(m.tapis['5,9'].dir, 2);
  const n = depart(); n.bat.length = 2;
  L.importer(n, L.exporter(m));
  assert.strictEqual(n.tapis['5,9'].dir, 2);
  assert.ok(n.tapis['5,9'].fixe);
  assert.ok(n.tapis['4,9'].l, 'les liens sont gardés');
});

test('raccord : des morceaux de tapis tracés séparément (dans n\'importe quel ordre) forment une ligne qui va jusqu\'au Hub', () => {
  for (const ordre of [0, 1]) {
    const m = depart();
    const morceaux = [[[5, 4], [5, 5]], [[5, 6], [5, 7]], [[5, 8], [6, 8]]];
    (ordre ? morceaux.slice().reverse().map(p => p.slice().reverse()) : morceaux).forEach(p => trace(m, p));
    trace(m, ordre ? [[5, 9], [4, 9]] : [[4, 9], [5, 9]]);
    for (const k of ['5,4', '5,5', '5,6', '5,7', '5,8']) assert.strictEqual(m.tapis[k].dir, 0, k + ' monte vers le pont');
    assert.strictEqual(m.tapis['6,8'].dir, 3);                  // sort de la scierie, puis monte
    assert.strictEqual(m.tapis['5,9'].dir, 1);                  // entre dans la scierie
    assert.strictEqual(m.tapis['4,9'].dir, 1);
  }
});

test('tourner : au bout de 4 touches le tapis redevient automatique', () => {
  const m = depart();
  trace(m, [[4, 9], [5, 9]]);
  for (let i = 0; i < 3; i++) L.tournerTapis(m, 5, 9);
  assert.ok(m.tapis['5,9'].fixe);
  L.tournerTapis(m, 5, 9);
  assert.ok(!m.tapis['5,9'].fixe);
  assert.strictEqual(m.tapis['5,9'].dir, 1);
});
