import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { ARButton } from 'three/addons/webxr/ARButton.js';

const { clamp } = THREE.MathUtils;

/* ============================== CONFIG ============================== */
const AR_SCALE = 0.6;       // ring size when placed on a real floor/table in AR (1 = full 5.2 m ring)
const AR_DISTANCE = 2.3;    // metres between you and the ring centre in AR
const VR_RING_Z = -2.2;     // in VR the ring sits in front of you so you stand just inside the ropes
const RING_HALF = 2.6;      // half-size of the fighting canvas (metres)
const FLOOR_Y = 0.152;      // top surface of the canvas
const PLAYER_Z = 1.1;       // desktop stance
const AI_Z = -1.2;          // opponent start
const HIT_RANGE = 0.8;      // metres between glove and chest to count as a hit
const UP = new THREE.Vector3(0, 1, 0);

/* ============================== DATA ============================== */
// Fighters taken from the "Select your fighter" screen.
const FIGHTERS = [
  { id: 'malik', name: 'MALIK #01', team: 'red', cls: 'Brawler', stats: { power: 82, speed: 78, defense: 85, stamina: 80 },
    skin: 0x8d5a3b, hair: 0x140d0a, hairStyle: 'short', top: 0xc81d1d, shorts: 0x7a0f0f, gloves: 0xd21e1e, headband: 0xd21e1e },
  { id: 'dre', name: 'DRE #02', team: 'red', cls: 'Swarmer', stats: { power: 88, speed: 90, defense: 72, stamina: 85 },
    skin: 0x8d5a3b, hair: 0x120c09, hairStyle: 'braids', top: 0xb8201c, shorts: 0x2a0a0a, gloves: 0xe0281f, headband: null },
  { id: 'torres', name: 'TORRES #03', team: 'red', cls: 'Tank', stats: { power: 95, speed: 70, defense: 92, stamina: 88 },
    skin: 0xa86f4b, hair: 0x1a1310, hairStyle: 'short', top: 0xd42a1f, shorts: 0x3b0c0c, gloves: 0xd81f1f, headband: null },
  { id: 'cole', name: 'COLE #01', team: 'green', cls: 'Outboxer', stats: { power: 86, speed: 91, defense: 78, stamina: 82 },
    skin: 0xc68a5e, hair: 0x1d1510, hairStyle: 'short', top: 0x2f9e3a, shorts: 0x1f6b26, gloves: 0x3ee04a, headband: null },
  { id: 'jax', name: 'JAX #02', team: 'green', cls: 'Technician', stats: { power: 82, speed: 94, defense: 78, stamina: 86 },
    skin: 0xe0b890, hair: 0xd9b65a, hairStyle: 'blonde', top: 0x36b544, shorts: 0x2c8a36, gloves: 0x3ee04a, headband: 0xe8e8e8 },
  { id: 'ravi', name: 'RAVI #03', team: 'green', cls: 'Counter', stats: { power: 90, speed: 94, defense: 86, stamina: 86 },
    skin: 0x9a6a48, hair: 0x0e0a08, hairStyle: 'curly', top: 0x2a8a34, shorts: 0x1e5f24, gloves: 0x3ee04a, headband: null },
];

// Four levels, each with a different environment.
const LEVELS = [
  { name: 'Summer Beach Arena', env: 'summer', aiMul: 1.0, aiSpeed: 1.0 },
  { name: 'Desert Dune Arena', env: 'desert', aiMul: 1.15, aiSpeed: 1.1 },
  { name: 'Mountain Summit Ring', env: 'mountain', aiMul: 1.3, aiSpeed: 1.2 },
  { name: 'Winter Frost Arena', env: 'winter', aiMul: 1.45, aiSpeed: 1.35 },
];

const ENV = {
  summer: { top: 0x2b7fd6, horizon: 0xcdeeff, ground: 0x6aae4f, groundRough: 0.95, fog: null,
    hemi: [0xdff3ff, 0x4b7d33, 1.1], sun: [0xfff1d6, 3.0, [10, 16, 8]], sunDisc: true, weather: 'motes' },
  desert: { top: 0x4c9ae6, horizon: 0xffdca6, ground: 0xdcb575, groundRough: 1.0, fog: [0xf0d19a, 28, 150],
    hemi: [0xffe6bd, 0x8a6a3a, 1.0], sun: [0xffd9a0, 3.8, [12, 18, 6]], sunDisc: true, weather: 'dust' },
  mountain: { top: 0x3569b5, horizon: 0xdbe7f3, ground: 0x587a43, groundRough: 0.95, fog: [0xc3d6ea, 30, 170],
    hemi: [0xd3e6ff, 0x3c4d31, 1.0], sun: [0xfff4e6, 2.6, [-8, 20, 10]], sunDisc: false, weather: 'motes' },
  winter: { top: 0x6c9fd1, horizon: 0xeef6ff, ground: 0xf4f8ff, groundRough: 0.8, fog: [0xe6f1fc, 22, 130],
    hemi: [0xeaf4ff, 0x9fb6cc, 1.4], sun: [0xdfeeff, 2.0, [-10, 18, 6]], sunDisc: false, weather: 'snow' },
};

const WEATHER = {
  snow: { n: 700, size: 0.07, color: 0xffffff, fall: [0.6, 1.3], wind: 0.4 },
  dust: { n: 650, size: 0.045, color: 0xf0d6a0, fall: [0.05, 0.35], wind: 2.0 },
  motes: { n: 220, size: 0.035, color: 0xfff6d8, fall: [0.05, 0.2], wind: 0.1 },
};

