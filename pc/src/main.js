import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const VERSION = '0.1.0-pc';
const qs = new URLSearchParams(location.search);
const rnd = (() => { let s = 12345; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

// ---------- rendu ----------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xaebfc4);
scene.fog = new THREE.Fog(0xaebfc4, 38, 95);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.35;

const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.5, 200);

const sun = new THREE.DirectionalLight(0xffe2b8, 3.1);
sun.position.set(-18, 26, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(4096, 4096);
const sc = sun.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 90;
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight(0xbcd6e8, 0x4a5a35, 0.9));

// ---------- textures procédurales ----------
function canvasTex(w, h, draw, repeat = [1, 1], srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat);
  t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function noise(ctx, w, h, n, alpha, cols) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = cols[(rnd() * cols.length) | 0];
    ctx.globalAlpha = alpha * (0.4 + rnd() * 0.6);
    const r = 1 + rnd() * 3; ctx.fillRect(rnd() * w, rnd() * h, r, r * (0.5 + rnd() * 3));
  }
  ctx.globalAlpha = 1;
}
const grassTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = '#4f6b2e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { // taches
    const x = rnd() * w, y = rnd() * h, r = 40 + rnd() * 130;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const c = ['85,118,48', '62,92,38', '96,104,52', '70,84,40'][(rnd() * 4) | 0];
    gr.addColorStop(0, `rgba(${c},.55)`); gr.addColorStop(1, `rgba(${c},0)`);
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  noise(g, w, h, 26000, 0.5, ['#7aa04a', '#3c5a24', '#8aa85a', '#2f4a1c', '#a0b268']);
}, [14, 14]);
const dirtTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#6b5438'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 9000, 0.6, ['#8a6e49', '#4e3b26', '#7d6240', '#5a4630', '#968466']);
  for (let i = 0; i < 80; i++) { g.fillStyle = 'rgba(40,30,20,.5)'; g.beginPath(); g.arc(rnd() * w, rnd() * h, 1 + rnd() * 3, 0, 7); g.fill(); }
}, [3, 3]);
const rustTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#6e6a63'; g.fillRect(0, 0, w, h);
  noise(g, w, h, 5000, 0.45, ['#4a4640', '#85807a', '#5a3d28']);
  for (let i = 0; i < 40; i++) { // rouille
    const x = rnd() * w, y = rnd() * h, r = 15 + rnd() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(130,64,26,.55)'); gr.addColorStop(1, 'rgba(130,64,26,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(40,25,15,.35)'; g.fillRect(rnd() * w, rnd() * h, 1.5, 20 + rnd() * 70); }
}, [1, 1]);
const corrTex = canvasTex(512, 512, (g, w, h) => { // tôle ondulée
  const n = 16;
  for (let i = 0; i < n; i++) {
    const gr = g.createLinearGradient(i * w / n, 0, (i + 1) * w / n, 0);
    gr.addColorStop(0, '#5f625f'); gr.addColorStop(0.5, '#9a9b94'); gr.addColorStop(1, '#4a4c49');
    g.fillStyle = gr; g.fillRect(i * w / n, 0, w / n + 1, h);
  }
  noise(g, w, h, 5000, 0.4, ['#6a3a1e', '#2e2a26', '#8a5430']);
  for (let i = 0; i < 25; i++) {
    const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 70;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(140,66,24,.6)'); gr.addColorStop(1, 'rgba(140,66,24,0)');
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
}, [2, 1]);
const woodTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#9a6e43'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(${60 + rnd() * 40},${35 + rnd() * 25},20,.35)`; g.lineWidth = 1 + rnd() * 2; g.beginPath(); const y = rnd() * h; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + rnd() * 8 - 4, w * .6, y + rnd() * 8 - 4, w, y + rnd() * 6 - 3); g.stroke(); }
}, [1, 1]);
const barkTex = canvasTex(128, 256, (g, w, h) => {
  g.fillStyle = '#4b3524'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(${20 + rnd() * 30},${12 + rnd() * 20},8,.6)`; g.fillRect(rnd() * w, 0, 2 + rnd() * 4, h); }
}, [1, 2]);
const beltTex = canvasTex(128, 128, (g, w, h) => {
  g.fillStyle = '#1d1d1f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2b2b2e'; for (let y = 0; y < h; y += 16) g.fillRect(0, y, w, 6);
  noise(g, w, h, 600, 0.3, ['#3a3a3d', '#101011']);
}, [1, 1]);
beltTex.colorSpace = THREE.SRGBColorSpace;

// ---------- matériaux ----------
const M = {
  grass: new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95, metalness: 0 }),
  dirt: new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 1 }),
  rust: new THREE.MeshStandardMaterial({ map: rustTex, roughness: 0.62, metalness: 0.75 }),
  darkMetal: new THREE.MeshStandardMaterial({ color: 0x2c2f33, roughness: 0.45, metalness: 0.9 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.28, metalness: 1 }),
  corr: new THREE.MeshStandardMaterial({ map: corrTex, roughness: 0.55, metalness: 0.8 }),
  green: new THREE.MeshStandardMaterial({ color: 0x4a8a3c, roughness: 0.5, metalness: 0.45 }),
  greenWorn: new THREE.MeshStandardMaterial({ color: 0x6a9a58, roughness: 0.7, metalness: 0.4, map: rustTex }),
  glass: new THREE.MeshStandardMaterial({ color: 0xb8d8e6, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.35 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.85 }),
  bark: new THREE.MeshStandardMaterial({ map: barkTex, roughness: 0.95 }),
  logEnd: new THREE.MeshStandardMaterial({ color: 0xc9a06a, roughness: 0.9 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.5, metalness: 0.5 }),
  hazard: new THREE.MeshStandardMaterial({ color: 0xd6a31a, roughness: 0.5, metalness: 0.4 }),
  pine: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }),
  leather: new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.7 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xeab79b, roughness: 0.65 }),
  hair: new THREE.MeshStandardMaterial({ color: 0xb4501f, roughness: 0.55 }),
  scarf: new THREE.MeshStandardMaterial({ color: 0x1f9a8e, roughness: 0.8 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.85 }),
  smoke: new THREE.MeshBasicMaterial({ color: 0xdadada, transparent: true, opacity: 0.4, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ color: 0xffb35a }),
};
const beltMat = new THREE.MeshStandardMaterial({ map: beltTex, roughness: 0.9 });

const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m; };
const cyl = (rt, rb, h, mat, seg = 20) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat); m.castShadow = m.receiveShadow = true; return m; };
function bolts(parent, mat, pts, r = 0.05) { pts.forEach(([x, y, z]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 6), mat); b.position.set(x, y, z); parent.add(b); }); }

// ---------- sol ----------
const ground = new THREE.Mesh(new THREE.CircleGeometry(120, 64), M.grass);
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
// chemin de terre en forme de tache
const path = new THREE.Mesh(new THREE.PlaneGeometry(26, 16, 1, 1), new THREE.MeshStandardMaterial({
  map: dirtTex, roughness: 1, transparent: true, depthWrite: false,
  alphaMap: canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(0.55, '#bbb'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }, [1, 1], false)
}));
path.rotation.x = -Math.PI / 2; path.position.set(4, 0.01, 1); path.receiveShadow = true; scene.add(path);

// cailloux et herbes
{
  const rockG = new THREE.DodecahedronGeometry(0.3, 0);
  const rocks = new THREE.InstancedMesh(rockG, new THREE.MeshStandardMaterial({ color: 0x7b7b74, roughness: 0.95 }), 70);
  const d = new THREE.Object3D();
  for (let i = 0; i < 70; i++) {
    const a = rnd() * 6.28, r = 4 + rnd() * 30;
    d.position.set(Math.cos(a) * r, 0.08, Math.sin(a) * r); d.rotation.set(rnd() * 3, rnd() * 3, rnd() * 3);
    d.scale.set(0.4 + rnd() * 1.1, 0.3 + rnd() * 0.6, 0.4 + rnd() * 1.1); d.updateMatrix(); rocks.setMatrixAt(i, d.matrix);
  }
  rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
  // touffes d'herbe haute
  const blade = new THREE.ConeGeometry(0.05, 0.55, 3); blade.translate(0, 0.27, 0);
  const tufts = new THREE.InstancedMesh(blade, new THREE.MeshStandardMaterial({ color: 0x6f9440, roughness: 0.9 }), 9000);
  for (let i = 0; i < 9000; i++) {
    const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 48;
    d.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); d.rotation.set((rnd() - .5) * .5, rnd() * 6, (rnd() - .5) * .5);
    const s = 0.5 + rnd() * 1.0; d.scale.set(s, s, s); d.updateMatrix(); tufts.setMatrixAt(i, d.matrix);
    tufts.setColorAt(i, new THREE.Color().setHSL(0.24 + rnd() * 0.05, 0.4, 0.28 + rnd() * 0.2));
  }
  tufts.receiveShadow = true; scene.add(tufts);
}

// ---------- sapins ----------
function makeTreeGeo() {
  const parts = [];
  const tiers = 6;
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), r = 1.5 * (1 - t * 0.78) + 0.15, h = 1.55;
    const g = new THREE.ConeGeometry(r, h, 9, 1); g.translate(0, 1.4 + i * 0.95 - 0, 0);
    g.rotateY(i * 0.7);
    const pos = g.attributes.position;
    for (let k = 0; k < pos.count; k++) { // bords irréguliers
      const x = pos.getX(k), z = pos.getZ(k), y = pos.getY(k);
      const n = 1 + 0.12 * Math.sin(x * 7 + y * 3 + i) * Math.cos(z * 6 + i * 2);
      pos.setX(k, x * n); pos.setZ(k, z * n);
    }
    parts.push(g);
  }
  return parts;
}
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
const treeFoliage = mergeGeometries(makeTreeGeo().map(g => g.toNonIndexed()));
const trunkGeo = new THREE.CylinderGeometry(0.16, 0.26, 2.2, 7); trunkGeo.translate(0, 1.1, 0);
const treeMatF = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, flatShading: true });
const treeMatT = M.bark;
const treeSpots = [];
const cutTreeSpots = [];
{
  const N = 520;
  const foliage = new THREE.InstancedMesh(treeFoliage, treeMatF, N + 20);
  const trunks = new THREE.InstancedMesh(trunkGeo, treeMatT, N + 20);
  const d = new THREE.Object3D();
  let n = 0;
  const place = (x, z, s) => {
    d.position.set(x, 0, z); d.rotation.set(0, rnd() * 6.28, 0); d.scale.set(s, s * (0.9 + rnd() * 0.3), s); d.updateMatrix();
    foliage.setMatrixAt(n, d.matrix); trunks.setMatrixAt(n, d.matrix);
    foliage.setColorAt(n, new THREE.Color().setHSL(0.30 + rnd() * 0.07, 0.38 + rnd() * 0.12, 0.11 + rnd() * 0.09));
    treeSpots.push({ x, z, s, i: n }); n++;
  };
  // forêt dense autour, clairière au centre
  for (let tries = 0; n < N && tries < 6000; tries++) {
    const x = (rnd() - 0.5) * 100, z = (rnd() - 0.5) * 100;
    const dx = (x - 4) / 20, dz = (z - 1) / 13;
    if (dx * dx + dz * dz < 1) continue;
    if (Math.hypot(x, z) > 52) continue;
    place(x, z, 0.5 + rnd() * 0.5);
  }
  foliage.count = trunks.count = n;
  foliage.castShadow = trunks.castShadow = true; foliage.receiveShadow = true;
  scene.add(foliage, trunks);
}
// arbres isolés à abattre (individuels, pour l'animation)
function makeStandingTree(x, z, s) {
  const g = new THREE.Group();
  const f = new THREE.Mesh(treeFoliage, new THREE.MeshStandardMaterial({ color: new THREE.Color().setHSL(0.33, 0.42, 0.16), roughness: 0.92, flatShading: true }));
  const t = new THREE.Mesh(trunkGeo, M.bark);
  f.castShadow = t.castShadow = true; g.add(f, t);
  g.position.set(x, 0, z); g.scale.setScalar(s);
  scene.add(g); return g;
}
const fellTrees = [];
for (let i = 0; i < 5; i++) fellTrees.push({ g: makeStandingTree(-12.5 + i * 1.7 + (rnd() - .5) * 0.5, -7.2 + (rnd() - .5) * 0.8, 0.62 + rnd() * 0.12), alive: true });

// ---------- convoyeur ----------
// chemin : de la sortie de l'abatteuse vers la scierie, avec un virage
const beltPath = [new THREE.Vector3(-7.8, 0, -2.0), new THREE.Vector3(-1.5, 0, -2.0), new THREE.Vector3(-1.5, 0, 1.0), new THREE.Vector3(2.5, 0, 1.0)];
const beltW = 1.25;
const beltGroup = new THREE.Group(); scene.add(beltGroup);
const beltBelts = [];
function addBeltSegment(a, b) {
  const len = a.distanceTo(b), dir = b.clone().sub(a).normalize();
  const g = new THREE.Group(); g.position.copy(a).add(b).multiplyScalar(0.5);
  g.rotation.y = Math.atan2(-dir.z, dir.x);
  const base = box(len + beltW * 0.0, 0.14, beltW, M.darkMetal, 0, 0.55, 0); g.add(base);
  const belt = box(len, 0.06, beltW * 0.78, beltMat.clone(), 0, 0.65, 0);
  belt.material.map = beltTex.clone(); belt.material.map.needsUpdate = true; belt.material.map.wrapS = belt.material.map.wrapT = THREE.RepeatWrapping;
  belt.material.map.repeat.set(len * 1.2, 1); belt.material.map.rotation = Math.PI / 2; belt.material.map.center.set(0.5, 0.5);
  g.add(belt); beltBelts.push(belt);
  for (const s of [-1, 1]) { // rebords + rivets
    g.add(box(len, 0.2, 0.09, M.rust, 0, 0.72, s * beltW * 0.45));
    for (let x = -len / 2 + 0.3; x < len / 2; x += 0.6) bolts(g, M.steel, [[x, 0.83, s * beltW * 0.45]], 0.035);
  }
  // pieds
  for (let x = -len / 2 + 0.2; x <= len / 2 - 0.1; x += 1.8) for (const s of [-1, 1]) { g.add(box(0.12, 0.5, 0.12, M.darkMetal, x, 0.28, s * beltW * 0.4)); }
  for (let x = -len / 2 + 0.2; x <= len / 2 - 0.1; x += 1.8) g.add(box(0.1, 0.1, beltW * 0.85, M.rust, x, 0.12, 0));
  // rouleaux
  for (const e of [-1, 1]) { const r = cyl(0.14, 0.14, beltW * 0.82, M.steel, 14); r.rotation.x = Math.PI / 2; r.position.set(e * len / 2, 0.64, 0); g.add(r); }
  beltGroup.add(g);
}
for (let i = 0; i < beltPath.length - 1; i++) addBeltSegment(beltPath[i], beltPath[i + 1]);
// plaques de virage
for (const i of [1, 2]) { const p = beltPath[i]; const c = box(beltW * 1.05, 0.16, beltW * 1.05, M.rust, p.x, 0.55, p.z); beltGroup.add(c); bolts(beltGroup, M.steel, [[p.x - .45, .66, p.z - .45], [p.x + .45, .66, p.z - .45], [p.x - .45, .66, p.z + .45], [p.x + .45, .66, p.z + .45]], 0.045); }
const beltLen = []; let totalLen = 0;
for (let i = 0; i < beltPath.length - 1; i++) { const l = beltPath[i].distanceTo(beltPath[i + 1]); beltLen.push(l); totalLen += l; }
function beltPos(t) { // t en mètres le long du chemin
  let i = 0; while (i < beltLen.length - 1 && t > beltLen[i]) { t -= beltLen[i]; i++; }
  const a = beltPath[i], b = beltPath[i + 1]; const k = Math.min(t / beltLen[i], 1);
  return { p: a.clone().lerp(b, k), ang: Math.atan2(-(b.z - a.z), b.x - a.x) };
}

// bûches
function makeLog() {
  const g = new THREE.Group();
  const c = cyl(0.26, 0.28, 1.4, M.bark, 12); c.rotation.z = Math.PI / 2; g.add(c);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.27, 14), M.logEnd); e.position.x = s * 0.701; e.rotation.y = s * Math.PI / 2; g.add(e); }
  return g;
}
const logs = [];
function spawnLog() { const g = makeLog(); scene.add(g); logs.push({ g, d: 0 }); }
// planches de sortie
const outBeltStart = new THREE.Vector3(5.8, 0, 1.0), outBeltEnd = new THREE.Vector3(11.5, 0, 1.0);
{
  const len = outBeltEnd.distanceTo(outBeltStart);
  const g = new THREE.Group(); g.position.copy(outBeltStart).add(outBeltEnd).multiplyScalar(0.5);
  g.add(box(len, 0.14, beltW, M.darkMetal, 0, 0.55, 0));
  const belt = box(len, 0.06, beltW * 0.78, beltMat.clone(), 0, 0.65, 0);
  belt.material.map = beltTex.clone(); belt.material.map.needsUpdate = true; belt.material.map.wrapS = belt.material.map.wrapT = THREE.RepeatWrapping; belt.material.map.repeat.set(len * 1.2, 1); belt.material.map.rotation = Math.PI / 2; belt.material.map.center.set(.5, .5);
  g.add(belt); beltBelts.push(belt);
  for (const s of [-1, 1]) g.add(box(len, 0.2, 0.09, M.rust, 0, 0.72, s * beltW * 0.45));
  for (let x = -len / 2 + 0.2; x <= len / 2; x += 1.8) for (const s of [-1, 1]) g.add(box(0.12, 0.5, 0.12, M.darkMetal, x, 0.28, s * beltW * 0.4));
  scene.add(g);
}
const planks = [];
function spawnPlankSet() {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) { const p = box(0.9, 0.07, 0.26, M.wood, 0, 0.1 * i + 0.72, (i - 1) * 0.0); p.rotation.y = (rnd() - .5) * 0.06; g.add(p); }
  g.position.copy(outBeltStart); scene.add(g); planks.push({ g, d: 0 });
}
// pile de planches à l'arrivée + caisse
{
  const crate = new THREE.Group();
  crate.add(box(2.4, 0.12, 2.4, M.rust, 0, 0.06, 0));
  for (let k = 0; k < 7; k++) for (let i = 0; i < 5; i++) { const p = box(2.0, 0.09, 0.4, M.wood, 0, 0.17 + k * 0.1, -0.9 + i * 0.45); p.rotation.y = (rnd() - .5) * 0.05; crate.add(p); }
  for (const s of [-1, 1]) { crate.add(box(0.1, 0.9, 2.4, M.rust, s * 1.15, 0.5, 0)); }
  crate.position.set(13.3, 0, 1.0); scene.add(crate);
}

// ---------- abatteuse (chenilles) ----------
const harvester = new THREE.Group(); harvester.position.set(-10.2, 0, -2.0); scene.add(harvester);
{
  const body = new THREE.Group(); harvester.add(body);
  // chenilles
  for (const s of [-1, 1]) {
    const tr = new THREE.Group(); tr.position.z = s * 1.22; body.add(tr);
    tr.add(box(3.7, 0.7, 0.62, M.rubber, 0, 0.48, 0));
    for (let x = -1.7; x <= 1.7; x += 0.22) tr.add(box(0.12, 0.08, 0.66, M.darkMetal, x, 0.86, 0));
    for (const e of [-1, 1]) { const w = cyl(0.42, 0.42, 0.64, M.darkMetal, 20); w.rotation.x = Math.PI / 2; w.position.set(e * 1.55, 0.46, 0); tr.add(w); }
    for (let x = -1.1; x <= 1.1; x += 0.55) { const w = cyl(0.27, 0.27, 0.66, M.steel, 14); w.rotation.x = Math.PI / 2; w.position.set(x, 0.3, 0); tr.add(w); }
    tr.add(box(3.4, 0.14, 0.7, M.greenWorn, 0, 0.95, 0));
  }
  body.add(box(3.0, 0.5, 2.4, M.rust, 0, 0.75, 0));
  // tourelle
  const tur = new THREE.Group(); tur.position.set(0, 1.0, 0); body.add(tur);
  const plate = cyl(1.3, 1.3, 0.2, M.darkMetal, 28); tur.add(plate);
  tur.add(box(2.7, 1.1, 2.3, M.green, -0.1, 0.65, 0));
  tur.add(box(2.7, 0.08, 2.3, M.greenWorn, -0.1, 1.23, 0));
  tur.add(box(1.0, 0.8, 2.0, M.greenWorn, -0.95, 0.95, 0));       // moteur
  for (let i = 0; i < 6; i++) tur.add(box(0.04, 0.5, 1.7, M.darkMetal, -1.45, 1.0, 0)).position.set(-1.46, 0.95 + 0, -0.8 + i * 0.32);
  tur.add(box(0.06, 0.55, 1.7, M.darkMetal, -1.46, 0.95, 0));
  const ex = cyl(0.09, 0.09, 1.1, M.darkMetal, 10); ex.position.set(-1.1, 1.6, 0.8); tur.add(ex);
  const exTop = cyl(0.13, 0.09, 0.12, M.rust, 10); exTop.position.set(-1.1, 2.18, 0.8); tur.add(exTop);
  // cabine
  const cab = new THREE.Group(); cab.position.set(0.7, 1.25, -0.55); tur.add(cab);
  cab.add(box(1.25, 1.1, 1.0, M.green, 0, 0.55, 0));
  cab.add(box(1.17, 0.62, 0.9, M.glass, 0.04, 0.68, 0.0));
  for (const [dx, dz] of [[-0.6, -0.48], [0.6, -0.48], [-0.6, 0.48], [0.6, 0.48]]) cab.add(box(0.07, 0.95, 0.07, M.darkMetal, dx, 0.6, dz));
  cab.add(box(1.4, 0.07, 1.15, M.greenWorn, 0, 1.12, 0));
  const beacon = cyl(0.08, 0.1, 0.12, new THREE.MeshBasicMaterial({ color: 0xffa030 }), 10); beacon.position.set(0.2, 1.24, 0.1); cab.add(beacon);
  // bras
  const armBase = new THREE.Group(); armBase.position.set(0.8, 1.0, 0.7); tur.add(armBase);
  harvester.userData = { tur, armBase };
  const turnTable = cyl(0.32, 0.38, 0.3, M.darkMetal, 18); armBase.add(turnTable); turnTable.position.y = 0.1;
  const boom = new THREE.Group(); boom.position.set(0, 0.3, 0); armBase.add(boom);
  const b1 = box(2.8, 0.34, 0.3, M.green, 1.4, 0, 0); boom.add(b1);
  const b1h = box(2.5, 0.07, 0.2, M.rust, 1.4, 0.2, 0); boom.add(b1h);
  const cylA = cyl(0.07, 0.07, 1.6, M.steel, 10); cylA.rotation.z = Math.PI / 2 - 0.2; cylA.position.set(0.9, -0.28, 0.2); boom.add(cylA);
  const elbow = new THREE.Group(); elbow.position.set(2.8, 0, 0); boom.add(elbow);
  const pivot = cyl(0.2, 0.2, 0.4, M.darkMetal, 14); pivot.rotation.x = Math.PI / 2; elbow.add(pivot);
  const b2 = box(2.6, 0.26, 0.24, M.greenWorn, 1.3, 0, 0); elbow.add(b2);
  const cylB = cyl(0.06, 0.06, 1.3, M.steel, 10); cylB.rotation.z = Math.PI / 2 + 0.25; cylB.position.set(1.0, 0.3, 0.2); elbow.add(cylB);
  const wrist = new THREE.Group(); wrist.position.set(2.6, 0, 0); elbow.add(wrist);
  const head = new THREE.Group(); wrist.add(head);
  const hbody = box(0.7, 0.3, 0.5, M.darkMetal, 0.35, 0, 0); head.add(hbody);
  const bar = box(1.3, 0.05, 0.12, M.steel, 0.9, -0.2, 0); head.add(bar);
  for (const s of [-1, 1]) { const claw = box(0.5, 0.08, 0.08, M.darkMetal, 0.55, -0.15, s * 0.32); claw.rotation.y = s * 0.35; head.add(claw); }
  const chain = box(1.3, 0.02, 0.018, M.steel, 0.9, -0.24, 0); head.add(chain);
  harvester.userData.parts = { boom, elbow, wrist, head, chain };
}

// ---------- scierie ----------
const sawmill = new THREE.Group(); sawmill.position.set(4.2, 0, 1.0); scene.add(sawmill);
let sawBlade, smokeSpots = [];
{
  const W = 5.6, D = 4.4, H = 3.1;
  sawmill.add(box(W + 0.6, 0.25, D + 0.6, M.rust, 0, 0.12, 0)); // dalle
  // murs en tôle
  const wallL = box(0.2, H, D, M.corr, -W / 2, H / 2 + 0.25, 0); sawmill.add(wallL);
  const wallB = box(W, H, 0.2, M.corr, 0, H / 2 + 0.25, -D / 2); sawmill.add(wallB);
  const wallF = box(W, H, 0.2, M.corr, 0, H / 2 + 0.25, D / 2); sawmill.add(wallF);
  // côté droit avec ouverture (sortie planches) : deux montants
  sawmill.add(box(0.2, H, D * 0.3, M.corr, W / 2, H / 2 + 0.25, -D * 0.35));
  sawmill.add(box(0.2, H, D * 0.3, M.corr, W / 2, H / 2 + 0.25, D * 0.35));
  sawmill.add(box(0.2, H * 0.28, D * 0.4, M.corr, W / 2, H * 0.86 + 0.25, 0));
  // ouverture d'entrée côté gauche : on perce visuellement (cadre)
  const door = box(0.1, H * 0.62, 1.8, M.darkMetal, -W / 2 - 0.05, 1.2, 0.0); sawmill.add(door); door.material = new THREE.MeshBasicMaterial({ color: 0x0b0a09 });
  // toit à deux pentes
  for (const s of [-1, 1]) { const r = box(W + 0.5, 0.14, D / 2 + 0.7, M.corr, 0, H + 0.95, s * (D / 4 + 0.05)); r.rotation.x = s * -0.24; sawmill.add(r); r.position.y = H + 0.7 + 0.12; }
  const ridge = box(W + 0.6, 0.18, 0.3, M.rust, 0, H + 1.35, 0); sawmill.add(ridge);
  // charpente visible
  for (const [x, z] of [[-W / 2, -D / 2], [W / 2, -D / 2], [-W / 2, D / 2], [W / 2, D / 2]]) sawmill.add(box(0.28, H + 0.2, 0.28, M.darkMetal, x, H / 2 + 0.3, z));
  // cheminée
  const ch = cyl(0.3, 0.38, 3.2, M.rust, 16); ch.position.set(-1.6, H + 2.3, -1.2); sawmill.add(ch);
  const chT = cyl(0.42, 0.3, 0.3, M.darkMetal, 16); chT.position.set(-1.6, H + 3.85, -1.2); sawmill.add(chT);
  // scie circulaire visible par une trappe vitrée sur le toit
  const hatch = box(2.0, 0.1, 1.5, M.darkMetal, 1.0, H + 1.28, -0.8); hatch.rotation.x = 0.0; sawmill.add(hatch);
  // étal de scie devant côté ouvert (derrière le mur avant) : scie visible côté avant, dans une fenêtre ouverte
  const win = box(3.0, 1.6, 0.05, new THREE.MeshBasicMaterial({ color: 0x0b0a09 }), 0.2, 1.7, D / 2 + 0.11); sawmill.add(win);
  const frame = new THREE.Group(); frame.position.set(0.2, 1.7, D / 2 + 0.14); sawmill.add(frame);
  for (const [w, h, x, y] of [[3.1, 0.12, 0, 0.86], [3.1, 0.12, 0, -0.86], [0.12, 1.84, -1.55, 0], [0.12, 1.84, 1.55, 0]]) frame.add(box(w, h, 0.14, M.hazard, x, y, 0));
  sawBlade = new THREE.Group(); sawBlade.position.set(0.2, 1.7, D / 2 - 0.5); sawmill.add(sawBlade);
  const disc = cyl(0.68, 0.68, 0.05, M.steel, 40); disc.rotation.x = Math.PI / 2; sawBlade.add(disc);
  for (let i = 0; i < 28; i++) { const t = box(0.14, 0.1, 0.045, M.steel, 0, 0, 0); const a = i / 28 * 6.283; t.position.set(Math.cos(a) * 0.7, Math.sin(a) * 0.7, 0); t.rotation.z = a + 0.7; sawBlade.add(t); }
  const hub = cyl(0.14, 0.14, 0.14, M.darkMetal, 12); hub.rotation.x = Math.PI / 2; sawBlade.add(hub);
  // lueur
  const lamp = new THREE.PointLight(0xffa860, 8, 8, 2); lamp.position.set(0.2, 1.8, D / 2 + 0.8); sawmill.add(lamp);
  // sciure à l'arrière + panneau
  const sign = box(1.9, 0.5, 0.1, M.hazard, -1.0, H - 0.2, D / 2 + 0.17); sawmill.add(sign);
  const signTex = canvasTex(256, 64, (g, w, h) => { g.fillStyle = '#c99a1c'; g.fillRect(0, 0, w, h); g.fillStyle = '#2a1f0e'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SCIERIE', w / 2, h / 2 + 2); noise(g, w, h, 1200, 0.5, ['#6a3a1e', '#8a5430', '#3a2a14']); }, [1, 1]);
  sign.material = new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.6, metalness: 0.3 });
  // tas de sciure
  const dust = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.5, 12), new THREE.MeshStandardMaterial({ color: 0xc8a974, roughness: 1 })); dust.position.set(2.2, 0.25, 3.0); dust.castShadow = true; sawmill.add(dust);
  // palettes
  for (let i = 0; i < 3; i++) sawmill.add(box(1.2, 0.16, 0.9, M.wood, -4.2 + i * 0.0, 0.1 + i * 0.16, 3.6));
}
// fumée
const smoke = [];
for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), M.smoke.clone()); m.userData.t = i / 26; scene.add(m); smoke.push(m); }
for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 6), M.smoke.clone()); m.userData.t = i / 6; m.userData.ex = true; scene.add(m); smoke.push(m); }

// ---------- Joana (modèle provisoire) ----------
const joana = new THREE.Group(); scene.add(joana);
const jParts = {};
{
  const legs = []; 
  for (const s of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(0, 0.55, s * 0.11); const m = box(0.14, 0.55, 0.14, M.pants, 0, -0.27, 0); l.add(m);
    const boot = box(0.24, 0.14, 0.16, M.leather, 0.04, -0.58, 0); l.add(boot); joana.add(l); legs.push(l);
  }
  jParts.legs = legs;
  const torso = box(0.34, 0.56, 0.5, M.leather, 0, 0.85, 0); joana.add(torso);
  torso.add(box(0.36, 0.1, 0.52, M.pants, 0, -0.27, 0));
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.06, 8, 16), M.scarf); scarf.rotation.x = Math.PI / 2; scarf.position.set(0, 0.32, 0); torso.add(scarf);
  const tail = box(0.05, 0.4, 0.12, M.scarf, -0.2, 0.1, -0.1); torso.add(tail); jParts.tail = tail;
  const arms = [];
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(0, 0.28, s * 0.3); a.add(box(0.12, 0.46, 0.12, M.leather, 0, -0.2, 0)); a.add(box(0.1, 0.1, 0.1, M.skin, 0, -0.46, 0)); torso.add(a); arms.push(a); }
  jParts.arms = arms;
  const head = new THREE.Group(); head.position.set(0, 0.52, 0); torso.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 16), M.skin); skull.castShadow = true; skull.position.y = 0.17; head.add(skull);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.215, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), M.hair); hair.position.y = 0.2; hair.rotation.z = 0.12; hair.castShadow = true; head.add(hair);
  const braid = new THREE.Group(); braid.position.set(-0.19, 0.2, 0); head.add(braid);
  for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.075 - i * 0.006, 10, 8), M.hair); b.position.set(-0.04 * i, -0.09 * i, 0); b.castShadow = true; braid.add(b); }
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 6, 24), M.leather); strap.rotation.x = Math.PI / 2; strap.position.y = 0.24; head.add(strap);
  for (const s of [-1, 1]) { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.05, 14), new THREE.MeshStandardMaterial({ color: 0x9ed7e0, roughness: 0.1, metalness: 0.4 })); gl.rotation.z = Math.PI / 2; gl.position.set(0.19, 0.31, s * 0.09); head.add(gl); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.018, 6, 14), M.darkMetal); ring.rotation.y = Math.PI / 2; ring.position.set(0.215, 0.31, s * 0.09); head.add(ring); }
  joana.traverse(o => { if (o.isMesh) o.castShadow = true; });
  joana.scale.setScalar(1.3); joana.position.set(-3.0, 0, 3.2); joana.rotation.y = 0;
}

// ---------- Hub au loin (rappel du lore) ----------
const hub = new THREE.Group(); hub.position.set(4, 0, -22); scene.add(hub);
{
  hub.add(box(7, 0.6, 7, M.rust, 0, 0.3, 0));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.8, 28, 16, 0, 6.283, 0, 1.6), M.darkMetal); dome.position.y = 1.3; dome.castShadow = true; hub.add(dome);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.14, 10, 40), M.hazard); ring.rotation.x = Math.PI / 2; ring.position.y = 1.45; hub.add(ring);
  for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; const leg = box(0.4, 2.6, 0.4, M.rust, Math.cos(a) * 3.3, 1.3, Math.sin(a) * 3.3); leg.rotation.z = Math.cos(a) * -0.22; leg.rotation.x = Math.sin(a) * 0.22; hub.add(leg); }
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9fe9ff })); eye.position.set(0, 2.9, 2.1); hub.add(eye);
  { const hl = new THREE.PointLight(0x7fdcff, 10, 14, 2); hl.position.set(0, 3.2, 3.2); hub.add(hl); }
  const antenna = cyl(0.05, 0.05, 2.2, M.steel, 6); antenna.position.set(0, 5.1, 0); hub.add(antenna);
}

// ---------- remplacer la scierie par un modèle glissé dans la fenêtre (.glb) ----------
// Convention des modèles : entrée des bûches côté -X (gauche), sortie des planches côté +X (droite), façade vers +Z.
let customSaw = null;
function placeGLB(buf, label) {
  new GLTFLoader().parse(buf, '', gltf => {
    if (customSaw) scene.remove(customSaw);
    const m = gltf.scene; m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material && o.material.map) o.material.map.anisotropy = 8; } });
    const holder = new THREE.Group(); holder.add(m);
    const b = new THREE.Box3().setFromObject(m), sz = b.getSize(new THREE.Vector3()), c = b.getCenter(new THREE.Vector3());
    const k = Math.min(7.0 / Math.max(sz.x, 1e-3), 6.0 / Math.max(sz.z, 1e-3));
    m.position.set(-c.x, -b.min.y, -c.z); holder.scale.setScalar(k);
    holder.position.copy(sawmill.position); holder.userData.rot = 0;
    scene.add(holder); customSaw = holder; sawmill.visible = false;
    hud.dataset.msg = `Modèle chargé : ${label} (R : tourner, Suppr : revenir à la scierie d'origine)`;
  }, err => { hud.dataset.msg = 'Fichier illisible : ' + (err.message || err); });
}
window.__placeGLB = placeGLB;
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (!f) return; f.arrayBuffer().then(b => placeGLB(b, f.name)); });
addEventListener('keydown', e => {
  if (e.code === 'KeyR' && customSaw) customSaw.rotation.y += Math.PI / 2;
  if ((e.code === 'Delete' || e.code === 'Backspace') && customSaw) { scene.remove(customSaw); customSaw = null; sawmill.visible = true; hud.dataset.msg = ''; }
});

