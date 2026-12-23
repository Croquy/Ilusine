// Îlusine : la logique du jeu (sans dessin, sans écran), pour pouvoir la tester avec `node --test`.
// Le monde est une grille. Des tapis (une direction par case) portent des objets ; des bâtiments les fabriquent, les
// transforment ou les reçoivent. Le Hub est en haut de l'écran, relié à la Prairie par un pont.
(function (racine) {
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // 0 haut, 1 droite, 2 bas, 3 gauche
  var VITESSE = 2.2;      // cases par seconde sur un tapis
  var ECART = 0.55;       // distance minimale entre deux objets sur un tapis (en cases)
  var CYCLE_BUCHERON = 2.4;
  var CYCLE_SCIERIE = 1.3;
  var STOCK_SCIERIE = 4;
  var m_id = 0;       // numéro d'objet : choisit quelle image de rondin ou de planche on dessine
  var CYCLE_PELLETEUSE = 4;       // 15 par minute
  var CYCLE_CONCASSEUR = 4;       // 2 calcaire -> 1 bloc, 15 blocs par minute
  var STOCK_CONCASSEUR = 8;
  // Commandes du Hub, dans l'ordre (valeurs du dossier de jeu, onglet Production, à tester). `qui` : gaspard (chantier) ou mireille (recherche) ;
  // `demande` : ce qu'il faut livrer. Terminer la commande numéro i fait avancer `hub.idx` à i + 1 et débloque ce qui a `palier: i + 1` dans CATALOGUE.
  var COMMANDES = [
    { qui: 'gaspard', demande: { planche: 20 } },
    { qui: 'mireille', demande: { planche: 30 } },
    { qui: 'mireille', demande: { calcaire: 20 } },
    { qui: 'mireille', demande: { bloc: 20, planche: 20 } },
    { qui: 'mireille', demande: { bloc: 40 } },
    { qui: 'gaspard', demande: { planche: 60, bloc: 40 } }
  ];
  var OBJETS = ['planche', 'calcaire', 'bloc'];   // ce que le Hub range dans son stock (le bois brut est refusé)
  var echelle = 1;     // « mode test » : 0,2 divise toutes les quantités par cinq
  function reglerEchelle(e) { echelle = e > 0 ? e : 1; }
  function commande(i) {
    var c = i < COMMANDES.length ? COMMANDES[i] : { qui: 'gaspard', demande: { planche: 60 + 20 * (i - COMMANDES.length + 1), bloc: 40 + 10 * (i - COMMANDES.length + 1) } };
    if (echelle === 1) return c;
    var d = {};
    for (var k in c.demande) d[k] = Math.max(1, Math.round(c.demande[k] * echelle));
    return { qui: c.qui, demande: d };
  }

  // Ce qu'on peut construire. `palier` : numéro de commande du Hub à atteindre (0 = dès le départ). Pour ajouter une machine : une ligne ici,
  // son comportement dans maj() / accepter(), son image dans jeu.js.
  var CATALOGUE = {
    bucheron:  { nom: 'Abatteuse', w: 2, h: 1, palier: 0, tourne: true, foret: true, sprite: 'abatteuse-verte' },
    scierie:   { nom: 'Scierie', w: 3, h: 2, palier: 0, tourne: false, sprite: 'scierie' },
    pelleteuse: { nom: 'Pelleteuse', w: 2, h: 1, palier: 2, tourne: true, gisement: 'calcaire', sprite: 'excavatrice' },
    concasseur: { nom: 'Concasseur', w: 3, h: 2, palier: 3, tourne: false, sprite: 'concasseur' },
    jonction:  { nom: 'Jonction', w: 1, h: 1, palier: 4, noeud: true, sprite: 'repartiteur' },
    croisement: { nom: 'Croisement', w: 1, h: 1, palier: 5, noeud: true, sprite: 'croisement' }
  };
  function dims(type, rot) { var c = CATALOGUE[type]; return (rot & 1) ? [c.h, c.w] : [c.w, c.h]; }
  function disponible(m, type) { return CATALOGUE[type] && CATALOGUE[type].palier <= m.hub.idx; }

  function cle(x, y) { return x + ',' + y; }

  // Ajuster ici pour changer la carte : tout le reste (dessin, tracé) s'en sert. 12 cases sur 16.
  function creerMonde() {
    var m = {
      w: 12, h: 16, temps: 0, bat: [], tapis: {}, decor: {}, events: [],
      hub: { idx: 0, stock: { planche: 0, calcaire: 0, bloc: 0 }, livreTotal: 0, mange: 0, refus: 0 },
      stats: { bois: 0, planches: 0, calcaire: 0, blocs: 0 }
    };
    var x, y;
    // Les cases bloquées suivent le décor de img/ile.webp (12 x 16 cases) : forêt à gauche, rochers à droite, lac en bas.
    m.bat.push({ type: 'hub', x: 4, y: 0, w: 3, h: 3 });
    m.bat.push({ type: 'pont', x: 5, y: 3, w: 1, h: 1 });
    for (y = 0; y < m.h; y++) { m.decor[cle(0, y)] = 'arbre'; m.decor[cle(1, y)] = 'arbre'; }
    for (y = 0; y < 2; y++) for (x = 8; x < m.w; x++) m.decor[cle(x, y)] = 'roc';
    for (y = 2; y < 11; y++) { m.decor[cle(11, y)] = 'roc'; if (y > 2) m.decor[cle(10, y)] = 'roc'; }
    for (x = 8; x < 10; x++) for (y = 5; y < 7; y++) m.decor[cle(x, y)] = 'calcaire';     // gisement de calcaire (2 x 2), dessiné par jeu.js
    for (x = 0; x < 8; x++) m.decor[cle(x, 15)] = 'arbre';
    for (x = 2; x < 4; x++) m.decor[cle(x, 14)] = 'arbre';
    for (y = 12; y < 15; y++) for (x = 7; x < 11; x++) m.decor[cle(x, y)] = 'lac';
    return m;
  }

  // Disposition de la v0.2 (trois abatteuses et une scierie déjà posées) : sert à convertir les vieilles sauvegardes.
  function installerDepart(m) {
    [5, 7, 9].forEach(function (yy) { m.bat.push({ type: 'bucheron', x: 2, y: yy, w: 2, h: 1, rot: 1 - 1, t: 0 }); });
    m.bat.push({ type: 'scierie', x: 6, y: 9, w: 3, h: 2, rot: 0, stock: 0, t: 0, sortie: 0, actif: false });
  }

  function batAt(m, x, y) {
    for (var i = 0; i < m.bat.length; i++) {
      var b = m.bat[i];
      if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return b;
    }
    return null;
  }
  function dedans(m, x, y) { return x >= 0 && y >= 0 && x < m.w && y < m.h; }
  function genre(m, x, y) {
    if (!dedans(m, x, y)) return null;
    if (m.decor[cle(x, y)]) return 'bloc';
    if (batAt(m, x, y)) return 'bat';
    if (m.tapis[cle(x, y)]) return 'tapis';
    return 'vide';
  }

  // Un croisement a deux voies (verticale et horizontale) : les objets qui le traversent ne se mélangent pas.
  function liste(t, dm) {
    if (t.kind !== 'croisement') return t.items;
    return (dm & 1) ? (t.items2 || (t.items2 = [])) : t.items;
  }
  // Place un objet au début d'un tapis s'il y a de la place. `depuis` : sens dans lequel il se déplaçait en arrivant.
  function poser(t, type, depuis) {
    var l = liste(t, depuis), dernier = l[l.length - 1];
    if (dernier && dernier.t < ECART) return false;
    l.push({ type: type, t: 0, de: depuis, dm: depuis, id: (m_id = (m_id + 1) % 9973) });
    return true;
  }

  // Les tapis posés contre un bâtiment qui s'en éloignent : c'est par là qu'il sort ses objets.
  function sorties(m, b) {
    var res = [];
    for (var x = b.x; x < b.x + b.w; x++) for (var y = b.y; y < b.y + b.h; y++) {
      for (var d = 0; d < 4; d++) {
        var nx = x + DIRS[d][0], ny = y + DIRS[d][1];
        if (nx >= b.x && nx < b.x + b.w && ny >= b.y && ny < b.y + b.h) continue;
        var t = m.tapis[cle(nx, ny)];
        if (!t || t.kind) continue;
        var cx = nx + DIRS[t.dir][0], cy = ny + DIRS[t.dir][1];
        if (cx >= b.x && cx < b.x + b.w && cy >= b.y && cy < b.y + b.h) continue; // pointe vers le bâtiment : c'est une entrée
        // Une sortie : un tapis qui s'éloigne de la machine et dont la ligne continue (lien vers l'extérieur).
        // Un bout isolé, ou une ligne qui longe la machine, ne reçoit rien : on ne sait pas encore à quoi il sert.
        if (!(t.l & (1 << t.dir)) || (t.dir !== d && nbLiens(t) > 1)) continue;
        if (res.indexOf(t) < 0) res.push(t);
      }
    }
    return res;
  }
  function sortir(m, b, type) {
    var s = sorties(m, b);
    for (var i = 0; i < s.length; i++) {
      var t = s[(i + (b.rr || 0)) % s.length];
      if (poser(t, type, t.dir)) { b.rr = (b.rr || 0) + i + 1; return true; }
    }
    return false;
  }

  function accepter(m, b, type) {
    if (b.type === 'scierie') {
      if (type === 'bois' && b.stock < STOCK_SCIERIE) { b.stock++; m.stats.bois++; return true; }
      return false;
    }
    if (b.type === 'concasseur') {
      if (type === 'calcaire' && b.stock < STOCK_CONCASSEUR) { b.stock++; return true; }
      return false;
    }
    if (b.type === 'hub' || b.type === 'pont') {
      var h = m.hub;
      if (OBJETS.indexOf(type) >= 0) {
        h.stock[type] = (h.stock[type] || 0) + 1; h.livreTotal++; h.mange = 0.5;
        m.stats.livrees = (m.stats.livrees || 0) + 1;
        var need = commande(h.idx).demande, fini = true;
        for (var k in need) if ((h.stock[k] || 0) < need[k]) fini = false;
        if (fini) {
          for (var k2 in need) h.stock[k2] -= need[k2];
          m.events.push({ t: 'commande', idx: h.idx });
          h.idx++;
          var neufs = Object.keys(CATALOGUE).filter(function (k3) { return CATALOGUE[k3].palier === h.idx; });
          if (neufs.length) m.events.push({ t: 'debloque', ids: neufs });
        } else m.events.push({ t: 'livre' });
        return true;
      }
      if (h.refus <= 0) { h.refus = 2.5; m.events.push({ t: 'refus' }); }
      return false;
    }
    return false;
  }

  // Essaie de passer l'objet de tête à la case voisine dans le sens d. Rend vrai s'il est passé.
  function passe(m, x, y, d, f) {
    var nx = x + DIRS[d][0], ny = y + DIRS[d][1], suivant = m.tapis[cle(nx, ny)], b;
    if (suivant) {
      if (!suivant.kind && suivant.dir === (d + 2) % 4) return false;   // tapis face à face : bloqué
      return poser(suivant, f.type, d);
    }
    if ((b = batAt(m, nx, ny))) return accepter(m, b, f.type);
    return false;
  }

  function avancerListe(m, x, y, t, it, dt) {
    var i;
    for (i = 0; i < it.length; i++) {
      var lim = i === 0 ? 1 : it[i - 1].t - ECART;
      it[i].t = Math.min(it[i].t + VITESSE * dt, Math.max(lim, it[i].t));
    }
    var f = it[0];
    if (!f || f.t < 1) return;
    if (t.kind === 'jonction') {                      // sort par n'importe quel côté qui s'éloigne, à tour de rôle
      for (var k = 0; k < 4; k++) {
        var d = ((t.rr || 0) + k) % 4;
        if (d === (f.de + 2) % 4) continue;           // pas là d'où il vient
        var v = m.tapis[cle(x + DIRS[d][0], y + DIRS[d][1])];
        if (v && !v.kind && (v.dir + 2) % 4 === d) continue;   // ce tapis vient vers nous
        if (passe(m, x, y, d, f)) { it.shift(); t.rr = d + 1; return; }
      }
    } else if (passe(m, x, y, t.kind === 'croisement' ? f.dm : t.dir, f)) it.shift();
  }

  function avancer(m, x, y, t, dt) {
    avancerListe(m, x, y, t, t.items, dt);
    if (t.items2) avancerListe(m, x, y, t, t.items2, dt);
  }

  function maj(m, dt) {
    m.temps += dt;
    var h = m.hub;
    h.mange = Math.max(0, h.mange - dt); h.refus = Math.max(0, h.refus - dt);
    m.bat.forEach(function (b) {
      if (b.type === 'bucheron') {
        b.t += dt;
        if (b.t >= CYCLE_BUCHERON) { if (sortir(m, b, 'bois')) b.t = 0; else b.t = CYCLE_BUCHERON; }
      } else if (b.type === 'pelleteuse') {
        b.t += dt;
        if (b.t >= CYCLE_PELLETEUSE) { if (sortir(m, b, 'calcaire')) { b.t = 0; m.stats.calcaire++; } else b.t = CYCLE_PELLETEUSE; }
      } else if (b.type === 'concasseur') {
        b.actif = false;
        if (b.stock >= 2 && b.sortie < 3) {
          b.actif = true; b.t += dt;
          if (b.t >= CYCLE_CONCASSEUR) { b.t = 0; b.stock -= 2; b.sortie++; m.stats.blocs++; }
        }
        if (b.sortie > 0 && sortir(m, b, 'bloc')) b.sortie--;
      } else if (b.type === 'scierie') {
        b.actif = false;
        if (b.stock > 0 && b.sortie < 3) {
          b.actif = true; b.t += dt;
          if (b.t >= CYCLE_SCIERIE) { b.t = 0; b.stock--; b.sortie++; m.stats.planches++; }
        }
        if (b.sortie > 0 && sortir(m, b, 'planche')) b.sortie--;
      }
    });
    for (var k in m.tapis) {
      var p = k.split(',');
      avancer(m, +p[0], +p[1], m.tapis[k], dt);
    }
  }

  // ---- Construire ----
  function decorAutour(m, x, y, w, h, genre) {
    for (var i = x - 1; i <= x + w; i++) for (var j = y - 1; j <= y + h; j++) if (m.decor[cle(i, j)] === genre) return true;
    return false;
  }
  // Rend { ok, raison } : peut-on poser `type` ici, avec cette rotation ?
  function peutConstruire(m, type, x, y, rot) {
    var c = CATALOGUE[type];
    if (!c) return { ok: false, raison: 'inconnu' };
    if (!disponible(m, type)) return { ok: false, raison: 'verrouillé' };
    var d = dims(type, rot || 0);
    for (var i = x; i < x + d[0]; i++) for (var j = y; j < y + d[1]; j++) {
      var g = genre(m, i, j);
      if (g === null) return { ok: false, raison: 'hors de la carte' };
      if (g === 'bloc') return { ok: false, raison: 'décor' };
      if (g === 'bat') return { ok: false, raison: 'occupé' };
      if (g === 'tapis' && !c.noeud) return { ok: false, raison: 'un tapis est dessus' };
    }
    if (c.foret && !decorAutour(m, x, y, d[0], d[1], 'arbre')) return { ok: false, raison: 'pas d\'arbres à côté' };
    if (c.gisement && !decorAutour(m, x, y, d[0], d[1], c.gisement)) return { ok: false, raison: 'pas de ' + c.gisement + ' à côté' };
    return { ok: true };
  }
  function construire(m, type, x, y, rot) {
    if (!peutConstruire(m, type, x, y, rot).ok) return null;
    var c = CATALOGUE[type];
    if (c.noeud) {
      var avant = m.tapis[cle(x, y)];
      m.tapis[cle(x, y)] = { dir: 0, items: [], kind: type, l: avant ? avant.l : 0 };
      for (var dd = 0; dd < 4; dd++) lier(m, x, y, x + DIRS[dd][0], y + DIRS[dd][1]);   // un nœud se raccorde à tous les tapis qui le touchent
      joindre(m); orienter(m);
      return m.tapis[cle(x, y)];
    }
    var d = dims(type, rot || 0), b = { type: type, x: x, y: y, w: d[0], h: d[1], rot: rot || 0, t: 0 };
    if (type === 'scierie' || type === 'concasseur') { b.stock = 0; b.sortie = 0; b.actif = false; }
    m.bat.push(b);
    joindre(m); orienter(m);
    return b;
  }
  // Ce qui se trouve en (x, y) et qu'on peut ramasser : un bâtiment construit ou un nœud de tapis. Le Hub et le pont sont fixes.
  function ramassable(m, x, y) {
    var b = batAt(m, x, y);
    if (b) return CATALOGUE[b.type] ? { bat: b, type: b.type, rot: b.rot || 0 } : null;
    var t = m.tapis[cle(x, y)];
    return t && t.kind ? { noeud: t, type: t.kind, rot: 0 } : null;
  }
  function retirer(m, r) {
    if (r.bat) m.bat.splice(m.bat.indexOf(r.bat), 1);
    else for (var k in m.tapis) if (m.tapis[k] === r.noeud) { var p = k.split(','); enleverTapis(m, +p[0], +p[1]); }
    orienter(m);
  }

  // ---- Tracer au doigt ----
  function dirDe(x, y, nx, ny) {
    for (var d = 0; d < 4; d++) if (x + DIRS[d][0] === nx && y + DIRS[d][1] === ny) return d;
    return -1;
  }
  function poserTapis(m, x, y, dir) {
    var t = m.tapis[cle(x, y)];
    if (t) { if (!t.kind) { t.dir = dir; t.fixe = false; t.nrot = 0; t.g = m.gen | 0; } } else m.tapis[cle(x, y)] = { dir: dir, items: [], l: 0, g: m.gen | 0 };
  }
  // Deux cases de tapis tracées à la suite sont « liées » : c'est ce qui dit quelles cases forment une même ligne (bit d = lien vers la direction d).
  function lier(m, x1, y1, x2, y2) {
    var a = m.tapis[cle(x1, y1)], b = m.tapis[cle(x2, y2)], d = dirDe(x1, y1, x2, y2);
    if (!a || !b || d < 0) return;
    a.l = (a.l || 0) | (1 << d); b.l = (b.l || 0) | (1 << ((d + 2) % 4));
  }
  function enleverTapis(m, x, y) {
    var t = m.tapis[cle(x, y)];
    if (!t) return;
    for (var d = 0; d < 4; d++) {
      var n = (t.l & (1 << d)) ? m.tapis[cle(x + DIRS[d][0], y + DIRS[d][1])] : null;
      if (n) n.l &= ~(1 << ((d + 2) % 4));
    }
    delete m.tapis[cle(x, y)];
  }
  function nbLiens(t) { var n = 0; for (var d = 0; d < 4; d++) if (t.l & (1 << d)) n++; return n; }
  // Raccorde les bouts de tapis qui se touchent, tracés en plusieurs fois et dans n'importe quel ordre :
  // - un bout de tapis qui pointe vers un autre tapis (ou en reçoit) est relié à lui ;
  // - deux bouts de ligne qui se prolongent l'un l'autre en ligne droite sont reliés ;
  // - un bout posé contre une jonction ou un croisement est relié à lui.
  function joindre(m) {
    for (var k in m.tapis) {
      var p = k.split(','), x = +p[0], y = +p[1], a = m.tapis[k];
      for (var d = 0; d < 4; d++) {
        if (a.l & (1 << d)) continue;
        var nx = x + DIRS[d][0], ny = y + DIRS[d][1], b = m.tapis[cle(nx, ny)];
        if (!b) continue;
        if (a.kind && b.kind) continue;
        var bout = function (t) { return t.kind || nbLiens(t) <= 1; };
        var lien = false;
        if (a.kind || b.kind) lien = bout(a.kind ? b : a);
        else if (bout(a) && a.dir === d) lien = true;                       // a pointe vers b
        else if (bout(b) && b.dir === (d + 2) % 4) lien = true;             // b pointe vers a
        else if (bout(a) && bout(b)) {                                      // se prolongent en ligne droite
          var ouvert = function (t, vers) {                                  // `vers` : direction qu'on voudrait prendre depuis t
            for (var e = 0; e < 4; e++) if (t.l & (1 << e)) return ((e + 2) % 4) === vers;
            return true;                                                     // case seule : tous les sens vont
          };
          lien = ouvert(a, d) || ouvert(b, (d + 2) % 4);          // au moins un des deux va tout droit (sinon : deux lignes parallèles)
        }
        if (lien) lier(m, x, y, nx, ny);
      }
    }
  }
  // Toucher un tapis avec « Tourner » : quatre quarts de tour à la main, puis le tapis redevient automatique.
  function tournerTapisAuto(m, x, y) {
    var t = m.tapis[cle(x, y)];
    if (!t || t.kind) return false;
    t.nrot = (t.nrot || 0) + 1;
    if (t.nrot >= 4) { t.nrot = 0; t.fixe = false; orienter(m); return true; }
    t.dir = (t.dir + 1) % 4; t.fixe = true; return true;
  }
  // Toucher un tapis avec « Tourner » : quart de tour, et le sens est alors choisi à la main (l'automatisme n'y touche plus).
  function tournerTapis(m, x, y) { return tournerTapisAuto(m, x, y); }

  // ---- Sens automatique : le tapis roule d'une sortie de machine vers une entrée, quel que soit le sens du tracé ----
  // Ce que chaque machine produit et accepte (pour ajouter une machine ou une recette : une ligne ici).
  var ES = {
    bucheron: { prod: 'bois', acc: [] },
    scierie: { prod: 'planche', acc: ['bois'] },
    pelleteuse: { prod: 'calcaire', acc: [] },
    concasseur: { prod: 'bloc', acc: ['calcaire'] },
    hub: { prod: null, acc: ['planche', 'calcaire', 'bloc'] },
    pont: { prod: null, acc: ['planche', 'calcaire', 'bloc'] }
  };
  // Rang d'une machine dans la chaîne : 0 = elle n'a besoin de rien (abatteuse), puis 1 + le rang de ce qui la fournit.
  function rang(type) {
    var e = ES[type], r = 0;
    if (!e || !e.acc.length) return 0;
    for (var k in ES) if (k !== type && ES[k].prod && e.acc.indexOf(ES[k].prod) >= 0) r = Math.max(r, 1 + rang(k));
    return r;
  }
  function cleEtat(x, y, axe) { return cle(x, y) + (axe >= 0 ? '#' + axe : ''); }
  // Cases reliées à (x, y). `axe` : la voie suivie quand la case est un croisement (0 vertical, 1 horizontal).
  function reliees(m, x, y, axe) {
    var t = m.tapis[cle(x, y)], res = [];
    for (var d = 0; d < 4; d++) {
      if (!(t.l & (1 << d))) continue;
      if (t.kind === 'croisement' && (d & 1) !== axe) continue;
      var nx = x + DIRS[d][0], ny = y + DIRS[d][1], n = m.tapis[cle(nx, ny)];
      if (n) res.push({ x: nx, y: ny, d: d, axe: n.kind === 'croisement' ? (d & 1) : -1 });
    }
    return res;
  }
  // Aucune machine pour donner le sens : on se règle sur la ligne déjà établie. Un tracé neuf qui part du bout d'une ligne la prolonge (le dernier
  // tapis de la ligne tourne vers lui si besoin) ; un tracé neuf qui arrive sur le début d'une ligne (ou sur son flanc) se jette dedans.
  function ancrer(m, ligne) {
    var courant = m.gen | 0, nouveaux = {}, anciens = [];
    ligne.forEach(function (st) {
      var t = m.tapis[cle(st.x, st.y)];
      if (t.kind) return;
      if ((t.g | 0) === courant) nouveaux[cle(st.x, st.y)] = st; else anciens.push(st);
    });
    if (!anciens.length || !Object.keys(nouveaux).length) return;
    var sorties = [], entrees = [];
    anciens.forEach(function (st) {
      var A = m.tapis[cle(st.x, st.y)], vs = reliees(m, st.x, st.y, st.axe);
      var neufs = vs.filter(function (n) { return nouveaux[cle(n.x, n.y)]; });
      if (!neufs.length) return;
      var corps = vs.filter(function (n) { return !nouveaux[cle(n.x, n.y)]; });
      var versCorps = corps.some(function (n) { return n.d === A.dir; });
      (versCorps ? entrees : sorties).push({ x: st.x, y: st.y, neufs: neufs, A: A });
    });
    var fait = {};
    var vers = function (t, d) { if (t && !t.fixe && !t.kind) t.dir = d; };
    sorties.forEach(function (an) {
      an.neufs.forEach(function (n0) {
        if (fait[cle(n0.x, n0.y)]) return;
        vers(an.A, n0.d);
        var file = [{ x: n0.x, y: n0.y, axe: -1, d: n0.d }]; fait[cle(n0.x, n0.y)] = 1; var i = 0;
        while (i < file.length) {
          var c = file[i++], fils = 0;
          reliees(m, c.x, c.y, -1).forEach(function (n) {
            if (!nouveaux[cle(n.x, n.y)] || fait[cle(n.x, n.y)]) return;
            fait[cle(n.x, n.y)] = 1; fils++; vers(m.tapis[cle(c.x, c.y)], n.d); file.push({ x: n.x, y: n.y, axe: -1, d: n.d });
          });
          if (!fils) vers(m.tapis[cle(c.x, c.y)], c.d);
        }
      });
    });
    entrees.forEach(function (an) {
      an.neufs.forEach(function (n0) {
        if (fait[cle(n0.x, n0.y)]) return;
        vers(m.tapis[cle(n0.x, n0.y)], (n0.d + 2) % 4); fait[cle(n0.x, n0.y)] = 1;
        var file = [{ x: n0.x, y: n0.y }], i = 0;
        while (i < file.length) {
          var c = file[i++];
          reliees(m, c.x, c.y, -1).forEach(function (n) {
            if (!nouveaux[cle(n.x, n.y)] || fait[cle(n.x, n.y)]) return;
            fait[cle(n.x, n.y)] = 1; vers(m.tapis[cle(n.x, n.y)], (n.d + 2) % 4); file.push({ x: n.x, y: n.y });
          });
        }
      });
    });
  }
  // Une ligne simple (sans jonction ni croisement, sans branche) n'a que deux sens possibles : l'un ou l'autre, d'un bout à l'autre.
  // Après le calcul par machines, on s'assure qu'elle est bien uniforme : le relâchement ne change jamais la forme du trajet tracé.
  function uniformiser(m, ligne, sources, puits) {
    var i, ts = ligne.map(function (s) { return m.tapis[cle(s.x, s.y)]; });
    for (i = 0; i < ts.length; i++) if (ts[i].kind || ts[i].fixe || nbLiens(ts[i]) > 2) return;
    var bouts = ligne.filter(function (s) { return reliees(m, s.x, s.y, s.axe).length <= 1; });
    if (ligne.length < 2 || bouts.length !== 2) return;
    var chemin = [bouts[0]], vu = {}; vu[cle(bouts[0].x, bouts[0].y)] = 1;
    for (;;) {
      var cur = chemin[chemin.length - 1], suite = reliees(m, cur.x, cur.y, cur.axe).filter(function (n) { return !vu[cle(n.x, n.y)]; })[0];
      if (!suite) break;
      vu[cle(suite.x, suite.y)] = 1; chemin.push({ x: suite.x, y: suite.y, axe: suite.axe });
    }
    if (chemin.length !== ligne.length) return;
    var n = chemin.length, deb = chemin[0], fin = chemin[n - 1];
    function surCase(l, c) { return l.filter(function (po) { return po.x === c.x && po.y === c.y; }); }
    var av = surCase(puits, fin).length + surCase(sources, deb).length, ar = surCase(puits, deb).length + surCase(sources, fin).length;
    var pas = [];   // sens de chaque pas du chemin (de deb vers fin)
    for (i = 0; i < n - 1; i++) pas.push(dirDe(chemin[i].x, chemin[i].y, chemin[i + 1].x, chemin[i + 1].y));
    if (av === ar) {                                    // aucune machine ne tranche : on garde le sens que la plupart des cases ont déjà
      var vote = 0;
      for (i = 0; i < n - 1; i++) { var d0 = m.tapis[cle(chemin[i].x, chemin[i].y)].dir; if (d0 === pas[i]) vote++; else if (d0 === (dirDe(chemin[i + 1].x, chemin[i + 1].y, chemin[i].x, chemin[i].y))) vote--; }
      av = vote >= 0 ? 1 : 0; ar = 1 - av;
    }
    var avant = av > ar, k;
    for (i = 0; i < n; i++) {
      var c = chemin[avant ? i : n - 1 - i], suiv = chemin[avant ? i + 1 : n - 2 - i], d;
      if (suiv && (avant ? i < n - 1 : i < n - 1)) d = dirDe(c.x, c.y, suiv.x, suiv.y);
      else {                                            // dernière case : vers la machine qui reçoit, sinon tout droit
        var po = surCase(puits, c)[0];
        if (po) d = po.d;
        else { var pr = chemin[avant ? n - 2 : 1]; d = dirDe(pr.x, pr.y, c.x, c.y); }
      }
      m.tapis[cle(c.x, c.y)].dir = d;
    }
  }

  function orienter(m) {
    var vu = {}, k, p;
    for (k in m.tapis) {
      p = k.split(',');
      var t0 = m.tapis[k], axes = t0.kind === 'croisement' ? [0, 1] : [-1];
      for (var ai = 0; ai < axes.length; ai++) {
        var dep = { x: +p[0], y: +p[1], axe: axes[ai] };
        if (vu[cleEtat(dep.x, dep.y, dep.axe)]) continue;
        // 1. la ligne entière
        var ligne = [dep], i = 0; vu[cleEtat(dep.x, dep.y, dep.axe)] = 1;
        while (i < ligne.length) {
          reliees(m, ligne[i].x, ligne[i].y, ligne[i].axe).forEach(function (n) {
            var kk = cleEtat(n.x, n.y, n.axe);
            if (!vu[kk]) { vu[kk] = 1; ligne.push({ x: n.x, y: n.y, axe: n.axe }); }
          });
          i++;
        }
        // 2. ses entrées et sorties : les bouts de ligne posés contre une machine
        var ports = [], types = [];
        ligne.forEach(function (s) {
          var t = m.tapis[cle(s.x, s.y)];
          if (t.kind || reliees(m, s.x, s.y, s.axe).length > 1) return;
          for (var d = 0; d < 4; d++) {
            var b = batAt(m, s.x + DIRS[d][0], s.y + DIRS[d][1]);
            if (b && ES[b.type]) { ports.push({ x: s.x, y: s.y, d: d, b: b }); if (types.indexOf(b.type) < 0) types.push(b.type); }
          }
        });
        var rangs = types.map(rang);
        var sources = [], puits = [];
        ports.forEach(function (po) {
          var r = rang(po.b.type), e = ES[po.b.type];
          var plusBas = rangs.some(function (q) { return q < r; }), plusHaut = rangs.some(function (q) { return q > r; });
          if (plusBas && !plusHaut) puits.push(po);
          else if (plusHaut && !plusBas) sources.push(po);
          else if (!plusBas && !plusHaut) { if (!e.acc.length) sources.push(po); else if (!e.prod) puits.push(po); }
        });
        if (!sources.length && !puits.length) { ancrer(m, ligne); continue; }   // pas de machine : on se règle sur la ligne déjà établie
        var regle = function (x, y, d) { var t = m.tapis[cle(x, y)]; if (t && !t.fixe && !t.kind) t.dir = d; };
        // Parcours en largeur depuis les cases de départ. `passeNoeud` : on traverse jonctions et croisements (sinon on s'arrête devant).
        var parcours = function (departs, passeNoeud) {
          var arbre = {}, file = [], j = 0;
          departs.forEach(function (po) {
            var kk = cleEtat(po.x, po.y, -1);
            if (!arbre[kk]) { arbre[kk] = { x: po.x, y: po.y, axe: -1, pere: null, d: po.d }; file.push(arbre[kk]); }
          });
          while (j < file.length) {
            var c = file[j++];
            if (m.tapis[cle(c.x, c.y)].kind && !passeNoeud) continue;
            reliees(m, c.x, c.y, c.axe).forEach(function (n) {
              var kk = cleEtat(n.x, n.y, n.axe);
              if (arbre[kk]) return;
              arbre[kk] = { x: n.x, y: n.y, axe: n.axe, pere: c, d: n.d, fils: 0 }; c.fils = (c.fils || 0) + 1; file.push(arbre[kk]);
            });
          }
          return { arbre: arbre, file: file };
        };
        if (puits.length) {
          // on remonte depuis la machine qui reçoit : chaque case pointe vers celle qui la précède (vers le Hub...)
          var r = parcours(puits, sources.length > 0);
          if (sources.length) {
            sources.forEach(function (po) {        // seulement les cases qui mènent d'une source à un puits
              var c = r.arbre[cleEtat(po.x, po.y, -1)];
              while (c) { regle(c.x, c.y, c.pere ? (c.d + 2) % 4 : c.d); c = c.pere; }
            });
          } else r.file.forEach(function (c) { regle(c.x, c.y, c.pere ? (c.d + 2) % 4 : c.d); });
        } else {
          // on descend depuis la machine qui fournit : chaque case pointe vers la suivante ; le bout de ligne garde le sens d'arrivée
          var r2 = parcours(sources, false);
          r2.file.forEach(function (c) {
            if (c.pere) regle(c.pere.x, c.pere.y, c.d);
            if (!c.fils) regle(c.x, c.y, c.pere ? c.d : (c.d + 2) % 4);
          });
        }
        uniformiser(m, ligne, sources, puits);
      }
    }
  }

  function debutTrace(m, x, y) {
    m.gen = (m.gen | 0) + 1;                       // numéro du tracé : les tapis d'un tracé plus ancien sont « établis »
    if (genre(m, x, y) === 'bloc' || genre(m, x, y) === null) return null;
    return { x: x, y: y, bouge: false, depart: genre(m, x, y), pile: [{ x: x, y: y, cree: false }] };
  }
  // Un pas vers une case voisine. Rend faux si c'est impossible (hors carte, décor).
  function pasTrace(m, tr, nx, ny) {
    var dir = dirDe(tr.x, tr.y, nx, ny);
    if (dir < 0) return false;
    var g = genre(m, nx, ny);
    if (g === null || g === 'bloc') return false;
    var pile = tr.pile, dernier = pile[pile.length - 1], avant = pile[pile.length - 2];
    tr.bouge = true;
    if (avant && avant.x === nx && avant.y === ny) {            // demi-tour : on défait la dernière case
      pile.pop();
      if (dernier.cree) enleverTapis(m, dernier.x, dernier.y);
      if (genre(m, nx, ny) === 'tapis' && pile.length >= 2) {
        var a = pile[pile.length - 2];
        poserTapis(m, nx, ny, dirDe(a.x, a.y, nx, ny));
      }
      tr.x = nx; tr.y = ny;
      return true;
    }
    var gl = genre(m, tr.x, tr.y);
    if (gl === 'vide') { poserTapis(m, tr.x, tr.y, dir); dernier.cree = true; }
    else if (gl === 'tapis') poserTapis(m, tr.x, tr.y, dir);
    if (g === 'vide') { poserTapis(m, nx, ny, dir); pile.push({ x: nx, y: ny, cree: true }); }
    else if (g === 'tapis') { poserTapis(m, nx, ny, dir); pile.push({ x: nx, y: ny, cree: false }); }
    else pile.push({ x: nx, y: ny, cree: false });
    lier(m, tr.x, tr.y, nx, ny);
    tr.x = nx; tr.y = ny;
    return true;
  }

  // ---- Aimant : en fin de tracé, un bout de ligne qui s'arrête à quelques cases d'une machine (ou d'un autre bout de ligne) est prolongé ----
  // On cherche le plus court chemin de cases libres (3 cases au plus) vers une machine qui va avec la ligne, et on le pose.
  var PORTEE_AIMANT = 3, aimantActif = true;
  function reglerAimant(b) { aimantActif = !!b; }
  function machinesAutour(m, x, y) {
    var r = [];
    for (var d = 0; d < 4; d++) { var b = batAt(m, x + DIRS[d][0], y + DIRS[d][1]); if (b && ES[b.type] && r.indexOf(b) < 0) r.push(b); }
    return r;
  }
  function vont(a, t) {   // la production de a convient à t, ou celle de t convient à a
    var A = ES[a.type], T = ES[t.type];
    return (A.prod && T.acc.indexOf(A.prod) >= 0) || (T.prod && A.acc.indexOf(T.prod) >= 0);
  }
  function aimanter(m, tr) {
    if (!aimantActif) return;
    var cases = tr.pile.filter(function (p) { return m.tapis[cle(p.x, p.y)]; });
    if (cases.length < 1) return;
    var attaches = [], ajoutes = {};
    cases.forEach(function (p) { machinesAutour(m, p.x, p.y).forEach(function (b) { if (attaches.indexOf(b) < 0) attaches.push(b); }); });
    var dans = {}; cases.forEach(function (p) { dans[cle(p.x, p.y)] = 1; });
    // les deux bouts : (case, direction vers l'extérieur de la ligne)
    var bouts = [];
    var dernier = cases[cases.length - 1], premier = cases[0];
    if (cases.length >= 2) {
      var av = cases[cases.length - 2], ap = cases[1];
      bouts.push({ p: dernier, d: dirDe(av.x, av.y, dernier.x, dernier.y) });
    }   // seul le bout où le doigt s'est arrêté est prolongé, et tout droit : jamais de tapis que l'on n'a pas voulu
    bouts.forEach(function (bo) {
      // machines déjà touchées par la ligne (y compris par le premier bout prolongé) : un second bout ne doit pas rejoindre la même
      attaches = [];
      tr.pile.forEach(function (p) { if (m.tapis[cle(p.x, p.y)]) machinesAutour(m, p.x, p.y).forEach(function (bb) { if (attaches.indexOf(bb) < 0) attaches.push(bb); }); });
      Object.keys(ajoutes).forEach(function (k) { var p = k.split(','); machinesAutour(m, +p[0], +p[1]).forEach(function (bb) { if (attaches.indexOf(bb) < 0) attaches.push(bb); }); });
      var X = bo.p, out = bo.d;
      // déjà contre une machine qui va avec la ligne, ou contre une machine tout court : rien à faire
      if (machinesAutour(m, X.x, X.y).length) return;
      // déjà contre une autre ligne : c'est un raccord (lierExtremites), pas un bout libre à prolonger
      for (var dv = 0; dv < 4; dv++) { var nv = m.tapis[cle(X.x + DIRS[dv][0], X.y + DIRS[dv][1])]; if (nv && !dans[cle(X.x + DIRS[dv][0], X.y + DIRS[dv][1])] && !ajoutes[cle(X.x + DIRS[dv][0], X.y + DIRS[dv][1])]) return; }
      var file = [{ x: X.x, y: X.y, prof: 0, pere: null, d: -1 }], vu = {}, trouve = null, i = 0;
      vu[cle(X.x, X.y)] = 1;
      while (i < file.length && !trouve) {
        var c = file[i++];
        if (c.prof > 0) {
          var ms = machinesAutour(m, c.x, c.y).filter(function (b) {
            return attaches.length ? attaches.indexOf(b) < 0 && attaches.some(function (a) { return vont(a, b); }) : true;
          });
          if (ms.length) { trouve = c; break; }
        }
        if (c.prof >= PORTEE_AIMANT) continue;
        var ordre = out >= 0 ? [out] : [];
        for (var k = 0; k < ordre.length; k++) {
          var d = ordre[k], nx = c.x + DIRS[d][0], ny = c.y + DIRS[d][1];
          if (vu[cle(nx, ny)] || genre(m, nx, ny) !== 'vide') continue;
          vu[cle(nx, ny)] = 1; file.push({ x: nx, y: ny, prof: c.prof + 1, pere: c, d: d });
        }
      }
      if (!trouve) return;
      var chemin = []; for (var q = trouve; q.pere; q = q.pere) chemin.unshift(q);
      var prec = X;
      chemin.forEach(function (q) {
        poserTapis(m, prec.x, prec.y, q.d); poserTapis(m, q.x, q.y, q.d);
        lier(m, prec.x, prec.y, q.x, q.y); ajoutes[cle(q.x, q.y)] = 1; prec = q;
      });
    });
  }

  // Un tracé qui démarre ou finit contre le bout d'une ligne déjà établie en fait partie : on les relie, même en angle.
  function lierExtremites(m, tr) {
    var cases = tr.pile.filter(function (p) { return m.tapis[cle(p.x, p.y)]; });
    if (!cases.length) return;
    var dans = {}; cases.forEach(function (p) { dans[cle(p.x, p.y)] = 1; });
    [cases[0], cases[cases.length - 1]].forEach(function (e) {
      for (var d = 0; d < 4; d++) {
        var nx = e.x + DIRS[d][0], ny = e.y + DIRS[d][1], n = m.tapis[cle(nx, ny)];
        if (!n || dans[cle(nx, ny)] || (n.g | 0) === (m.gen | 0)) continue;
        if (n.kind || nbLiens(n) <= 1) lier(m, e.x, e.y, nx, ny);
      }
    });
  }
  // Lever le doigt : un simple toucher sur un tapis l'enlève.
  function finTrace(m, tr) {
    if (tr && !tr.bouge && tr.depart === 'tapis') enleverTapis(m, tr.x, tr.y);
    else if (tr && tr.bouge) { aimanter(m, tr); lierExtremites(m, tr); joindre(m); orienter(m); }
  }
  // Va de la case du doigt à la nouvelle, une case à la fois (le doigt peut en sauter).
  function deplacerTrace(m, tr, cx, cy) {
    var garde = 0;
    while ((tr.x !== cx || tr.y !== cy) && garde++ < 30) {
      var dx = cx - tr.x, dy = cy - tr.y, ok;
      var premier = Math.abs(dx) >= Math.abs(dy);
      var sx = Math.sign(dx), sy = Math.sign(dy);
      if (premier && sx) ok = pasTrace(m, tr, tr.x + sx, tr.y) || (sy && pasTrace(m, tr, tr.x, tr.y + sy));
      else if (sy) ok = pasTrace(m, tr, tr.x, tr.y + sy) || (sx && pasTrace(m, tr, tr.x + sx, tr.y));
      else ok = pasTrace(m, tr, tr.x + sx, tr.y);
      if (!ok) break;
    }
  }

  // ---- Sauvegarde (v2). Un changement de format se convertit à la lecture, sans rien effacer. ----
  // v1 (v0.1 à 0.3) : tapis + commande du Hub, machines toujours aux mêmes places. v2 : on garde aussi les machines construites.
  function exporter(m) {
    var t = [], bat = [];
    for (var k in m.tapis) { var p = k.split(','); t.push([+p[0], +p[1], m.tapis[k].dir, m.tapis[k].kind || 0, m.tapis[k].l || 0, m.tapis[k].fixe ? 1 : 0]); }
    m.bat.forEach(function (b) { if (CATALOGUE[b.type] && !CATALOGUE[b.type].noeud) bat.push([b.type, b.x, b.y, b.rot || 0]); });
    return { v: 2, bat: bat, tapis: t, hub: { idx: m.hub.idx, stock: m.hub.stock, livreTotal: m.hub.livreTotal } };
  }
  function importer(m, s) {
    if (!s || typeof s !== 'object') return false;
    if ((s.v | 0) < 2) installerDepart(m);
    (s.bat || []).forEach(function (a) {
      if (CATALOGUE[a[0]] && !CATALOGUE[a[0]].noeud) { var prec = m.hub.idx; m.hub.idx = 99; construire(m, a[0], a[1] | 0, a[2] | 0, a[3] | 0); m.hub.idx = prec; }
    });
    (s.tapis || []).forEach(function (a) {
      var g = genre(m, a[0], a[1]);
      if (g !== 'vide' || !(a[2] >= 0 && a[2] < 4)) return;
      if (a[3] && CATALOGUE[a[3]] && CATALOGUE[a[3]].noeud) m.tapis[cle(a[0], a[1])] = { dir: 0, items: [], kind: a[3], l: a[4] | 0 };
      else { poserTapis(m, a[0], a[1], a[2]); var tt = m.tapis[cle(a[0], a[1])]; tt.l = a[4] | 0; if (a[5]) tt.fixe = true; }
    });
    (s.tapis || []).forEach(function (a) {      // vieilles sauvegardes (sans liens) : une case est liée à celle vers laquelle elle pointe
      if (a[4] === undefined && m.tapis[cle(a[0], a[1])] && a[2] >= 0 && a[2] < 4) lier(m, a[0], a[1], a[0] + DIRS[a[2]][0], a[1] + DIRS[a[2]][1]);
    });
    if (s.hub) {
      m.hub.idx = Math.max(0, s.hub.idx | 0);
      var st = s.hub.stock || { planche: s.hub.livre | 0 };           // vieille sauvegarde : seulement des planches livrées
      OBJETS.forEach(function (k) { m.hub.stock[k] = Math.max(0, st[k] | 0); });
      m.hub.livreTotal = Math.max(0, s.hub.livreTotal | 0);
    }
    return true;
  }

  var L = {
    DIRS: DIRS, VITESSE: VITESSE, ECART: ECART, creerMonde: creerMonde, commande: commande, reglerEchelle: reglerEchelle, OBJETS: OBJETS, maj: maj, genre: genre, batAt: batAt, cle: cle,
    debutTrace: debutTrace, pasTrace: pasTrace, deplacerTrace: deplacerTrace, finTrace: finTrace, enleverTapis: enleverTapis,
    poserTapis: poserTapis, ES: ES, genreCase: genre, tournerTapis: tournerTapis, reglerAimant: reglerAimant, joindre: joindre, orienter: orienter, lier: lier, exporter: exporter, importer: importer, sorties: sorties,
    CATALOGUE: CATALOGUE, dims: dims, disponible: disponible, peutConstruire: peutConstruire, construire: construire, ramassable: ramassable, retirer: retirer
  };
  if (typeof module !== 'undefined') module.exports = L;
  racine.Logique = L;
})(typeof window !== 'undefined' ? window : globalThis);