/* ============================== RENDERER / SCENE ============================== */
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.xr.enabled = true;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;

const camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.05, 400);
camera.position.set(2.8, 2.3, 3.4);
scene.add(camera);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.2, 0);
controls.enableDamping = true;
controls.minDistance = 2;
controls.maxDistance = 14;
controls.update();

const envGroup = new THREE.Group();     // sky, ground, props (hidden in AR)
const ringGroup = new THREE.Group();    // everything you fight in (moved/placed in AR)
const arenaGroup = new THREE.Group();   // ring + HUD (static)
const lightGroup = new THREE.Group();   // lights for the ring
const weatherGroup = new THREE.Group(); // snow / dust / motes
scene.add(envGroup, ringGroup);
ringGroup.add(arenaGroup, lightGroup, weatherGroup);

/* ============================== GAME STATE ============================== */
const game = {
  started: false, phase: 'menu', level: 0, timer: 0, msg: '', msgT: 0,
  pHP: 100, pMax: 100, pCool: 0, ai: null, fighterIdx: 0,
  xrMode: null, placed: false, blockKey: false, blocking: false, alt: false, fade: 0,
};
let playerF = null;
let playerSpec = FIGHTERS[0];
let hitTestSource = null;

/* ============================== HELPERS ============================== */
const mat = (color, rough = 0.7) => new THREE.MeshStandardMaterial({ color, roughness: rough });
const _d = new THREE.Vector3();
const tA = new THREE.Vector3(), tB = new THREE.Vector3(), tC = new THREE.Vector3();

// Place a unit-height mesh so it spans from point a to point b.
function orient(m, a, b) {
  _d.subVectors(b, a);
  const len = Math.max(_d.length(), 1e-4);
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.scale.set(1, len, 1);
  m.quaternion.setFromUnitVectors(UP, _d.normalize());
}

function placeBetween(group, a, b, radius, material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, 12), material);
  m.castShadow = true;
  orient(m, a, b);
  group.add(m);
  return m;
}

function disposeChildren(group) {
  while (group.children.length) {
    const obj = group.children.pop();
    obj.traverse((n) => {
      if (n.geometry) n.geometry.dispose();
      if (n.material) (Array.isArray(n.material) ? n.material : [n.material]).forEach((m) => m.dispose());
    });
  }
}

function makeCanvasTexture(draw, w = 1024, h = 1024) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}

const noiseTex = makeCanvasTexture((g, w, h) => {
  const img = g.createImageData(w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 200 + Math.random() * 55;
    img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}, 256, 256);
noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping;
noiseTex.repeat.set(60, 60);

function faceTo(obj, target) {
  const dx = target.position.x - obj.position.x;
  const dz = target.position.z - obj.position.z;
  if (dx * dx + dz * dz > 1e-6) obj.rotation.y = Math.atan2(dx, dz);
}

function setMsg(text, time) { game.msg = text; game.msgT = time; }

/* ============================== RING ============================== */
function buildRing() {
  const ropeMats = [0xd42a2a, 0xf4f4f4, 0x2a64d6].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.4 }));
  const postMat = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.35, metalness: 0.2 });

  const apron = new THREE.Mesh(new THREE.BoxGeometry(2 * RING_HALF + 0.8, 0.15, 2 * RING_HALF + 0.8), mat(0x17191e, 0.7));
  apron.position.y = 0.075; apron.receiveShadow = true; apron.castShadow = true;
  arenaGroup.add(apron);

  const canvasTex = makeCanvasTexture((g, w, h) => {
    g.fillStyle = '#2a66cf'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 3;
    for (let i = 0; i <= w; i += 64) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); }
    for (let j = 0; j <= h; j += 64) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = 'bold 96px Arial';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('KNOCKOUT CLASH', w / 2, h / 2);
  });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * RING_HALF, 2 * RING_HALF),
    new THREE.MeshStandardMaterial({ map: canvasTex, roughness: 0.8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y + 0.001; floor.receiveShadow = true;
  arenaGroup.add(floor);

  const corners = [[-RING_HALF, -RING_HALF], [RING_HALF, -RING_HALF], [RING_HALF, RING_HALF], [-RING_HALF, RING_HALF]];
  const padColors = [0x2a64d6, 0x2fbf4a, 0x2a64d6, 0xd42a2a]; // corner 3 (-R,+R) is your red corner
  corners.forEach(([x, z], i) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 12), postMat);
    post.position.set(x, FLOOR_Y + 0.95, z); post.castShadow = true; arenaGroup.add(post);
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.7, 16), mat(padColors[i], 0.6));
    pad.position.set(x, FLOOR_Y + 0.6, z); pad.castShadow = true; arenaGroup.add(pad);
  });

  for (let s = 0; s < 4; s++) {
    const [ax, az] = corners[s];
    const [bx, bz] = corners[(s + 1) % 4];
    [0.7, 1.05, 1.4].forEach((h, i) => {
      placeBetween(arenaGroup,
        new THREE.Vector3(ax, FLOOR_Y + h, az),
        new THREE.Vector3(bx, FLOOR_Y + h, bz), 0.025, ropeMats[i]);
    });
  }
}

/* ============================== HUD (canvas on a plane above the far side) ============================== */
const hudCanvas = document.createElement('canvas');
hudCanvas.width = 1024; hudCanvas.height = 512;
const hctx = hudCanvas.getContext('2d');
const hudTex = new THREE.CanvasTexture(hudCanvas);
hudTex.colorSpace = THREE.SRGBColorSpace;
const hudMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.3),
  new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthWrite: false }));