// ---------- entrées ----------
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => { keys[e.code] = false; });
let zoom = qs.has('zoom') ? +qs.get('zoom') : 17;
addEventListener('wheel', e => { zoom = THREE.MathUtils.clamp(zoom * (1 + Math.sign(e.deltaY) * 0.08), 6, 40); }, { passive: true });
let camYaw = 0;
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---------- boucle ----------
const clock = new THREE.Clock();
const hv = harvester.userData;
let hTimer = 0, phase = 'idle', phaseT = 0, target = null;
let logTimer = 0, sawTimer = 0, pendingLogs = 0;
const hud = document.getElementById('hud');
let planksDelivered = 0, running = true;
let camTarget = new THREE.Vector3();
const speed = 4.2; let walkT = 0;
const test = qs.has('t'); let tfix = test ? +qs.get('t') : null;

function harvestAnim(dt) {
  const P = hv.parts, A = hv.armBase;
  phaseT += dt;
  const ease = x => x * x * (3 - 2 * x);
  if (phase === 'idle') {
    A.rotation.y = THREE.MathUtils.lerp(A.rotation.y, 0.0, dt * 2);
    P.boom.rotation.z = THREE.MathUtils.lerp(P.boom.rotation.z, 0.18, dt * 2); P.elbow.rotation.z = THREE.MathUtils.lerp(P.elbow.rotation.z, -0.35, dt * 2);
    if (phaseT > 1.0) { target = fellTrees.find(t => t.alive); if (target) { phase = 'reach'; phaseT = 0; } else { fellTrees.forEach(t => { t.alive = true; t.g.rotation.set(0, 0, 0); t.g.position.y = 0; t.g.visible = true; }); } }
  } else if (phase === 'reach') {
    const k = Math.min(phaseT / 1.6, 1), e = ease(k);
    const tx = target.g.position.x - (harvester.position.x + 0.8), tz = target.g.position.z - (harvester.position.z + 0.7);
    const want = Math.atan2(-tz, tx) - 0; // base du bras à l'origine tournée selon y
    A.rotation.y = THREE.MathUtils.lerp(A.rotation.y, want, e);
    P.boom.rotation.z = THREE.MathUtils.lerp(0.18, 0.05, e); P.elbow.rotation.z = THREE.MathUtils.lerp(-0.35, -0.05, e);
    if (k >= 1) { phase = 'cut'; phaseT = 0; }
  } else if (phase === 'cut') {
    hv.parts.chain.position.y = -0.24 + Math.sin(phaseT * 60) * 0.01; hv.parts.head.rotation.x = Math.sin(phaseT * 40) * 0.03;
    if (phaseT > 1.2) { phase = 'fall'; phaseT = 0; }
  } else if (phase === 'fall') {
    const k = Math.min(phaseT / 1.1, 1);
    const tx = target.g.position.x - harvester.position.x, tz = target.g.position.z - harvester.position.z;
    const dir = new THREE.Vector3(1, 0, 0.0); // tombe vers le tapis (+x)
    target.g.rotation.z = -k * k * 1.45; target.g.position.y = 0;
    if (k >= 1) { target.alive = false; target.g.visible = false; target.g.rotation.set(0, 0, 0); phase = 'lift'; phaseT = 0; spawnLog(); }
  } else if (phase === 'lift') {
    const k = Math.min(phaseT / 1.0, 1);
    P.boom.rotation.z = THREE.MathUtils.lerp(0.05, 0.28, ease(k)); P.elbow.rotation.z = THREE.MathUtils.lerp(-0.05, -0.5, ease(k)); P.head.rotation.x = 0;
    if (k >= 1) { phase = 'idle'; phaseT = 0; }
  }
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  // Joana
  let mx = 0, mz = 0;
  if (keys.KeyW || keys.KeyZ || keys.ArrowUp) mz -= 1; if (keys.KeyS || keys.ArrowDown) mz += 1;
  if (keys.KeyA || keys.KeyQ || keys.ArrowLeft) mx -= 1; if (keys.KeyD || keys.ArrowRight) mx += 1;
  const moving = mx || mz;
  if (moving) {
    const l = Math.hypot(mx, mz); mx /= l; mz /= l;
    const sp = speed * (keys.ShiftLeft ? 1.7 : 1);
    joana.position.x += mx * sp * dt; joana.position.z += mz * sp * dt;
    const want = Math.atan2(-mz, mx); let df = want - joana.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); joana.rotation.y += df * Math.min(1, dt * 12);
    walkT += dt * 9 * (keys.ShiftLeft ? 1.5 : 1);
  } else walkT *= 0.9;
  const sw = Math.sin(walkT) * (moving ? 0.7 : 0);
  jParts.legs[0].rotation.z = sw; jParts.legs[1].rotation.z = -sw;
  jParts.arms[0].rotation.z = -sw * 0.8; jParts.arms[1].rotation.z = sw * 0.8;
  joana.position.y = moving ? Math.abs(Math.sin(walkT)) * 0.05 : 0;
  jParts.tail.rotation.z = 0.2 + Math.sin(t * 6) * (moving ? 0.5 : 0.05);

  if (!test) harvestAnim(dt);
  // bûches sur tapis
  for (let i = logs.length - 1; i >= 0; i--) {
    const L = logs[i]; L.d += dt * 1.7;
    const { p, ang } = beltPos(Math.min(L.d, totalLen));
    L.g.position.set(p.x, 0.98, p.z); L.g.rotation.y = ang;
    if (L.d >= totalLen) { // avalée par la scierie
      scene.remove(L.g); logs.splice(i, 1); sawTimer = 2.4; pendingLogs++;
    }
  }
  if (sawmill.visible) sawBlade.rotation.z -= dt * (sawTimer > 0 ? 40 : 6);
  if (sawTimer > 0) { sawTimer -= dt; if (sawTimer <= 0 && pendingLogs > 0) { pendingLogs--; spawnPlankSet(); } }
  for (let i = planks.length - 1; i >= 0; i--) { const p = planks[i]; p.d += dt * 1.7; p.g.position.x = outBeltStart.x + p.d; if (outBeltStart.x + p.d > 12.4) { planksDelivered++; planks[i].g.visible = false; scene.remove(p.g); planks.splice(i, 1); } }
  // défilement du tapis
  for (const b of beltBelts) b.material.map.offset.x -= dt * 0.55 * 1.7 / 1.0 * 0.5;
  // fumée
  for (const s of smoke) {
    s.userData.t = (s.userData.t + dt * (s.userData.ex ? 0.35 : 0.14)) % 1; const k = s.userData.t;
    if (s.userData.ex) s.position.set(-10.2 - 1.1 * Math.cos(0) + 0.0, 3.3 + k * 2.2, -2.0 + 0.8 + Math.sin(k * 6) * 0.1);
    else s.position.set(4.2 - 1.6 + k * 3.2 + Math.sin(k * 7) * 0.3, 3.1 + 3.85 + k * 5.0, 1.0 - 1.2 + Math.cos(k * 5) * 0.3);
    s.scale.setScalar((s.userData.ex ? 0.4 : 0.6) + k * (s.userData.ex ? 1.6 : 3.2)); s.material.opacity = (1 - k) * (s.userData.ex ? 0.25 : 0.38) * Math.min(1, k * 6);
  }
  // caméra
  camTarget.lerp(new THREE.Vector3(joana.position.x, 0.5, joana.position.z), 1 - Math.pow(0.001, dt));
  if (qs.has('look')) { const [x, z] = qs.get('look').split(',').map(Number); camTarget.set(x, 0.5, z); }
  const tilt = qs.has('tilt') ? +qs.get('tilt') : 56 * Math.PI / 180;
  camera.position.set(camTarget.x, camTarget.y + Math.sin(tilt) * zoom, camTarget.z + Math.cos(tilt) * zoom);
  camera.lookAt(camTarget);
  sun.target.position.copy(camTarget); sun.position.set(camTarget.x - 18, 26, camTarget.z + 12);
  hud.textContent = `Planches livrées : ${planksDelivered}   ·   Îlusine PC ${VERSION}` + (hud.dataset.msg ? '   ·   ' + hud.dataset.msg : '');
  renderer.render(scene, camera);
  window.__frames = (window.__frames || 0) + 1;
  requestAnimationFrame(frame);
}
// pré-chauffe de la scène pour les captures : fait avancer la simulation
window.__warm = (sec) => { const n = Math.round(sec * 30); for (let i = 0; i < n; i++) { clock.getDelta; const dt = 1 / 30; harvestAnim(dt); for (const L of logs) L.d += dt * 1.7; } };
frame();