hudMesh.position.set(0, 2.45, -2.1);
arenaGroup.add(hudMesh);

function bar(g, x, y, w, h, pct, color) {
  g.fillStyle = '#2a2f3a'; g.fillRect(x, y, w, h);
  g.fillStyle = color; g.fillRect(x, y, w * clamp(pct, 0, 1), h);
  g.strokeStyle = '#ffffff'; g.lineWidth = 3; g.strokeRect(x, y, w, h);
}

function drawHUD() {
  const g = hctx;
  g.clearRect(0, 0, 1024, 512);
  g.fillStyle = 'rgba(8,10,16,0.82)'; g.fillRect(10, 10, 1004, 492);
  g.textBaseline = 'middle';
  g.fillStyle = '#ffffff'; g.font = 'bold 40px Arial'; g.textAlign = 'center';
  g.fillText(LEVELS[game.level] ? LEVELS[game.level].name.toUpperCase() : '', 512, 52);
  g.font = 'bold 34px Arial';
  g.textAlign = 'left'; g.fillStyle = '#ff6b5e'; g.fillText(playerSpec.name, 40, 120);
  g.textAlign = 'right'; g.fillStyle = '#6dff72'; g.fillText(game.ai ? game.ai.spec.name : '', 984, 120);
  bar(g, 40, 150, 420, 34, game.pHP / game.pMax, '#ff4b3e');
  if (game.ai) bar(g, 564, 150, 420, 34, game.ai.hp / game.ai.max, '#4cff5c');
  const s = playerSpec.stats;
  g.font = '24px Arial'; g.fillStyle = '#c9d2e0'; g.textAlign = 'left';
  g.fillText(`PWR ${s.power}   SPD ${s.speed}   DEF ${s.defense}   STA ${s.stamina}`, 40, 220);
  if (game.msgT > 0) {
    g.textAlign = 'center'; g.font = 'bold 72px Arial'; g.fillStyle = '#ffd34d';
    g.fillText(game.msg, 512, 330);
  }
  hudTex.needsUpdate = true;
}

/* ============================== ENVIRONMENTS ============================== */
function buildSky(top, horizon) {
  const R = 150;
  const geo = new THREE.SphereGeometry(R, 32, 16);
  const pos = geo.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const cTop = new THREE.Color(top), cHor = new THREE.Color(horizon), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const t = THREE.MathUtils.smoothstep(pos.getY(i) / R, 0.0, 0.7);
    c.copy(cHor).lerp(cTop, t);
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false }));
}

function scatter(group, count, rMin, rMax, factory) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = rMin + Math.random() * (rMax - rMin);
    const o = factory();
    o.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
    o.rotation.y = Math.random() * Math.PI * 2;
    group.add(o);
  }
}

function makePine(snowy = false) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 1.2, 8), mat(0x5a3b22, 0.9));
  trunk.position.y = 0.6; trunk.castShadow = true; g.add(trunk);
  [[1.1, 2.0, 1.9], [0.85, 1.6, 2.9], [0.55, 1.2, 3.7]].forEach(([r, h, y]) => {
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 9), mat(snowy ? 0x1d4d36 : 0x1f5a2e, 0.85));
    c.position.y = y; c.castShadow = true; g.add(c);
    if (snowy) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.45, h * 0.35, 9), mat(0xffffff, 0.6));
      cap.position.y = y + h * 0.33; g.add(cap);
    }
  });
  g.scale.setScalar(0.9 + Math.random() * 0.6);
  return g;
}

function makePalm() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 3.4, 10), mat(0x8a6240, 0.9));
  trunk.position.set(0.15, 1.7, 0); trunk.rotation.z = -0.14; trunk.castShadow = true; g.add(trunk);
  const crown = new THREE.Group(); crown.position.set(0.3, 3.4, 0); g.add(crown);
  for (let k = 0; k < 7; k++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (k / 7) * Math.PI * 2;
    crown.add(pivot);
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.28, 2.0, 6), mat(0x2f8a3a, 0.6));
    leaf.geometry.translate(0, 1.0, 0);
    leaf.rotation.z = -(Math.PI / 2 - 0.45);
    leaf.castShadow = true;
    pivot.add(leaf);
  }
  g.scale.setScalar(0.9 + Math.random() * 0.5);
  return g;
}

function makeCactus() {
  const g = new THREE.Group();
  const green = mat(0x3f7d3a, 0.7);
  const main = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 2.4, 12), green);
  main.position.y = 1.2; main.castShadow = true; g.add(main);
  const armH = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.6, 10), green);
  armH.rotation.z = Math.PI / 2; armH.position.set(0.4, 1.0, 0); armH.castShadow = true; g.add(armH);
  const armV = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.8, 10), green);
  armV.position.set(0.7, 1.4, 0); armV.castShadow = true; g.add(armV);
  g.scale.setScalar(0.8 + Math.random() * 0.6);
  return g;
}

function makeDune() {
  const dune = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat(0xd6aa68, 1));
  dune.scale.set(8 + Math.random() * 6, 1.6, 5 + Math.random() * 3);
  dune.position.y = -0.4; dune.receiveShadow = true;
  const g = new THREE.Group(); g.add(dune);
  return g;
}

function makeMountain() {
  const g = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.ConeGeometry(14, 26, 7),
    new THREE.MeshStandardMaterial({ color: 0x6b7480, roughness: 0.95, flatShading: true }));
  rock.position.y = 13; rock.castShadow = true; g.add(rock);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(4.2, 8, 7),
    new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.6, flatShading: true }));
  snow.position.y = 22; g.add(snow);
  g.scale.setScalar(0.9 + Math.random() * 0.8);
  return g;
}

function makeDrift() {
  const d = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mat(0xffffff, 0.9));
  d.scale.set(2 + Math.random() * 2, 0.5, 1.5 + Math.random());
  d.position.y = 0.1; d.receiveShadow = true;
  const g = new THREE.Group(); g.add(d);
  return g;
}

function buildEnvironment(E, key) {
  disposeChildren(envGroup);
  scene.fog = E.fog ? new THREE.Fog(E.fog[0], E.fog[1], E.fog[2]) : null;
  envGroup.add(buildSky(E.top, E.horizon));

  const ground = new THREE.Mesh(new THREE.CircleGeometry(160, 64),
    new THREE.MeshStandardMaterial({ color: E.ground, roughness: E.groundRough, map: noiseTex }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  envGroup.add(ground);

  if (E.sunDisc) {
    const disc = new THREE.Mesh(new THREE.SphereGeometry(7, 24, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false }));
    disc.position.copy(new THREE.Vector3(...E.sun[2]).normalize().multiplyScalar(150));
    envGroup.add(disc);
  }

  if (key === 'summer') {
    scatter(envGroup, 24, 9, 30, makePalm);
  } else if (key === 'desert') {
    scatter(envGroup, 14, 28, 65, makeDune);
    scatter(envGroup, 22, 8, 30, makeCactus);
  } else if (key === 'mountain') {
    scatter(envGroup, 9, 60, 100, makeMountain);
    scatter(envGroup, 40, 10, 36, () => makePine(false));
  } else if (key === 'winter') {
    scatter(envGroup, 40, 10, 36, () => makePine(true));
    scatter(envGroup, 25, 8, 28, makeDrift);
  }
}

function buildLights(E) {
  disposeChildren(lightGroup);
  lightGroup.add(new THREE.HemisphereLight(E.hemi[0], E.hemi[1], E.hemi[2]));

  const sun = new THREE.DirectionalLight(E.sun[0], E.sun[1]);
  sun.position.set(...E.sun[2]);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.02;
  lightGroup.add(sun, sun.target);

  // Overhead arena spotlight over the ring.
  const spot = new THREE.SpotLight(0xffffff, 220, 40, Math.PI / 5, 0.6, 1.6);
  spot.position.set(0, 9, 0);
  spot.castShadow = true;
  spot.shadow.mapSize.set(1024, 1024);
  spot.shadow.bias = -0.0008;
  lightGroup.add(spot, spot.target);
}

function buildWeather(type) {
  disposeChildren(weatherGroup);
  const cfg = WEATHER[type];
  const pos = new Float32Array(cfg.n * 3);
  const vel = new Float32Array(cfg.n);
  for (let i = 0; i < cfg.n; i++) {
    pos[i * 3] = (Math.random() * 2 - 1) * 10;
    pos[i * 3 + 1] = Math.random() * 9;
    pos[i * 3 + 2] = (Math.random() * 2 - 1) * 10;
    vel[i] = cfg.fall[0] + Math.random() * (cfg.fall[1] - cfg.fall[0]);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    color: cfg.color, size: cfg.size, transparent: true, opacity: 0.9, depthWrite: false,
  }));
  pts.userData = { vel, wind: cfg.wind };
  weatherGroup.add(pts);
}

function updateWeather(dt, t) {
  for (const pts of weatherGroup.children) {
    const { vel, wind } = pts.userData;
    const arr = pts.geometry.attributes.position.array;
    for (let i = 0; i < vel.length; i++) {
      const k = i * 3;
      arr[k + 1] -= vel[i] * dt;
      arr[k] += (wind + Math.sin(t * 1.3 + i) * 0.25) * dt;
      if (arr[k + 1] < 0) arr[k + 1] = 9;
      if (arr[k] > 10) arr[k] = -10;
    }
    pts.geometry.attributes.position.needsUpdate = true;
  }
}

/* ============================== FIGHTERS ============================== */
const GUARD = { L: new THREE.Vector3(-0.1, 1.52, 0.33), R: new THREE.Vector3(0.12, 1.5, 0.32) };
const BLOCKV = { L: new THREE.Vector3(-0.06, 1.6, 0.2), R: new THREE.Vector3(0.08, 1.6, 0.18) };
const SHOULDER = { L: new THREE.Vector3(-0.25, 1.42, 0), R: new THREE.Vector3(0.25, 1.42, 0) };
const HIP = { L: new THREE.Vector3(-0.11, 0.92, 0), R: new THREE.Vector3(0.11, 0.92, 0) };
const ANKLE = { L: new THREE.Vector3(-0.12, 0.07, 0.2), R: new THREE.Vector3(0.12, 0.07, -0.16) };

// Built from primitives with PBR materials and shadows. Fighters face +Z locally.
function buildFighter(spec) {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const skin = mat(spec.skin, 0.5);
  const top = mat(spec.top, 0.7);
  const shorts = mat(spec.shorts, 0.7);
  const hair = mat(spec.hair, 0.85);
  const shoe = mat(0x111111, 0.5);
  const eye = mat(0x0b0b0b, 0.2);
  const gloveMat = new THREE.MeshPhysicalMaterial({ color: spec.gloves, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25 });
  const add = (geo, m, parent = root) => {
    const o = new THREE.Mesh(geo, m);
    o.castShadow = true; o.receiveShadow = true;
    parent.add(o);
    return o;
  };

  add(new THREE.CylinderGeometry(0.22, 0.24, 0.34, 20), shorts).position.set(0, 0.98, 0);
  const torso = add(new THREE.CapsuleGeometry(0.19, 0.42, 8, 20), top);
  torso.position.set(0, 1.36, 0);
  torso.scale.set(1.2, 1, 0.82);
  add(new THREE.CylinderGeometry(0.07, 0.08, 0.14, 12), skin).position.set(0, 1.58, 0);

  const head = new THREE.Group();
  head.position.set(0, 1.62, 0);
  root.add(head);
  const skull = add(new THREE.SphereGeometry(0.12, 28, 20), skin, head);
  skull.position.y = 0.11; skull.scale.set(0.92, 1.08, 0.98);
  for (const x of [-0.045, 0.045]) {
    const e = add(new THREE.SphereGeometry(0.012, 8, 6), eye, head);
    e.position.set(x, 0.13, 0.105);
  }
  const cap = add(new THREE.SphereGeometry(0.128, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, head);
  cap.position.y = 0.13;
  if (spec.hairStyle === 'braids') {
    for (const x of [-0.07, -0.025, 0.025, 0.07]) {
      const b = add(new THREE.CapsuleGeometry(0.02, 0.22, 4, 8), hair, head);
      b.position.set(x, -0.02, -0.1);
    }
  }
  if (spec.hairStyle === 'curly') {
    for (let i = 0; i < 16; i++) {
      const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.5;
      const c = add(new THREE.SphereGeometry(0.04, 10, 8), hair, head);
      c.position.set(Math.sin(ph) * Math.cos(th) * 0.125, 0.13 + Math.cos(ph) * 0.125, Math.sin(ph) * Math.sin(th) * 0.125);
    }
  }
  if (spec.headband) {
    const hbMat = mat(spec.headband, 0.5);
    hbMat.side = THREE.DoubleSide;
    const hb = add(new THREE.CylinderGeometry(0.124, 0.124, 0.035, 24, 1, true), hbMat, head);
    hb.position.y = 0.1;
  }

  const parts = {
    upL: add(new THREE.CylinderGeometry(0.055, 0.048, 1, 12), skin),
    foL: add(new THREE.CylinderGeometry(0.046, 0.04, 1, 12), skin),
    upR: add(new THREE.CylinderGeometry(0.055, 0.048, 1, 12), skin),
    foR: add(new THREE.CylinderGeometry(0.046, 0.04, 1, 12), skin),
    thL: add(new THREE.CylinderGeometry(0.085, 0.07, 1, 12), skin),
    shL: add(new THREE.CylinderGeometry(0.068, 0.055, 1, 12), skin),
    thR: add(new THREE.CylinderGeometry(0.085, 0.07, 1, 12), skin),
    shR: add(new THREE.CylinderGeometry(0.068, 0.055, 1, 12), skin),
    footL: add(new THREE.BoxGeometry(0.12, 0.08, 0.26), shoe),
    footR: add(new THREE.BoxGeometry(0.12, 0.08, 0.26), shoe),
  };
  const gloves = {
    L: add(new THREE.SphereGeometry(0.11, 22, 16), gloveMat),
    R: add(new THREE.SphereGeometry(0.11, 22, 16), gloveMat),
  };
  gloves.L.scale.set(1, 1.05, 1.25);
  gloves.R.scale.set(1, 1.05, 1.25);

  return {
    root, head, parts, gloves, spec,
    attack: null, hurt: 0, block: false, blockT: 0,
    knock: 0, knockTarget: 0, seed: Math.random() * 10,
  };
}

function poseFighter(f, dt, t) {
  f.hurt = Math.max(0, f.hurt - dt * 2.5);
  if (f.blockT > 0) f.blockT -= dt;
  f.knock += (f.knockTarget - f.knock) * Math.min(1, dt * 3);
  f.root.position.y = FLOOR_Y + f.knock * 0.12;
  f.root.rotation.x = -f.knock * Math.PI / 2;
  f.head.rotation.x = -0.35 * f.hurt;

  const guardUp = f.block || f.blockT > 0;
  for (const s of ['L', 'R']) {
    const glove = f.gloves[s];
    glove.position.copy(guardUp ? BLOCKV[s] : GUARD[s]);
    if (f.attack && f.attack.glove === s) {
      const k = Math.sin(Math.PI * Math.min(f.attack.t, 1));
      glove.position.lerp(f.attack.ext, k);
    }
    glove.position.y += Math.sin(t * 3 + f.seed) * 0.012;

    const sh = SHOULDER[s];
    const elbow = new THREE.Vector3().lerpVectors(sh, glove.position, 0.5);
    elbow.x += (s === 'L' ? -1 : 1) * 0.08;
    elbow.y -= 0.16;
    orient(f.parts[s === 'L' ? 'upL' : 'upR'], sh, elbow);
    orient(f.parts[s === 'L' ? 'foL' : 'foR'], elbow, glove.position);
  }

  for (const s of ['L', 'R']) {
    const hip = HIP[s], ank = ANKLE[s];
    const knee = new THREE.Vector3().lerpVectors(hip, ank, 0.5);
    knee.z += 0.08;
    orient(f.parts[s === 'L' ? 'thL' : 'thR'], hip, knee);
    orient(f.parts[s === 'L' ? 'shL' : 'shR'], knee, ank);
    f.parts[s === 'L' ? 'footL' : 'footR'].position.set(ank.x, ank.y - 0.02, ank.z + 0.04);
  }
}

function makeGlove(color) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 16),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25 }));
  m.scale.set(1, 1, 1.2);
  m.position.z = -0.06;
  m.castShadow = true;
  return m;
}

function launchAttack(f, glove, kind, ext) {
  f.attack = { glove, kind, t: 0, dur: kind === 'cross' ? 0.3 : 0.2, hit: false, ext };
}

/* ============================== COMBAT ============================== */
function aiChestWorld(out) {
  game.ai.f.root.getWorldPosition(out);
  out.y += 1.2 * ringGroup.scale.x;
  return out;
}

function playerChestWorld(out) {
  if (game.xrMode) {
    camera.getWorldPosition(out);
    out.y -= 0.45;
  } else {
    playerF.root.getWorldPosition(out);
    out.y += 1.2 * ringGroup.scale.x;
  }
  return out;
}

function damageAI(kind, strength) {
  const ai = game.ai;
  if (!ai || ai.hp <= 0) return;
  let dmg = (6 + playerSpec.stats.power * 0.06) * (kind === 'cross' ? 1.35 : 1) * strength;
  const blocked = Math.random() < ai.blockChance;
  if (blocked) { dmg *= 0.4; ai.f.blockT = 0.45; }
  ai.hp = Math.max(0, ai.hp - dmg);
  ai.f.hurt = 1;
  if (ai.hp <= 0) { koAI(); return; }
  setMsg(blocked ? 'BLOCKED' : (kind === 'cross' ? 'CROSS!' : 'JAB!'), 0.7);
}

function damagePlayer(kind) {
  const ai = game.ai;
  let dmg = (4 + ai.spec.stats.power * 0.035) * ai.mul * (kind === 'cross' ? 1.3 : 1)
    * (1 - playerSpec.stats.defense * 0.002);
  if (game.blocking) dmg *= 0.25;
  game.pHP = Math.max(0, game.pHP - dmg);
  playerF.hurt = 1;
  if (game.pHP <= 0) {
    game.phase = 'lost';
    game.timer = 3.5;
    playerF.knockTarget = 1;
    setMsg('DOWN!', 3.5);
    return;
  }
  setMsg(game.blocking ? 'BLOCKED!' : 'OUCH!', 0.6);
}

function koAI() {
  game.phase = 'ko';
  game.timer = 3.8;
  game.ai.f.knockTarget = 1;
  game.ai.f.attack = null;
  game.ai.cool = 1e9;
  setMsg('KNOCKOUT!', 3.8);
}

function resolveHit(f) {
  const glove = f.gloves[f.attack.glove];
  glove.getWorldPosition(tA);
  if (game.phase !== 'fight') return;
  if (f === playerF) {
    if (!game.ai || game.ai.hp <= 0) return;
    aiChestWorld(tB);
    if (tA.distanceTo(tB) < HIT_RANGE) damageAI(f.attack.kind, 1);
  } else {
    playerChestWorld(tB);
    if (tA.distanceTo(tB) < HIT_RANGE && Math.random() > 0.2) damagePlayer(f.attack.kind);
  }
}

function desktopPunch(side) {
  if (game.xrMode || game.phase !== 'fight' || playerF.attack || game.pCool > 0) return;
  const kind = side === 'L' ? 'jab' : 'cross';
  launchAttack(playerF, side, kind,
    side === 'L' ? new THREE.Vector3(-0.1, 1.5, 1.05) : new THREE.Vector3(0.12, 1.5, 1.1));
  game.pCool = 0.35 * (85 / playerSpec.stats.speed);
}

function xrIsBlocking() {
  const hands = controllers.filter((c) => c.connected);
  if (hands.length < 2) return false;
  camera.getWorldPosition(tA);
  return hands.every((c) => {
    c.obj.getWorldPosition(tB);
    return tB.distanceTo(tA) < 0.42;
  });
}

function xrPunchCheck(dt) {
  for (const c of controllers) {
    if (!c.connected) continue;
    c.obj.getWorldPosition(c.pos);
    if (!c.hasPrev) { c.prev.copy(c.pos); c.hasPrev = true; continue; }
    c.vel.subVectors(c.pos, c.prev).divideScalar(Math.max(dt, 1e-3));
    c.prev.copy(c.pos);
    c.cool = Math.max(0, c.cool - dt);
    if (c.cool > 0) continue;
    aiChestWorld(tB);
    tC.subVectors(tB, c.pos);
    const dist = tC.length();
    if (dist > HIT_RANGE) continue;
    tC.divideScalar(Math.max(dist, 1e-4));
    const approach = c.vel.dot(tC);
    if (approach > 0.9) {
      damageAI(approach > 2.2 ? 'cross' : 'jab', clamp(approach / 2.2, 0.5, 1.4));
      c.cool = 0.35;
      c.gamepad?.hapticActuators?.[0]?.pulse?.(0.6, 80);
    }
  }
}

/* ============================== FLOW ============================== */
function spawnAI(idx) {
  const L = LEVELS[idx];
  const pool = FIGHTERS.filter((f) => f.team !== playerSpec.team);
  const spec = pool[idx % pool.length];
  if (game.ai) ringGroup.remove(game.ai.f.root);
  const f = buildFighter(spec);
  f.root.position.set(0, FLOOR_Y, AI_Z);
  ringGroup.add(f.root);
  const max = Math.round(90 * L.aiMul + spec.stats.stamina * 0.2);
  game.ai = {
    f, spec, hp: max, max,
    cool: 1.6,
    interval: 1.7 / (L.aiSpeed * spec.stats.speed / 85),
    speed: 1.2 * L.aiSpeed * spec.stats.speed / 85,
    mul: L.aiMul,
    blockChance: 0.12 + 0.05 * L.aiMul,
  };
}

function buildPlayer(spec) {
  if (playerF) ringGroup.remove(playerF.root);
  playerSpec = spec;
  playerF = buildFighter(spec);
  playerF.root.position.set(0, FLOOR_Y, PLAYER_Z);
  playerF.root.visible = !game.xrMode;
  ringGroup.add(playerF.root);
  game.pMax = Math.round(100 + spec.stats.stamina * 0.2);
  game.pHP = game.pMax;
  controllers.forEach((c) => { c.grip.clear(); c.grip.add(makeGlove(spec.gloves)); });
}

function startLevel(idx) {
  game.level = idx;
  const L = LEVELS[idx];
  const E = ENV[L.env];
  buildEnvironment(E, L.env);
  buildLights(E);
  buildWeather(E.weather);
  if (game.xrMode === 'ar') scene.fog = null;
  spawnAI(idx);
  game.pHP = game.pMax;
  game.blockKey = false;
  playerF.attack = null;
  playerF.knockTarget = 0;
  playerF.knock = 0;
  game.phase = 'intro';
  game.timer = 2.4;
  setMsg(`ROUND ${idx + 1} - ${L.name.toUpperCase()}`, 2.4);
  game.fade = 1;
}

function startGame() {
  game.started = true;
  buildPlayer(FIGHTERS[game.fighterIdx]);
  startLevel(0);
}

function fightStep(dt) {
  const ai = game.ai;
  if (ai && ai.hp > 0) {
    const p = playerF.root.position, a = ai.f.root.position;
    const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz);
    faceTo(ai.f.root, playerF.root);
    if (d > 0.95) {
      const step = Math.min(d - 0.95, ai.speed * dt);
      a.x += (dx / d) * step;
      a.z += (dz / d) * step;
    }
    a.x = clamp(a.x, -2.3, 2.3);
    a.z = clamp(a.z, -2.3, 2.3);

    ai.cool -= dt;
    if (ai.cool <= 0 && d < 1.4 && !ai.f.attack) {
      ai.cool = ai.interval * (0.8 + Math.random() * 0.5);
      const glove = Math.random() < 0.5 ? 'L' : 'R';
      launchAttack(ai.f, glove, glove === 'L' ? 'jab' : 'cross',
        new THREE.Vector3(glove === 'L' ? -0.1 : 0.12, 1.45, clamp(d, 0.6, 1.1)));
    }
  }
  if (game.xrMode && ai && ai.hp > 0) xrPunchCheck(dt);
}

function updateGame(dt) {
  if (!game.started || !playerF) return;
  if (game.xrMode === 'ar' && !game.placed) return;
  ringGroup.updateMatrixWorld(true);
  game.msgT -= dt;

  // In XR your body follows the headset, kept inside the ring.
  if (game.xrMode) {
    camera.getWorldPosition(tA);
    ringGroup.worldToLocal(tA);
    playerF.root.position.x = clamp(tA.x, -2.35, 2.35);
    playerF.root.position.z = clamp(tA.z, -2.35, 2.35);
  }
  if (game.ai) faceTo(playerF.root, game.ai.f.root);

  game.blocking = game.xrMode ? xrIsBlocking() : game.blockKey;
  playerF.block = game.blocking;
  game.pCool = Math.max(0, game.pCool - dt);

  switch (game.phase) {
    case 'intro':
      game.timer -= dt;
      if (game.timer <= 0) { game.phase = 'fight'; setMsg('FIGHT!', 1.2); }
      break;
    case 'ko':
      game.timer -= dt;
      if (game.timer <= 0) {
        if (game.level < LEVELS.length - 1) startLevel(game.level + 1);
        else { game.phase = 'champ'; setMsg('CHAMPION!', 1e9); }
      }
      break;
    case 'lost':
      game.timer -= dt;
      if (game.timer <= 0) startLevel(game.level);
      break;
    case 'fight':
      fightStep(dt);
      break;
  }

  for (const f of [playerF, game.ai && game.ai.f]) {
    if (!f || !f.attack) continue;
    const a = f.attack;
    a.t += dt / a.dur;
    if (!a.hit && a.t >= 0.5) { a.hit = true; resolveHit(f); }
    if (a.t >= 1) f.attack = null;
  }
}

/* ============================== XR: controllers, AR placement ============================== */
const controllers = [0, 1].map((i) => {
  const obj = renderer.xr.getController(i);
  const grip = renderer.xr.getControllerGrip(i);
  scene.add(obj, grip);
  const c = {
    obj, grip, connected: false, gamepad: null, hasPrev: false,
    prev: new THREE.Vector3(), pos: new THREE.Vector3(), vel: new THREE.Vector3(), cool: 0,
  };
  obj.addEventListener('connected', (e) => { c.connected = true; c.gamepad = e.data.gamepad || null; c.hasPrev = false; });
  obj.addEventListener('disconnected', () => { c.connected = false; c.gamepad = null; });
  obj.addEventListener('select', () => { if (game.xrMode === 'ar') placeArena(); });
  return c;
});

const reticle = new THREE.Mesh(
  new THREE.RingGeometry(0.15, 0.2, 40).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x7dff6a, side: THREE.DoubleSide }),
);
reticle.visible = false;
scene.add(reticle);

async function startHitTest(session) {
  const viewer = await session.requestReferenceSpace('viewer');
  hitTestSource = await session.requestHitTestSource({ space: viewer });
}

function updateReticle(frame) {
  const refSpace = renderer.xr.getReferenceSpace();
  const hits = frame.getHitTestResults(hitTestSource);
  const pose = hits.length ? hits[0].getPose(refSpace) : null;
  if (!pose) { reticle.visible = false; return; }
  reticle.visible = true;
  reticle.position.set(pose.transform.position.x, pose.transform.position.y, pose.transform.position.z);
  reticle.quaternion.set(pose.transform.orientation.x, pose.transform.orientation.y,
    pose.transform.orientation.z, pose.transform.orientation.w);
}

function placeArena() {
  if (game.placed || !reticle.visible) return;
  game.placed = true;
  reticle.visible = false;
  const cam = camera.getWorldPosition(tA);
  const away = tB.set(reticle.position.x - cam.x, 0, reticle.position.z - cam.z);
  if (away.lengthSq() < 1e-4) away.set(0, 0, -1);
  away.normalize();
  ringGroup.position.set(cam.x + away.x * AR_DISTANCE, reticle.position.y, cam.z + away.z * AR_DISTANCE);
  ringGroup.rotation.set(0, Math.atan2(-away.x, -away.z), 0);
  ringGroup.scale.setScalar(AR_SCALE);
  ringGroup.visible = true;
}

renderer.xr.addEventListener('sessionstart', () => {
  const session = renderer.xr.getSession();
  game.xrMode = session.environmentBlendMode === 'opaque' ? 'vr' : 'ar';
  menuEl.classList.add('hidden');
  controls.enabled = false;
  if (game.xrMode === 'vr') {
    game.placed = true;
    ringGroup.visible = true;
    ringGroup.position.set(0, 0, VR_RING_Z);
    ringGroup.rotation.set(0, 0, 0);
    ringGroup.scale.setScalar(1);
    envGroup.visible = true;
  } else {
    game.placed = false;
    envGroup.visible = false;
    ringGroup.visible = false;
    scene.background = null;
    startHitTest(session).catch((err) => console.error(err));
  }
  startGame();
});

renderer.xr.addEventListener('sessionend', () => {
  game.xrMode = null;
  game.placed = false;
  game.started = false;
  if (hitTestSource) hitTestSource.cancel?.();
  hitTestSource = null;
  reticle.visible = false;
  ringGroup.position.set(0, 0, 0);
  ringGroup.rotation.set(0, 0, 0);
  ringGroup.scale.setScalar(1);
  ringGroup.visible = true;
  envGroup.visible = true;
  controls.enabled = true;
  menuEl.classList.remove('hidden');
});

/* ============================== DESKTOP INPUT ============================== */
window.addEventListener('keydown', (e) => {
  if (e.repeat || game.xrMode || !game.started) return;
  if (e.code === 'KeyJ') desktopPunch('L');
  else if (e.code === 'KeyK') desktopPunch('R');
  else if (e.code === 'Space') { e.preventDefault(); desktopPunch(game.alt ? 'R' : 'L'); game.alt = !game.alt; }
  else if (e.code === 'KeyS') game.blockKey = true;
});
window.addEventListener('keyup', (e) => { if (e.code === 'KeyS') game.blockKey = false; });

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* ============================== MENU ============================== */
const menuEl = document.getElementById('menu');
const cardsEl = document.getElementById('fighters');
const fadeEl = document.getElementById('fade');
const cards = FIGHTERS.map((f, i) => {
  const el = document.createElement('button');
  el.className = `card ${f.team}`;
  el.innerHTML = `<strong>${f.name}</strong>` +
    `<span>${f.cls} - ${f.team === 'red' ? 'Red team' : 'Green team'}</span>` +
    `<small>PWR ${f.stats.power} - SPD ${f.stats.speed}<br>DEF ${f.stats.defense} - STA ${f.stats.stamina}</small>`;
  el.onclick = () => { game.fighterIdx = i; refreshCards(); };
  cardsEl.appendChild(el);
  return el;
});
function refreshCards() { cards.forEach((c, i) => c.classList.toggle('sel', i === game.fighterIdx)); }
refreshCards();

document.getElementById('playBtn').onclick = () => {
  menuEl.classList.add('hidden');
  startGame();
};

document.body.appendChild(VRButton.createButton(renderer, { optionalFeatures: ['local-floor', 'bounded-floor'] }));
document.body.appendChild(ARButton.createButton(renderer, { requiredFeatures: ['hit-test'], optionalFeatures: ['local-floor'] }));

/* ============================== LOOP ============================== */
const clock = new THREE.Clock();
let hudT = 0;

function animate(time, frame) {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  if (game.xrMode === 'ar' && frame && hitTestSource && !game.placed) updateReticle(frame);

  updateGame(dt);
  if (playerF) poseFighter(playerF, dt, t);
  if (game.ai) poseFighter(game.ai.f, dt, t);
  updateWeather(dt, t);

  hudT -= dt;
  if (hudT <= 0) { hudT = 0.1; drawHUD(); }

  if (!game.xrMode) controls.update();
  if (game.fade > 0) {
    fadeEl.style.opacity = game.fade.toFixed(2);
    game.fade = Math.max(0, game.fade - dt * 0.9);
  }
  renderer.render(scene, camera);
}

/* ============================== INITIAL SCENE (preview before play) ============================== */
buildRing();
buildEnvironment(ENV.summer, 'summer');
buildLights(ENV.summer);
buildWeather(ENV.summer.weather);
drawHUD();
renderer.setAnimationLoop(animate);
