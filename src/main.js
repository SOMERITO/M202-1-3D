import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const STORAGE_KEY = 'b202-gemelo-digital-v03';
const root = document.getElementById('three-root');
const loadingCover = document.getElementById('loading-cover');
const toastEl = document.getElementById('toast');
const detailEmpty = document.getElementById('empty-detail');
const detailContent = document.getElementById('detail-content');
const compartmentList = document.getElementById('compartment-list');
const inventoryList = document.getElementById('inventory-list');
const noItems = document.getElementById('no-items');
const itemInput = document.getElementById('item-input');
const notesInput = document.getElementById('notes-input');
const itemCount = document.getElementById('item-count');
const saveStatus = document.getElementById('save-status');

// Distribución real de los 9 accesos de la unidad M202-1 (Spartan Metro Star / Legend Series)
const compartmentMeta = [
  { id: 'LC', side: 'Conductor', type: 'hinged-cab', x: 1.18, y: 1.38, z: -1.225, width: 0.42, height: 0.60, label: 'Cabina inferior izq. (11)' },
  { id: 'L1', side: 'Conductor', type: 'rollup', x: -2.55, y: 2.49, z: -1.36, width: 1.90, height: 1.46, shelves: [1.94, 2.50], label: 'Central sobre rueda izq.' },
  { id: 'L2', side: 'Conductor', type: 'rollup', x: -4.46, y: 2.18, z: -1.36, width: 1.72, height: 2.08, shelves: [1.30, 1.88, 2.48], hasLowStripe: true, hasBearEmblem: true, label: 'Posterior profundo izq.' },
  { id: 'RC', side: 'Acompañante', type: 'hinged-cab', x: 1.18, y: 1.38, z: 1.225, width: 0.42, height: 0.60, label: 'Cabina inferior der. (11)' },
  { id: 'R1', side: 'Acompañante', type: 'rollup', x: -2.55, y: 2.49, z: 1.36, width: 1.90, height: 1.46, shelves: [1.94, 2.50], label: 'Central sobre rueda der.' },
  { id: 'R2', side: 'Acompañante', type: 'rollup', x: -4.46, y: 2.18, z: 1.36, width: 1.72, height: 2.08, shelves: [1.30, 1.88, 2.48], hasLowStripe: true, hasBearEmblem: true, label: 'Posterior profundo der.' },
  { id: 'B1', side: 'Posterior', type: 'rollup-rear', x: -5.54, y: 1.60, z: 0, width: 1.04, height: 1.08, shelves: [1.22, 1.64], label: 'Persiana central 202' },
  { id: 'BL', side: 'Posterior', type: 'hinged-rear', x: -5.54, y: 2.40, z: -0.74, width: 0.36, height: 0.98, shelves: [2.04, 2.48], label: 'Gabinete diamantado izq.' },
  { id: 'BR', side: 'Posterior', type: 'hinged-rear', x: -5.54, y: 2.40, z: 0.74, width: 0.36, height: 0.98, shelves: [2.04, 2.48], label: 'Gabinete diamantado der.' }
];

function freshData() {
  const compartments = {};
  compartmentMeta.forEach(({ id, side, label }) => {
    compartments[id] = { id, side, label, items: [], notes: '' };
  });
  return {
    version: 3.2,
    unit: {
      code: 'M202-1 (B-202)',
      plate: 'EUD-536',
      company: 'Compañía de Bomberos Jesús María N.º 202',
      chassis: 'Spartan Metro Star LFD 4x2',
      brand: 'Carrocería Legend Series'
    },
    compartments
  };
}

let data = freshData();
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    if (parsed?.compartments) {
      const base = freshData();
      data = { ...base, ...parsed, compartments: { ...base.compartments, ...parsed.compartments } };
      compartmentMeta.forEach(({ id, side, label }) => {
        if (!data.compartments[id]) data.compartments[id] = { id, side, label, items: [], notes: '' };
      });
    }
  }
} catch (error) {
  console.warn('No se pudo leer el guardado local', error);
}

let selectedId = null;
let labelsVisible = true;
let toastTimer;

function notify(message) {
  toastEl.textContent = message;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2300);
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    saveStatus.textContent = 'Guardado local';
    saveStatus.parentElement.querySelector('i').style.background = 'var(--green)';
  } catch (error) {
    saveStatus.textContent = 'Almacenamiento lleno';
    saveStatus.parentElement.querySelector('i').style.background = 'var(--amber)';
    notify('No se pudo guardar. Exporta una copia JSON.');
  }
}

function setSavePending() {
  saveStatus.textContent = 'Guardando…';
  saveStatus.parentElement.querySelector('i').style.background = 'var(--amber)';
}

// -----------------------------------------------------------------------------
// Escena Three.js. Ejes: Frente = +X, Atrás = -X, Arriba = +Y, Conductor = -Z.
// -----------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#17232b');
scene.fog = new THREE.Fog('#17232b', 22, 54);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 130);
camera.position.set(10.8, 5.0, -12.6);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
root.appendChild(renderer.domElement);

const MAX_ANISO = Math.min(renderer.capabilities.getMaxAnisotropy() || 4, 8);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 3.2;
controls.maxDistance = 26;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(-0.35, 1.85, 0);
controls.update();

const pmrem = new THREE.PMREMGenerator(renderer);
const studio = new RoomEnvironment();
scene.environment = pmrem.fromScene(studio).texture;
studio.dispose();
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xeaf2f7, 0x333c44, 1.15));
const keyLight = new THREE.DirectionalLight(0xfff1de, 3.3);
keyLight.position.set(7, 13, 8);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(3072, 3072);
keyLight.shadow.camera.left = -12;
keyLight.shadow.camera.right = 12;
keyLight.shadow.camera.top = 10;
keyLight.shadow.camera.bottom = -10;
keyLight.shadow.bias = -0.00018;
keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0xa4cce8, 1.7);
rimLight.position.set(-8, 6, -8);
scene.add(rimLight);

const rearFill = new THREE.DirectionalLight(0xf5f8fa, 1.25);
rearFill.position.set(-10, 4.5, 2.5);
scene.add(rearFill);

const frontFill = new THREE.DirectionalLight(0xffffff, 1.3);
frontFill.position.set(9, 4, -3);
scene.add(frontFill);

const underFill = new THREE.DirectionalLight(0x8296a2, 0.5);
underFill.position.set(0, -2, 2);
scene.add(underFill);

// Piso alineado a la base real de los neumáticos (WHEEL_Y = 0.72, radio exterior + tacos = 0.70 => y = 0.02)
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: '#202a31', roughness: 0.84, metalness: 0.14 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = 0.02;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(60, 60, '#596a74', '#39464e');
grid.position.y = 0.026;
grid.material.transparent = true;
grid.material.opacity = 0.08;
scene.add(grid);

// Materiales PBR
const mat = (color, roughness = 0.62, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const red = new THREE.MeshPhysicalMaterial({ color: '#bf101e', roughness: 0.23, metalness: 0.20, clearcoat: 0.74, clearcoatRoughness: 0.16, envMapIntensity: 1.25 });
const redLight = new THREE.MeshPhysicalMaterial({ color: '#d41c29', roughness: 0.26, metalness: 0.15, clearcoat: 0.62, clearcoatRoughness: 0.19, envMapIntensity: 1.1 });
const redDark = new THREE.MeshPhysicalMaterial({ color: '#7c111a', roughness: 0.30, metalness: 0.24, clearcoat: 0.38, clearcoatRoughness: 0.22, envMapIntensity: 1.0 });
const burgundy = mat('#7c1e26', 0.86, 0.03);
const black = mat('#11171b', 0.54, 0.12);
const interiorMat = mat('#1d2429', 0.74, 0.18);
const rubber = mat('#0d1012', 0.92, 0.03);
const steel = new THREE.MeshPhysicalMaterial({ color: '#bac4ca', roughness: 0.16, metalness: 0.94, clearcoat: 0.28, clearcoatRoughness: 0.10, envMapIntensity: 1.45 });
const aluminum = new THREE.MeshPhysicalMaterial({ color: '#d9dfdf', roughness: 0.22, metalness: 0.90, clearcoat: 0.18, clearcoatRoughness: 0.14, envMapIntensity: 1.3 });
const darkMetal = mat('#303a40', 0.42, 0.70);
const white = mat('#f2f0e8', 0.30, 0.16);
const whiteDouble = new THREE.MeshStandardMaterial({ color: '#f0eee6', roughness: 0.32, metalness: 0.14, side: THREE.DoubleSide });
const safetyYellow = mat('#f2d429', 0.42, 0.10);
const coneOrange = mat('#ef5f1a', 0.42, 0.04);
const gold = new THREE.MeshStandardMaterial({ color: '#e6be56', roughness: 0.28, metalness: 0.54, envMapIntensity: 1.15 });
const glass = new THREE.MeshPhysicalMaterial({ color: '#102630', roughness: 0.09, metalness: 0.05, transparent: true, opacity: 0.86, transmission: 0.12, thickness: 0.08, ior: 1.48, side: THREE.DoubleSide, envMapIntensity: 1.25 });
const clearDome = new THREE.MeshPhysicalMaterial({ color: '#dce8ed', roughness: 0.10, metalness: 0.05, transparent: true, opacity: 0.44, transmission: 0.45, thickness: 0.08, ior: 1.49, side: THREE.DoubleSide, envMapIntensity: 1.4 });
const lightWhite = new THREE.MeshStandardMaterial({ color: '#f4f9f9', emissive: '#cde5f2', emissiveIntensity: 0.5, roughness: 0.18, metalness: 0.08 });
const lightAmber = new THREE.MeshStandardMaterial({ color: '#ffb32e', emissive: '#ff8c18', emissiveIntensity: 1.05, roughness: 0.20 });
const lightRed = new THREE.MeshStandardMaterial({ color: '#ed303a', emissive: '#ca1c2a', emissiveIntensity: 0.95, roughness: 0.18 });
const lightBlue = new THREE.MeshStandardMaterial({ color: '#2b9be3', emissive: '#1d7ac2', emissiveIntensity: 0.75, roughness: 0.22 });
const greenTag = mat('#19754c', 0.40, 0.08);
const redSling = mat('#9e1b24', 0.85, 0.04);

const labels = new THREE.Group();
scene.add(labels);
const labelEntries = [];

// Helpers geométricos
function box(parent, name, size, position, material, cast = true, receive = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function cylinder(parent, name, rTop, rBottom, height, position, material, rotation = [0, 0, 0], segments = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, height, segments), material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function roundedBox(parent, name, size, position, material, radius = 0.045, segments = 4) {
  const geo = new RoundedBoxGeometry(size[0], size[1], size[2], segments, radius);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function rod(parent, name, a, b, radius, material, radial = 12) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(vb, va);
  const len = dir.length();
  if (len < 1e-4) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, radial), material);
  mesh.name = name;
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeLabel(text, position, normalVec, color = '#f7e5d1') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(12,20,26,.88)';
  ctx.fillRect(6, 12, 244, 72);
  ctx.strokeStyle = '#d45a54';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 12, 244, 72);
  ctx.font = 'bold 40px Arial';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 48, 224);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.position.set(...position);
  sprite.scale.set(0.68, 0.255, 1);
  sprite.userData.isLabel = true;
  labels.add(sprite);
  labelEntries.push({
    sprite,
    anchor: new THREE.Vector3(...position),
    normal: new THREE.Vector3(...normalVec).normalize()
  });
  return sprite;
}

function canvasTexture(draw, width = 1024, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = MAX_ANISO;
  texture.needsUpdate = true;
  return texture;
}

function decalMat(texture, opts = {}) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    transparent: opts.transparent !== false,
    alphaTest: opts.alphaTest ?? 0.05,
    roughness: opts.roughness ?? 0.30,
    metalness: opts.metalness ?? 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2
  });
}

function addDecal(parent, name, texture, size, position, rotationY = 0, opts = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), decalMat(texture, opts));
  mesh.name = name;
  mesh.position.set(...position);
  mesh.rotation.y = rotationY;
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// -----------------------------------------------------------------------------
// TEXTURAS Y STICKERS VECTORIALES HD (M202-1 JESÚS MARÍA)
// -----------------------------------------------------------------------------
function makeDiamondTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#c2c9cc';
    ctx.fillRect(0, 0, w, h);
    const s = 38;
    for (let y = -s; y < h + s; y += s) {
      for (let x = -s; x < w + s; x += s) {
        ctx.save();
        ctx.translate(x + (Math.floor(y / s) % 2) * s / 2, y);
        ctx.beginPath();
        ctx.moveTo(s / 2, 3);
        ctx.lineTo(s - 5, s / 2);
        ctx.lineTo(s / 2, s - 3);
        ctx.lineTo(5, s / 2);
        ctx.closePath();
        ctx.fillStyle = 'rgba(248,250,250,.50)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(72,82,88,.42)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }, 512, 256);
}

// Patrón de panal reflectante dorado para "202"
function makeHoneycombGoldPattern(ctx, w, h) {
  const c = document.createElement('canvas');
  c.width = 48;
  c.height = 48;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 48, 48);
  grad.addColorStop(0, '#ffd84d');
  grad.addColorStop(0.5, '#f0be2e');
  grad.addColorStop(1, '#d39d1b');
  g.fillStyle = grad;
  g.fillRect(0, 0, 48, 48);
  g.strokeStyle = 'rgba(120,80,8,0.42)';
  g.lineWidth = 2;
  for (let i = -48; i <= 96; i += 16) {
    g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 48, 48); g.stroke();
    g.beginPath(); g.moveTo(i + 48, 0); g.lineTo(i, 48); g.stroke();
  }
  return ctx.createPattern(c, 'repeat');
}

// 1. MASCOTA DEL OSO "JM 202" (Cruz de Malta azul/amarilla/roja + Oso pardo rugiendo + garras)
function makeBearMascotTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = 512;
    const cy = 518;

    // Función para trazar la Cruz de Malta de bombero
    function traceMalteseCross(scale) {
      ctx.beginPath();
      const arms = [0, 1, 2, 3];
      arms.forEach((i) => {
        const a = i * (Math.PI / 2) - Math.PI / 2;
        const cos = Math.cos(a), sin = Math.sin(a);
        const px = -sin, py = cos;
        const rIn = 175 * scale;
        const rOut = 435 * scale;
        const spread = 215 * scale;
        const p1x = cx + cos * rIn - px * 112 * scale;
        const p1y = cy + sin * rIn - py * 112 * scale;
        const p2x = cx + cos * rOut - px * spread;
        const p2y = cy + sin * rOut - py * spread;
        const pMidX = cx + cos * (rOut - 52 * scale);
        const pMidY = cy + sin * (rOut - 52 * scale);
        const p3x = cx + cos * rOut + px * spread;
        const p3y = cy + sin * rOut + py * spread;
        if (i === 0) ctx.moveTo(p1x, p1y);
        else ctx.lineTo(p1x, p1y);
        ctx.quadraticCurveTo(cx + cos * 300 * scale - px * 155 * scale, cy + sin * 300 * scale - py * 155 * scale, p2x, p2y);
        ctx.quadraticCurveTo(pMidX - px * 70 * scale, pMidY - py * 70 * scale, pMidX, pMidY);
        ctx.quadraticCurveTo(pMidX + px * 70 * scale, pMidY + py * 70 * scale, p3x, p3y);
        ctx.quadraticCurveTo(cx + cos * 300 * scale + px * 155 * scale, cy + sin * 300 * scale + py * 155 * scale, cx + cos * rIn + px * 112 * scale, cy + sin * rIn + py * 112 * scale);
      });
      ctx.closePath();
    }

    // Sombra/contorno negro exterior + borde amarillo + cuerpo azul marino
    traceMalteseCross(1.06);
    ctx.fillStyle = '#0e1116';
    ctx.fill();
    traceMalteseCross(1.02);
    ctx.fillStyle = '#f5c724';
    ctx.fill();
    traceMalteseCross(0.95);
    ctx.fillStyle = '#153b73';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#11161c';
    ctx.stroke();

    // Medallón izquierdo rojo (hacha estilizada)
    ctx.fillStyle = '#c8232c';
    ctx.beginPath(); ctx.ellipse(230, 505, 86, 125, -0.18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 8; ctx.stroke();
    // Hacha
    ctx.save(); ctx.translate(222, 505); ctx.rotate(0.45);
    ctx.fillStyle = '#8b4513'; ctx.fillRect(-10, -80, 20, 165);
    ctx.fillStyle = '#d9dfe2'; ctx.beginPath(); ctx.moveTo(-4, -76); ctx.lineTo(52, -96); ctx.quadraticCurveTo(60, -45, 42, -16); ctx.lineTo(-4, -36); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5; ctx.stroke();
    ctx.restore();

    // Medallón derecho rojo (pitón / casco estilizado)
    ctx.fillStyle = '#c8232c';
    ctx.beginPath(); ctx.ellipse(795, 505, 86, 125, 0.18, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#f0c430';
    ctx.beginPath(); ctx.arc(792, 480, 38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 5; ctx.stroke();

    // Brazo inferior (manguera y casco rojo)
    ctx.fillStyle = '#d93030';
    ctx.beginPath(); ctx.ellipse(512, 860, 118, 50, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 8; ctx.stroke();
    ctx.fillStyle = '#e6ecf0';
    ctx.fillRect(435, 825, 154, 18);

    // Texto "JM" arriba izquierda en la cruz
    ctx.save();
    ctx.font = '900 108px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#0e1116';
    ctx.strokeText('JM', 415, 222);
    ctx.fillStyle = '#fff5d6';
    ctx.fillText('JM', 415, 222);
    ctx.restore();

    // Número "202" arriba derecha (amarillo-naranja con borde negro grueso)
    ctx.save();
    ctx.translate(650, 275);
    ctx.rotate(-0.08);
    ctx.font = '900 175px Arial Black, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const numGrad = ctx.createLinearGradient(0, -80, 0, 80);
    numGrad.addColorStop(0, '#fff05c');
    numGrad.addColorStop(0.55, '#f4a820');
    numGrad.addColorStop(1, '#d9531e');
    ctx.lineWidth = 26;
    ctx.strokeStyle = '#0e1116';
    ctx.strokeText('202', 0, 0);
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#a01818';
    ctx.strokeText('202', 0, 0);
    ctx.fillStyle = numGrad;
    ctx.fillText('202', 0, 0);
    ctx.restore();

    // --- OSO PARDO RUGIENDO ---
    const furDark = '#3a291b';
    const furMid = '#73553a';
    const furLight = '#a1805d';
    const furHighlight = '#c6a782';

    // Cuerpo y hombros anchos del oso
    const bodyGrad = ctx.createRadialGradient(512, 560, 80, 512, 600, 340);
    bodyGrad.addColorStop(0, furLight);
    bodyGrad.addColorStop(0.55, furMid);
    bodyGrad.addColorStop(1, furDark);
    ctx.fillStyle = bodyGrad;
    ctx.strokeStyle = '#120c08';
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.moveTo(270, 680);
    ctx.quadraticCurveTo(220, 470, 360, 360);
    ctx.quadraticCurveTo(512, 265, 675, 365);
    ctx.quadraticCurveTo(790, 470, 755, 680);
    ctx.quadraticCurveTo(512, 790, 270, 680);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Orejas redondeadas
    for (const ex of [375, 602]) {
      ctx.fillStyle = furMid;
      ctx.strokeStyle = '#120c08';
      ctx.lineWidth = 12;
      ctx.beginPath(); ctx.arc(ex, 336, 48, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3b281c';
      ctx.beginPath(); ctx.arc(ex, 342, 24, 0, Math.PI * 2); ctx.fill();
    }

    // Cabeza musculosa del oso
    const headGrad = ctx.createRadialGradient(485, 425, 25, 490, 455, 195);
    headGrad.addColorStop(0, furHighlight);
    headGrad.addColorStop(0.45, furLight);
    headGrad.addColorStop(0.85, furMid);
    headGrad.addColorStop(1, furDark);
    ctx.fillStyle = headGrad;
    ctx.beginPath();
    ctx.moveTo(335, 465);
    ctx.quadraticCurveTo(325, 355, 415, 325);
    ctx.quadraticCurveTo(495, 300, 575, 330);
    ctx.quadraticCurveTo(665, 365, 645, 470);
    ctx.quadraticCurveTo(615, 585, 490, 595);
    ctx.quadraticCurveTo(365, 585, 335, 465);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#120c08';
    ctx.lineWidth = 12;
    ctx.stroke();

    // Mechones/sombras del pelaje en mejillas y pecho
    ctx.strokeStyle = '#281b12';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const [fx, fy, dx, dy] of [
      [355, 470, -28, 12], [362, 505, -24, 24], [625, 470, 28, 12], [615, 505, 24, 24],
      [420, 610, -22, 34], [512, 625, 0, 40], [595, 610, 22, 34]
    ]) {
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + dx, fy + dy); ctx.stroke();
    }

    // Ceño fruncido y ojos feroces
    ctx.fillStyle = '#1c120b';
    ctx.beginPath(); ctx.moveTo(410, 396); ctx.lineTo(468, 418); ctx.lineTo(426, 428); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(572, 396); ctx.lineTo(514, 418); ctx.lineTo(556, 428); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f5c230';
    ctx.beginPath(); ctx.arc(438, 420, 10, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(544, 420, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#111';
    ctx.beginPath(); ctx.arc(440, 421, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(542, 421, 5, 0, Math.PI * 2); ctx.fill();

    // Hocico claro
    ctx.fillStyle = '#bfa17c';
    ctx.beginPath(); ctx.ellipse(492, 488, 92, 74, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#24180e'; ctx.lineWidth = 7; ctx.stroke();

    // Boca abierta rugiendo (interior rojo oscuro + lengua)
    ctx.fillStyle = '#38090c';
    ctx.beginPath();
    ctx.moveTo(415, 495);
    ctx.quadraticCurveTo(492, 452, 568, 495);
    ctx.quadraticCurveTo(555, 590, 492, 600);
    ctx.quadraticCurveTo(428, 590, 415, 495);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#140808'; ctx.lineWidth = 9; ctx.stroke();

    // Lengua roja
    ctx.fillStyle = '#d92b2b';
    ctx.beginPath();
    ctx.ellipse(492, 560, 44, 34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#700e10'; ctx.lineWidth = 5; ctx.stroke();

    // Colmillos superiores e inferiores blancos afilados
    const fangs = [
      [[434, 492], [448, 534], [462, 486]],
      [[522, 486], [536, 534], [550, 492]],
      [[448, 578], [459, 544], [470, 582]],
      [[514, 582], [525, 544], [536, 578]]
    ];
    ctx.fillStyle = '#f8f5ec';
    ctx.strokeStyle = '#1b1410';
    ctx.lineWidth = 5;
    for (const f of fangs) {
      ctx.beginPath(); ctx.moveTo(...f[0]); ctx.lineTo(...f[1]); ctx.lineTo(...f[2]); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // Dientes frontales pequeños
    for (let tx = 466; tx <= 512; tx += 14) {
      ctx.fillStyle = '#f5f1e4';
      ctx.fillRect(tx, 480, 12, 16);
      ctx.strokeRect(tx, 480, 12, 16);
    }

    // Nariz negra con brillo
    ctx.fillStyle = '#151518';
    ctx.beginPath(); ctx.ellipse(492, 456, 36, 22, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.beginPath(); ctx.ellipse(480, 448, 12, 6, -0.25, 0, Math.PI * 2); ctx.fill();

    // Zarpa izquierda poderosa extendida hacia adelante con garras claras
    function drawPaw(px, py, angle, flipX = 1) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(angle);
      ctx.scale(flipX, 1);
      // Antebrazo peludo
      ctx.fillStyle = furMid;
      ctx.strokeStyle = '#120c08';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.ellipse(-70, 15, 115, 80, -0.22, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
      // Palma / almohadillas
      ctx.fillStyle = furLight;
      ctx.beginPath(); ctx.arc(10, 0, 74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#261a12';
      ctx.beginPath(); ctx.ellipse(12, 22, 34, 24, 0, 0, Math.PI * 2); ctx.fill();
      // 4 dedos con garras curvas afiladas
      const claws = [[-42, -55, -0.5], [-10, -72, -0.15], [26, -68, 0.2], [58, -46, 0.55]];
      for (const [cx0, cy0, rot] of claws) {
        ctx.save(); ctx.translate(cx0, cy0); ctx.rotate(rot);
        ctx.fillStyle = '#e8dfc9';
        ctx.strokeStyle = '#120c08';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(-14, 16); ctx.quadraticCurveTo(-8, -44, 6, -66); ctx.quadraticCurveTo(18, -32, 16, 16); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }

    drawPaw(330, 660, -0.35, 1);
    drawPaw(715, 650, 0.35, -1);
  }, 1024, 1024);
}

// 2. ESCUDO HERÁLDICO COMPAÑÍA JESÚS MARÍA B-202 (paños fijos delanteros)
function makeCompanyShieldTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2;
    // Forma de escudo heráldico
    function shieldPath(inset = 0) {
      ctx.beginPath();
      ctx.moveTo(76 + inset, 92 + inset);
      ctx.quadraticCurveTo(cx, 54 + inset, w - 76 - inset, 92 + inset);
      ctx.lineTo(w - 64 - inset, 350);
      ctx.quadraticCurveTo(w - 68 - inset, 500, cx, 578 - inset);
      ctx.quadraticCurveTo(68 + inset, 500, 64 + inset, 350);
      ctx.closePath();
    }
    shieldPath(-10);
    ctx.fillStyle = '#111'; ctx.fill();
    shieldPath(0);
    ctx.fillStyle = '#f2c138'; ctx.fill();
    shieldPath(16);
    ctx.fillStyle = '#bd1823'; ctx.fill();

    // Cuarteles interiores
    ctx.save();
    shieldPath(32);
    ctx.clip();
    ctx.fillStyle = '#1b4582'; ctx.fillRect(0, 0, cx, h);
    ctx.fillStyle = '#c81e28'; ctx.fillRect(cx, 0, cx, h);
    ctx.fillStyle = '#f6f2e8'; ctx.fillRect(0, 320, cx, 300);
    ctx.fillStyle = '#f2c138'; ctx.fillRect(cx, 320, cx, 300);
    ctx.restore();

    shieldPath(32);
    ctx.lineWidth = 8; ctx.strokeStyle = '#111'; ctx.stroke();

    // Cinta superior dorada
    ctx.fillStyle = '#f2c138'; ctx.strokeStyle = '#111'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.roundRect(42, 42, w - 84, 72, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#111';
    ctx.font = '900 30px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('COMPAÑÍA DE BOMBEROS', cx, 79);

    // Cruz/medallón central
    ctx.fillStyle = '#1a7a42'; ctx.strokeStyle = '#f2c138'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(cx, 320, 74, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Arial Black, sans-serif';
    ctx.fillText('202', cx, 324);

    // Cinta inferior negra/dorada
    ctx.fillStyle = '#12161c'; ctx.strokeStyle = '#f2c138'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.roundRect(54, 495, w - 108, 72, 18); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f7d254';
    ctx.font = '900 33px Arial, sans-serif';
    ctx.fillText('JESÚS MARÍA', cx, 533);
  }, 512, 640);
}

// 3. ESCUDO CIRCULAR CGBVP (puertas delanteras de cabina)
function makeCgbvpMedallionTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2;
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(cx, cy, 246, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#de2428'; ctx.beginPath(); ctx.arc(cx, cy, 236, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2c037'; ctx.beginPath(); ctx.arc(cx, cy, 218, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f7f6f2'; ctx.beginPath(); ctx.arc(cx, cy, 204, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c41e26'; ctx.beginPath(); ctx.arc(cx, cy, 146, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f2c037'; ctx.lineWidth = 7; ctx.stroke();

    // Estrella radiante dorada CGBVP de 8 puntas
    ctx.save(); ctx.translate(cx, cy);
    ctx.fillStyle = '#f5c736'; ctx.strokeStyle = '#201808'; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 === 0 ? 116 : 52;
      const a = (i * Math.PI) / 8 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Casco estilizado central negro/dorado
    ctx.fillStyle = '#15181c';
    ctx.beginPath(); ctx.arc(0, 6, 36, Math.PI, 0); ctx.lineTo(44, 24); ctx.lineTo(-44, 24); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f2c037'; ctx.fillRect(-10, -14, 20, 22);
    ctx.restore();

    // Texto circular superior "CUERPO DE BOMBEROS" e inferior "PERÚ"
    function drawArcText(str, radius, startAngle, step, flip = false) {
      ctx.save();
      ctx.font = '900 32px Arial, sans-serif';
      ctx.fillStyle = '#18181c';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < str.length; i++) {
        const a = startAngle + i * step;
        ctx.save();
        ctx.translate(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
        ctx.rotate(flip ? a - Math.PI / 2 : a + Math.PI / 2);
        ctx.fillText(str[i], 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }
    drawArcText('CUERPO DE BOMBEROS', 174, -Math.PI * 0.86, 0.135, false);
    drawArcText('PERÚ', 176, Math.PI * 0.62, -0.17, true);
  }, 512, 512);
}

// 4. RÓTULO "JESÚS MARÍA / 202" DORADO REFLECTANTE CON TRAMADO PANAL
function makeCabDoorLetteringTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const pat = makeHoneycombGoldPattern(ctx, w, h);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // JESÚS MARÍA arriba
    ctx.font = '900 108px Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#121216';
    ctx.strokeText('JESÚS MARÍA', w / 2, 108);
    ctx.fillStyle = '#f4c73b';
    ctx.fillText('JESÚS MARÍA', w / 2, 108);

    // 202 grande reflectante panal abajo
    ctx.font = '900 285px Arial Black, Impact, sans-serif';
    ctx.lineWidth = 22;
    ctx.strokeStyle = '#121216';
    ctx.strokeText('202', w / 2, 336);
    ctx.fillStyle = pat;
    ctx.fillText('202', w / 2, 336);
  }, 1024, 512);
}

// Solo "202" dorado panal (para mapear UV por lamas en B1)
function makeRear202Texture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const pat = makeHoneycombGoldPattern(ctx, w, h);
    ctx.font = '900 330px Arial Black, Impact, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 28;
    ctx.strokeStyle = '#121216';
    ctx.strokeText('202', w / 2, h / 2 + 12);
    ctx.fillStyle = pat;
    ctx.fillText('202', w / 2, h / 2 + 12);
  }, 1024, 512);
}

// 5. PLACA OFICIAL PERÚ / EUD-536 (roja de emergencia)
function makePeruPlateTexture(code = 'EUD-536') {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#d41a24';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f6f6f2';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    // Bandera peruana pequeña arriba izq.
    ctx.fillStyle = '#c8102e'; ctx.fillRect(34, 28, 18, 34);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(52, 28, 18, 34);
    ctx.fillStyle = '#c8102e'; ctx.fillRect(70, 28, 18, 34);
    // PERÚ
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 44px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PERÚ', w / 2 + 12, 48);
    // EUD-536
    ctx.font = '900 106px Arial Black, sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillText(code, w / 2 + 4, 152);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(code, w / 2, 148);
  }, 512, 224);
}

// 6. STICKER "SPARTAN LEGEND SERIES"
function makeSpartanLegendTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Fondo negro/metálico del emblema romboidal + barra derecha
    ctx.fillStyle = '#181c22';
    ctx.beginPath();
    ctx.moveTo(20, 64); ctx.lineTo(140, 14); ctx.lineTo(260, 64); ctx.lineTo(140, 114);
    ctx.closePath(); ctx.fill();
    ctx.lineWidth = 8; ctx.strokeStyle = '#d4d9dc'; ctx.stroke();

    ctx.fillStyle = '#f4f6f7';
    ctx.font = '900 32px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SPARTAN', 140, 66);

    ctx.fillStyle = '#f0f2f4';
    ctx.font = '900 50px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = '#111'; ctx.lineWidth = 10;
    ctx.strokeText('LEGEND SERIES', 278, 68);
    ctx.fillText('LEGEND SERIES', 278, 68);
  }, 768, 128);
}

// 7. STICKER "PERÚ · PROGRESO PARA TODOS" (Marca Perú en puerta diamantada bomba)
function makePeruProgresoTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Espiral roja "P" de Marca Perú
    ctx.strokeStyle = '#c81c24';
    ctx.lineWidth = 24;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(170, 96, 62, Math.PI * 0.9, Math.PI * 2.15);
    ctx.stroke();
    ctx.fillStyle = '#1a1e24';
    ctx.font = '900 108px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('PERÚ', 175, 118);

    ctx.textAlign = 'left';
    ctx.font = '800 44px Arial, sans-serif';
    ctx.fillStyle = '#262b30';
    ctx.fillText('PROGRESO', 340, 96);
    ctx.fillText('PARA TODOS', 340, 146);
  }, 720, 220);
}

// 8. Stickers pequeños (textos nítidos con contorno o fondo)
function makeSimpleTextTexture(text, opts = {}) {
  const w = opts.w || 512;
  const h = opts.h || 160;
  return canvasTexture((ctx) => {
    ctx.clearRect(0, 0, w, h);
    if (opts.bg) {
      ctx.fillStyle = opts.bg;
      ctx.beginPath(); ctx.roundRect(6, 6, w - 12, h - 12, opts.radius || 16); ctx.fill();
    }
    if (opts.border) {
      ctx.strokeStyle = opts.border;
      ctx.lineWidth = opts.borderW || 8;
      ctx.beginPath(); ctx.roundRect(6, 6, w - 12, h - 12, opts.radius || 16); ctx.stroke();
    }
    ctx.font = opts.font || `900 ${Math.round(h * 0.62)}px Arial, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (opts.stroke) {
      ctx.strokeStyle = opts.stroke;
      ctx.lineWidth = opts.strokeW || 14;
      ctx.strokeText(text, w / 2, h / 2 + 2);
    }
    ctx.fillStyle = opts.color || '#ffffff';
    ctx.fillText(text, w / 2, h / 2 + 2);
  }, w, h);
}

const diamondTexture = makeDiamondTexture();
const diamondMaterial = new THREE.MeshStandardMaterial({
  map: diamondTexture,
  color: '#ffffff',
  roughness: 0.36,
  metalness: 0.74,
  envMapIntensity: 1.15
});

const bearTex = makeBearMascotTexture();
const shieldTex = makeCompanyShieldTexture();
const cgbvpTex = makeCgbvpMedallionTexture();
const cabDoorTex = makeCabDoorLetteringTexture();
const rear202Tex = makeRear202Texture();
const plateTex = makePeruPlateTexture('EUD-536');
const spartanLegendTex = makeSpartanLegendTexture();
const peruProgresoTex = makePeruProgresoTexture();
const spartanLogoTex = makeSimpleTextTexture('SPARTAN', { w: 512, h: 160, bg: '#161b20', border: '#d8dee2', borderW: 10, color: '#ffffff', font: '900 84px Arial, sans-serif', radius: 22 });
const front202Tex = makeSimpleTextTexture('202', { w: 320, h: 140, color: '#f7f7f2', stroke: '#121216', strokeW: 16, font: '900 104px Arial Black, sans-serif' });
const ws202Tex = makeSimpleTextTexture('202', { w: 320, h: 140, color: '#ffffff', stroke: '#222', strokeW: 10, font: '900 102px Arial Black, sans-serif' });
const maq202Tex = makeSimpleTextTexture('MAQ 202-1', { w: 340, h: 180, bg: '#157d4f', border: '#d8f0e2', borderW: 8, color: '#ffffff', font: '900 54px Arial, sans-serif', radius: 14 });
const cbpTex = makeSimpleTextTexture('CBP-1284', { w: 380, h: 100, color: '#ffffff', stroke: '#111', strokeW: 8, font: '900 58px Arial, sans-serif' });
const num11Tex = makeSimpleTextTexture('11', { w: 128, h: 128, color: '#1a1a1d', stroke: '#f0f0f0', strokeW: 4, font: '900 72px Arial, sans-serif' });
const warnTex = makeSimpleTextTexture('PRECAUCIÓN', { w: 280, h: 90, bg: '#f4f4ef', border: '#202024', borderW: 8, color: '#b5161e', font: '900 34px Arial, sans-serif', radius: 8 });

const vehicle = new THREE.Group();
vehicle.name = 'M202-1 · Gemelo 3D v3.2';
scene.add(vehicle);

const selectableDoors = [];
const interactiveExtras = [];
const doorRecords = new Map();

// -----------------------------------------------------------------------------
// 1. CHASIS SPARTAN METRO STAR 4x2 (Eje delantero x=2.62, eje trasero x=-2.55)
// -----------------------------------------------------------------------------
const REAR_AXLE_X = -2.55;
const FRONT_AXLE_X = 2.62;
const WHEEL_Y = 0.72;

const chassisGroup = new THREE.Group();
chassisGroup.name = 'Chasis Spartan Metro Star 4x2';
vehicle.add(chassisGroup);

for (const side of [-1, 1]) {
  roundedBox(chassisGroup, 'Larguero principal', [9.55, 0.26, 0.18], [-0.28, 0.64, side * 0.68], darkMetal, 0.04, 4);
  roundedBox(chassisGroup, 'Refuerzo inferior larguero', [9.05, 0.08, 0.12], [-0.28, 0.47, side * 0.68], black, 0.02, 3);
  for (let x = -4.55; x <= 4.10; x += 0.62) {
    cylinder(chassisGroup, 'Perno bastidor', 0.024, 0.024, 0.024, [x, 0.64, side * 0.78], aluminum, [Math.PI / 2, 0, 0], 10);
  }
}

for (let x = -4.65; x <= 4.10; x += 0.82) {
  roundedBox(chassisGroup, 'Travesaño chasis', [0.16, 0.17, 1.34], [x, 0.64, 0], darkMetal, 0.02, 3);
}

for (const x of [REAR_AXLE_X, FRONT_AXLE_X]) {
  rod(chassisGroup, x < 0 ? 'Eje trasero motriz' : 'Eje delantero direccional', [x, WHEEL_Y, -1.04], [x, WHEEL_Y, 1.04], 0.11, darkMetal, 20);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      rod(chassisGroup, 'Ballesta', [x - 0.68, 0.58 - k * 0.032, side * 0.64], [x + 0.68, 0.58 - k * 0.032, side * 0.64], 0.022, darkMetal, 8);
    }
    rod(chassisGroup, 'Amortiguador', [x + 0.34, 0.68, side * 0.62], [x + 0.18, 1.12, side * 0.62], 0.045, steel, 10);
  }
}

const diff = new THREE.Mesh(new THREE.SphereGeometry(0.27, 24, 18), darkMetal);
diff.name = 'Carcasa diferencial';
diff.position.set(REAR_AXLE_X, WHEEL_Y, 0);
diff.castShadow = true;
chassisGroup.add(diff);

rod(chassisGroup, 'Árbol cardán', [REAR_AXLE_X + 0.22, 0.78, 0], [1.72, 0.82, 0], 0.07, steel, 14);
roundedBox(chassisGroup, 'Caja transmisión', [0.90, 0.52, 0.82], [1.88, 0.96, 0], darkMetal, 0.08, 4);
roundedBox(chassisGroup, 'Bloque motor', [1.42, 0.68, 1.10], [3.26, 1.04, 0], black, 0.09, 4);
for (const side of [-1, 1]) {
  roundedBox(chassisGroup, 'Depósito bajo chasis', [1.45, 0.38, 0.50], [-0.95, 0.48, side * 0.42], darkMetal, 0.06, 3);
}

// -----------------------------------------------------------------------------
// 2. CARROCERÍA TRASERA LEGEND SERIES CON HUECOS REALES Y FRANJA HORIZONTAL
// -----------------------------------------------------------------------------
const bodyGroup = new THREE.Group();
bodyGroup.name = 'Carrocería trasera Legend Series';
vehicle.add(bodyGroup);

// Núcleo interior acortado para dejar cavidades libres en L1/L2/R1/R2 y en B1/BL/BR
roundedBox(bodyGroup, 'Núcleo central tanque y estructura', [4.26, 2.28, 1.46], [-2.62, 2.22, 0], interiorMat, 0.03, 3);

// Paño delantero fijo rojo en ambos costados (x = -1.56 a -0.42)
const frontPanelShape = new THREE.Shape();
frontPanelShape.moveTo(-1.56, 1.08);
frontPanelShape.lineTo(-0.42, 1.08);
frontPanelShape.lineTo(-0.42, 3.33);
frontPanelShape.lineTo(-1.56, 3.33);
frontPanelShape.closePath();
const frontPanelGeo = new THREE.ExtrudeGeometry(frontPanelShape, {
  depth: 2.66,
  bevelEnabled: true,
  bevelThickness: 0.03,
  bevelSize: 0.03,
  bevelSegments: 3
});
frontPanelGeo.translate(0, 0, -1.33);
const frontPanelMesh = new THREE.Mesh(frontPanelGeo, red);
frontPanelMesh.name = 'Paño fijo delantero carrocería';
frontPanelMesh.castShadow = true;
frontPanelMesh.receiveShadow = true;
bodyGroup.add(frontPanelMesh);

for (const side of [-1, 1]) {
  const rotY = side < 0 ? Math.PI : 0;
  // Dintel superior rojo y pilares entre compartimentos
  roundedBox(bodyGroup, 'Dintel superior carrocería', [3.98, 0.16, 0.64], [-3.52, 3.28, side * 1.05], red, 0.02, 3);
  roundedBox(bodyGroup, 'Pilar divisor entre persianas', [0.16, 2.18, 0.64], [-3.55, 2.19, side * 1.05], red, 0.02, 3);
  roundedBox(bodyGroup, 'Pilar esquinero posterior', [0.18, 2.24, 0.64], [-5.41, 2.20, side * 1.05], red, 0.02, 3);

  // Faldón sobre el arco de rueda trasero (x = -3.55 a -1.54, arco centrado en REAR_AXLE_X = -2.55)
  const wheelSkirt = new THREE.Shape();
  wheelSkirt.moveTo(-3.55, 1.08);
  wheelSkirt.lineTo(-3.32, 1.08);
  wheelSkirt.quadraticCurveTo(-3.16, 1.54, REAR_AXLE_X, 1.56);
  wheelSkirt.quadraticCurveTo(-1.94, 1.54, -1.78, 1.08);
  wheelSkirt.lineTo(-1.54, 1.08);
  wheelSkirt.lineTo(-1.54, 1.78);
  wheelSkirt.lineTo(-3.55, 1.78);
  wheelSkirt.closePath();
  const skirtGeo = new THREE.ExtrudeGeometry(wheelSkirt, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 });
  skirtGeo.translate(0, 0, side < 0 ? -1.36 : 0.74);
  const skirtMesh = new THREE.Mesh(skirtGeo, red);
  skirtMesh.name = 'Faldón sobre arco de rueda';
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  bodyGroup.add(skirtMesh);

  // Revestimiento interior negro del arco de rueda trasero (contenido dentro del faldón)
  const liner = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.032, 10, 48, Math.PI), black);
  liner.name = 'Revestimiento interior arco rueda trasera';
  liner.position.set(REAR_AXLE_X, WHEEL_Y + 0.02, side * 1.29);
  bodyGroup.add(liner);

  // Tapa cuadrada aluminio de combustible (arriba de la franja blanca, como en Foto 5)
  roundedBox(bodyGroup, 'Tapa cuadrada combustible', [0.20, 0.20, 0.024], [-3.38, 1.56, side * 1.375], aluminum, 0.012, 2);

  // Escudo Heráldico Compañía Jesús María B-202 HD en paño fijo delantero
  addDecal(bodyGroup, 'Escudo heráldico B-202', shieldTex, [0.56, 0.68], [-0.99, 2.38, side * 1.368], rotY);

  // Código CBP-1284 en blanco nítido bajo la franja blanca del paño fijo delantero
  addDecal(bodyGroup, 'Sticker CBP-1284', cbpTex, [0.38, 0.10], [-0.99, 1.18, side * 1.368], rotY);

  // Remates superior, zócalo y franja reflectante blanca 100% HORIZONTAL (y = 1.34)
  roundedBox(bodyGroup, 'Perfil superior carrocería', [5.12, 0.10, 0.095], [-2.96, 3.39, side * 1.335], aluminum, 0.028, 3);
  roundedBox(bodyGroup, 'Borde antideslizante lateral', [5.08, 0.12, 0.085], [-2.96, 3.30, side * 1.355], diamondMaterial, 0.02, 3);
  // Zócalo inferior segmentado (sin cruzar el arco de rueda trasera x = -3.32 a -1.78)
  roundedBox(bodyGroup, 'Zócalo inferior delantero', [1.34, 0.12, 0.11], [-1.11, 1.07, side * 1.345], steel, 0.028, 3);
  roundedBox(bodyGroup, 'Zócalo inferior posterior', [2.16, 0.12, 0.11], [-4.40, 1.07, side * 1.345], steel, 0.028, 3);

  // Franja blanca horizontal recta en paño fijo delantero y bordes junto a rueda (L2/R2 la llevan en sus lamas)
  box(bodyGroup, 'Franja blanca carrocería del.', [1.14, 0.085, 0.012], [-0.99, 1.34, side * 1.368], white, false, true);
  box(bodyGroup, 'Franja blanca pre-rueda', [0.22, 0.085, 0.012], [-1.67, 1.34, side * 1.372], white, false, true);
  box(bodyGroup, 'Franja blanca post-rueda', [0.22, 0.085, 0.012], [-3.44, 1.34, side * 1.372], white, false, true);

  // Luces laterales ámbar y roja posterior
  for (const x of [-3.46, -1.62, -0.56]) {
    roundedBox(bodyGroup, 'Luz lateral ámbar', [0.11, 0.06, 0.03], [x, 1.72, side * 1.368], lightAmber, 0.015);
  }
  roundedBox(bodyGroup, 'Luz lateral posterior roja', [0.13, 0.075, 0.035], [-5.32, 1.20, side * 1.372], lightRed, 0.018);

  // Estribos laterales diamantados (adelante y atrás de la rueda trasera, sin tocar llantas)
  roundedBox(bodyGroup, 'Estribo lateral posterior', [1.06, 0.10, 0.24], [-4.50, 0.96, side * 1.44], diamondMaterial, 0.028, 3);
  roundedBox(bodyGroup, 'Estribo lateral delantero carrocería', [1.06, 0.10, 0.24], [-0.99, 0.96, side * 1.44], diamondMaterial, 0.028, 3);
}

// Tapa superior de carrocería y cama de mangueras con lona guinda
roundedBox(bodyGroup, 'Tapa superior carrocería', [5.14, 0.14, 2.70], [-2.96, 3.38, 0], redDark, 0.045, 4);
roundedBox(bodyGroup, 'Cubierta superior antideslizante', [4.95, 0.07, 2.58], [-2.96, 3.475, 0], diamondMaterial, 0.022, 3);
roundedBox(bodyGroup, 'Cama superior de mangueras (lona)', [4.50, 0.24, 1.56], [-3.12, 3.55, 0], burgundy, 0.085, 5);
for (const z of [-0.82, 0.82]) {
  roundedBox(bodyGroup, 'Borde lateral cama mangueras', [4.64, 0.26, 0.08], [-3.10, 3.56, z], aluminum, 0.02, 3);
}

// -----------------------------------------------------------------------------
// 3. COMPARTIMENTOS INTERACTIVOS (PERSIANAS CON OSO JM 202 + CABINA LC/RC)
// -----------------------------------------------------------------------------
function buildSideRollupCompartment(c) {
  const side = Math.sign(c.z);
  const w = c.width;
  const h = c.height;
  const yBottom = c.y - h / 2;
  const yTop = c.y + h / 2;
  const outerZ = side * 1.372;

  const group = new THREE.Group();
  group.name = `Compartimento ${c.id}`;
  vehicle.add(group);

  // Marco perimetral metálico hueco
  roundedBox(group, `Marco superior ${c.id}`, [w + 0.09, 0.07, 0.068], [c.x, yTop + 0.015, outerZ], steel, 0.018, 3);
  roundedBox(group, `Marco inferior ${c.id}`, [w + 0.09, 0.055, 0.068], [c.x, yBottom - 0.01, outerZ], steel, 0.018, 3);
  for (const sx of [-1, 1]) {
    roundedBox(group, `Guía vertical ${c.id}`, [0.06, h + 0.05, 0.072], [c.x + sx * (w / 2 + 0.015), c.y, outerZ], aluminum, 0.015, 3);
  }

  // Cavidad interior real (0.56 m de profundidad)
  const depth = 0.56;
  const zBack = outerZ - side * depth;
  const zMid = outerZ - side * (depth / 2);
  box(group, `Fondo interior ${c.id}`, [w - 0.04, h - 0.04, 0.04], [c.x, c.y, zBack], interiorMat);
  box(group, `Techo interior ${c.id}`, [w - 0.04, 0.04, depth], [c.x, yTop - 0.02, zMid], interiorMat);
  box(group, `Piso interior ${c.id}`, [w - 0.04, 0.04, depth], [c.x, yBottom + 0.02, zMid], aluminum);
  for (const sx of [-1, 1]) {
    box(group, `Pared lateral interior ${c.id}`, [0.04, h - 0.04, depth], [c.x + sx * (w / 2 - 0.02), c.y, zMid], interiorMat);
  }

  cylinder(group, `Tambor enrollador ${c.id}`, 0.08, 0.08, w - 0.10, [c.x, yTop - 0.085, outerZ - side * 0.12], darkMetal, [0, 0, Math.PI / 2], 18);
  box(group, `Tira LED interior ${c.id}`, [w - 0.24, 0.022, 0.028], [c.x, yTop - 0.04, outerZ - side * 0.24], lightWhite, false, false);

  for (const sy of (c.shelves || [])) {
    roundedBox(group, `Bandeja interior ${c.id}`, [w - 0.14, 0.042, depth - 0.10], [c.x, sy, zMid - side * 0.02], aluminum, 0.012, 2);
    roundedBox(group, `Labio bandeja ${c.id}`, [w - 0.14, 0.036, 0.032], [c.x, sy + 0.03, outerZ - side * 0.10], steel, 0.01, 2);
  }

  const hitBack = box(group, `Zona seleccionable ${c.id}`, [w - 0.06, h - 0.06, 0.02], [c.x, c.y, zBack + side * 0.025], interiorMat, false, false);
  hitBack.userData.compartmentId = c.id;
  selectableDoors.push(hitBack);

  // Lamas móviles con mapeo UV de la mascota del Oso JM 202 en L2 y R2
  const movingParts = [];
  const slatsCount = Math.round(h / 0.056);
  const pitch = (h - 0.08) / slatsCount;
  const topClipY = yTop - 0.035;
  const slatZ = outerZ + side * 0.008;

  const emblemW = 1.24;
  const emblemH = 1.24;
  const yEmblemMin = 2.26 - emblemH / 2;
  const yEmblemMax = 2.26 + emblemH / 2;
  const bearStripMat = c.hasBearEmblem ? decalMat(bearTex, { alphaTest: 0.05, roughness: 0.34, metalness: 0.06 }) : null;

  for (let k = 0; k < slatsCount; k++) {
    const baseY = yBottom + 0.08 + (k + 0.5) * pitch;
    const isStripeSlat = c.hasLowStripe && baseY >= 1.29 && baseY <= 1.39;
    const slatMat = isStripeSlat ? white : (k % 2 ? redDark : red);
    const slat = roundedBox(group, `Lama ${c.id} #${k}`, [w - 0.05, pitch * 0.89, 0.026], [c.x, baseY, slatZ], slatMat, 0.007, 2);
    slat.userData.compartmentId = c.id;
    selectableDoors.push(slat);
    movingParts.push({ mesh: slat, baseY });

    // Tira UV de la mascota del Oso JM 202 adherida exactamente a cada lama
    if (c.hasBearEmblem) {
      const slatBot = baseY - (pitch * 0.92) / 2;
      const slatTop = baseY + (pitch * 0.92) / 2;
      const y0 = Math.max(slatBot, yEmblemMin);
      const y1 = Math.min(slatTop, yEmblemMax);
      if (y1 > y0 + 0.002) {
        const stripH = y1 - y0;
        const stripY = (y0 + y1) / 2;
        const vBot = (y0 - yEmblemMin) / emblemH;
        const vTop = (y1 - yEmblemMin) / emblemH;
        const stripGeo = new THREE.PlaneGeometry(emblemW, stripH);
        const uv = stripGeo.attributes.uv;
        uv.setXY(0, 0, vTop);
        uv.setXY(1, 1, vTop);
        uv.setXY(2, 0, vBot);
        uv.setXY(3, 1, vBot);
        uv.needsUpdate = true;
        const stripMesh = new THREE.Mesh(stripGeo, bearStripMat);
        stripMesh.name = `Mascota Oso JM202 ${c.id} #${k}`;
        stripMesh.position.set(c.x, stripY, slatZ + side * 0.0155);
        stripMesh.rotation.y = side < 0 ? Math.PI : 0;
        stripMesh.userData.compartmentId = c.id;
        group.add(stripMesh);
        selectableDoors.push(stripMesh);
        movingParts.push({ mesh: stripMesh, baseY: stripY });
      }
    }
  }

  const barBaseY = yBottom + 0.042;
  const bottomBar = roundedBox(group, `Barra inferior ${c.id}`, [w - 0.04, 0.07, 0.04], [c.x, barBaseY, slatZ + side * 0.008], aluminum, 0.014, 3);
  bottomBar.userData.compartmentId = c.id;
  selectableDoors.push(bottomBar);
  movingParts.push({ mesh: bottomBar, baseY: barBaseY, keepVisible: true });

  const handleBaseY = yBottom + 0.052;
  const handle = roundedBox(group, `Tirador persiana ${c.id}`, [0.64, 0.04, 0.034], [c.x, handleBaseY, slatZ + side * 0.032], darkMetal, 0.012, 2);
  handle.userData.compartmentId = c.id;
  selectableDoors.push(handle);
  movingParts.push({ mesh: handle, baseY: handleBaseY, keepVisible: true });

  const maxTravel = h - 0.14;
  const label = makeLabel(c.id, [c.x, yTop + 0.24, outerZ + side * 0.20], [0, 0, side]);
  doorRecords.set(c.id, {
    type: 'rollup',
    movingParts,
    maxTravel,
    topClipY,
    side,
    open: false,
    progress: 0,
    label
  });
}

function buildHingedCabCompartment(c) {
  const side = Math.sign(c.z);
  const w = c.width;
  const h = c.height;
  const outerZ = side * 1.226;

  const group = new THREE.Group();
  group.name = `Compartimento cabina ${c.id}`;
  vehicle.add(group);

  // Marco perimetral hueco + fondo oscuro interior
  roundedBox(group, `Marco sup ${c.id}`, [w + 0.04, 0.03, 0.025], [c.x, c.y + h / 2, outerZ], darkMetal, 0.008, 2);
  roundedBox(group, `Marco inf ${c.id}`, [w + 0.04, 0.03, 0.025], [c.x, c.y - h / 2, outerZ], darkMetal, 0.008, 2);
  const backPlate = box(group, `Interior cabina ${c.id}`, [w - 0.02, h - 0.02, 0.015], [c.x, c.y, outerZ - side * 0.002], interiorMat);
  backPlate.userData.compartmentId = c.id;
  selectableDoors.push(backPlate);
  roundedBox(group, `Bandeja cabina ${c.id}`, [w - 0.06, 0.02, 0.03], [c.x, c.y - 0.04, outerZ + side * 0.008], aluminum, 0.006, 2);

  // Puerta abatible con bisagra en el borde delantero (+X)
  const pivot = new THREE.Group();
  pivot.position.set(c.x + w / 2, c.y, outerZ + side * 0.022);
  vehicle.add(pivot);

  const doorPanel = roundedBox(pivot, `Puerta cabina ${c.id}`, [w, h, 0.034], [-w / 2, 0, 0], red, 0.012, 3);
  doorPanel.userData.compartmentId = c.id;
  selectableDoors.push(doorPanel);

  // Franja blanca horizontal alineada exactamente a y = 1.34 global (relativo -0.04)
  const stripeOnDoor = box(pivot, `Franja blanca ${c.id}`, [w - 0.01, 0.085, 0.01], [-w / 2, 1.34 - c.y, side * 0.018], white, false, true);
  stripeOnDoor.userData.compartmentId = c.id;
  selectableDoors.push(stripeOnDoor);

  // Cerradura cromada circular
  const lock = cylinder(pivot, `Cerradura ${c.id}`, 0.042, 0.042, 0.026, [-w * 0.65, -0.14, side * 0.022], steel, [Math.PI / 2, 0, 0], 18);
  lock.userData.compartmentId = c.id;
  selectableDoors.push(lock);

  // Sticker "11" arriba izquierda
  const n11 = addDecal(pivot, `Sticker 11 ${c.id}`, num11Tex, [0.10, 0.10], [-w * 0.72, h * 0.34, side * 0.020], side < 0 ? Math.PI : 0);
  n11.userData.compartmentId = c.id;
  selectableDoors.push(n11);

  const label = makeLabel(c.id, [c.x, c.y - 0.42, outerZ + side * 0.25], [0, 0, side]);
  doorRecords.set(c.id, {
    type: 'hinged',
    pivot,
    openAngle: side * 1.15,
    side,
    open: false,
    angle: 0,
    label
  });
}

for (const c of compartmentMeta) {
  if (c.type === 'rollup') buildSideRollupCompartment(c);
  else if (c.type === 'hinged-cab') buildHingedCabCompartment(c);
}

// -----------------------------------------------------------------------------
// 4. RUEDAS REALES (CERO METAL SOBRESALIENDO: DELANTERA CONVEXA, TRASERA DUAL HUECA)
// -----------------------------------------------------------------------------
function makeTireWithTreads(parent, name, radius, width, x, y, z, treadCount = 30) {
  cylinder(parent, name, radius, radius, width, [x, y, z], rubber, [Math.PI / 2, 0, 0], 56);
  for (let k = 0; k < treadCount; k++) {
    const a = (k / treadCount) * Math.PI * 2;
    const tread = box(parent, `${name} taco`, [0.10, 0.04, width * 0.86], [x + Math.sin(a) * (radius - 0.002), y + Math.cos(a) * (radius - 0.002), z], rubber, false, true);
    tread.rotation.z = -a;
  }
}

// Rueda delantera simple contenida dentro de cabina (z cabina = ±1.225; neumático llega a ±1.175, maza max ±1.195)
function makeFrontWheel(x, side) {
  const wg = new THREE.Group();
  wg.name = `Rueda delantera ${side < 0 ? 'izq' : 'der'}`;
  vehicle.add(wg);

  const zTire = side * 1.01;
  makeTireWithTreads(wg, 'Neumático delantero', 0.68, 0.33, x, WHEEL_Y, zTire, 28);

  // Aro blanco convexo contenido dentro de la cara del neumático
  cylinder(wg, 'Pestaña aro delantero', 0.415, 0.415, 0.032, [x, WHEEL_Y, side * 1.158], white, [Math.PI / 2, 0, 0], 48);
  cylinder(wg, 'Domo blanco aro delantero', 0.365, 0.395, 0.03, [x, WHEEL_Y, side * 1.170], white, [Math.PI / 2, 0, 0], 48);

  // 10 agujeros de ventilación y 10 tuercas cromadas
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    cylinder(wg, 'Ventilación aro del.', 0.034, 0.034, 0.02, [x + Math.cos(a) * 0.295, WHEEL_Y + Math.sin(a) * 0.295, side * 1.182], black, [Math.PI / 2, 0, 0], 14);
    cylinder(wg, 'Tuerca rueda del.', 0.017, 0.017, 0.026, [x + Math.cos(a) * 0.205, WHEEL_Y + Math.sin(a) * 0.205, side * 1.182], darkMetal, [Math.PI / 2, 0, 0], 10);
  }

  // Cubo central contenido dentro de cabina
  cylinder(wg, 'Cubo rueda delantera', 0.142, 0.142, 0.044, [x, WHEEL_Y, side * 1.175], darkMetal, [Math.PI / 2, 0, 0], 28);
  cylinder(wg, 'Tapa roja cubo delantero', 0.072, 0.072, 0.048, [x, WHEEL_Y, side * 1.179], redDark, [Math.PI / 2, 0, 0], 24);

  // Moldura cromada del guardabarros delantero pegada al ras de cabina (z = side * 1.226)
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.73, 0.026, 12, 48, Math.PI), steel);
  fender.name = 'Guardabarros cromado delantero';
  fender.position.set(x, WHEEL_Y + 0.02, side * 1.226);
  fender.castShadow = true;
  wg.add(fender);
}

// Rueda trasera dual real con neumático exterior hueco y aro blanco cóncavo profundo (deep-dish), contenida dentro de carrocería (z = ±1.36)
function makeRearDualWheel(x, side) {
  const wg = new THREE.Group();
  wg.name = `Rueda trasera dual ${side < 0 ? 'izq' : 'der'}`;
  vehicle.add(wg);

  // Neumático interior macizo (oculto tras el exterior)
  makeTireWithTreads(wg, 'Neumático trasero interior', 0.68, 0.27, x, WHEEL_Y, side * 0.80, 28);

  // Neumático exterior genuinamente hueco (anillo r=0.415..0.68) para dejar ver el aro cóncavo profundo real
  const tireShape = new THREE.Shape();
  tireShape.absarc(0, 0, 0.68, 0, Math.PI * 2, false);
  const tireHole = new THREE.Path();
  tireHole.absarc(0, 0, 0.415, 0, Math.PI * 2, true);
  tireShape.holes.push(tireHole);
  const outerTireGeo = new THREE.ExtrudeGeometry(tireShape, {
    depth: 0.25,
    bevelEnabled: true,
    bevelThickness: 0.015,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 48
  });
  outerTireGeo.translate(0, 0, -0.125);
  const outerTire = new THREE.Mesh(outerTireGeo, rubber);
  outerTire.name = 'Neumático trasero exterior hueco';
  outerTire.position.set(x, WHEEL_Y, side * 1.13);
  outerTire.castShadow = true;
  outerTire.receiveShadow = true;
  wg.add(outerTire);
  // Tacos exteriores del neumático trasero
  for (let k = 0; k < 28; k++) {
    const a = (k / 28) * Math.PI * 2;
    const tread = box(wg, 'Neumático trasero exterior taco', [0.10, 0.04, 0.23], [x + Math.sin(a) * 0.678, WHEEL_Y + Math.cos(a) * 0.678, side * 1.13], rubber, false, true);
    tread.rotation.z = -a;
  }

  // Pestaña blanca exterior (anillo hueco) alineada con el borde exterior del neumático (z = ±1.258, dentro de carrocería ±1.36)
  const flangeGeo = new THREE.RingGeometry(0.382, 0.422, 48);
  const flange = new THREE.Mesh(flangeGeo, whiteDouble);
  flange.name = 'Pestaña aro trasero';
  flange.position.set(x, WHEEL_Y, side * 1.258);
  wg.add(flange);

  // Cono cóncavo profundo hacia adentro (side > 0: radio grande en +Z = rTop; side < 0: radio grande en -Z = rBottom)
  const rTop = side > 0 ? 0.39 : 0.225;
  const rBot = side > 0 ? 0.225 : 0.39;
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 0.15, 48, 1, true), whiteDouble);
  dish.name = 'Aro cóncavo trasero';
  dish.position.set(x, WHEEL_Y, side * 1.183);
  dish.rotation.x = Math.PI / 2;
  dish.castShadow = true;
  dish.receiveShadow = true;
  wg.add(dish);

  // Plato de fondo blanco en z = side * 1.108 con 10 tuercas y maza motriz negra contenida adentro
  cylinder(wg, 'Fondo aro trasero', 0.245, 0.245, 0.025, [x, WHEEL_Y, side * 1.108], white, [Math.PI / 2, 0, 0], 36);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    cylinder(wg, 'Tuerca rueda trasera', 0.019, 0.019, 0.036, [x + Math.cos(a) * 0.185, WHEEL_Y + Math.sin(a) * 0.185, side * 1.128], steel, [Math.PI / 2, 0, 0], 10);
  }
  cylinder(wg, 'Maza motriz trasera', 0.128, 0.128, 0.125, [x, WHEEL_Y, side * 1.168], black, [Math.PI / 2, 0, 0], 28);
  cylinder(wg, 'Tapa eje motriz', 0.082, 0.082, 0.026, [x, WHEEL_Y, side * 1.232], darkMetal, [Math.PI / 2, 0, 0], 20);

  // Moldura cromada del guardabarros trasero pegada al ras de carrocería (z = side * 1.368)
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 12, 48, Math.PI), steel);
  fender.name = 'Guardabarros cromado trasero';
  fender.position.set(x, WHEEL_Y + 0.02, side * 1.368);
  fender.castShadow = true;
  wg.add(fender);
}

for (const side of [-1, 1]) {
  makeFrontWheel(FRONT_AXLE_X, side);
  makeRearDualWheel(REAR_AXLE_X, side);
  const frontLiner = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.032, 10, 48, Math.PI), black);
  frontLiner.name = 'Revestimiento arco delantero';
  frontLiner.position.set(FRONT_AXLE_X, WHEEL_Y + 0.02, side * 1.16);
  vehicle.add(frontLiner);
}

// -----------------------------------------------------------------------------
// 5. CABINA SPARTAN METRO STAR CON TECHO ESCALONADO Y STICKERS HD
// -----------------------------------------------------------------------------
const cabShape = new THREE.Shape();
cabShape.moveTo(0.92, 1.04);
cabShape.lineTo(1.92, 1.04);
cabShape.quadraticCurveTo(2.04, 1.54, FRONT_AXLE_X, 1.56);
cabShape.quadraticCurveTo(3.20, 1.54, 3.32, 1.04);
cabShape.lineTo(4.62, 1.04);
cabShape.lineTo(4.67, 1.18);
cabShape.lineTo(4.67, 2.38);
cabShape.quadraticCurveTo(4.67, 2.52, 4.56, 2.60);
cabShape.lineTo(4.06, 3.14);
cabShape.quadraticCurveTo(3.96, 3.18, 3.75, 3.18);
cabShape.lineTo(3.12, 3.18);
cabShape.lineTo(2.74, 3.50);
cabShape.lineTo(1.06, 3.50);
cabShape.quadraticCurveTo(0.94, 3.46, 0.92, 3.30);
cabShape.closePath();

const cabGeo = new THREE.ExtrudeGeometry(cabShape, {
  depth: 2.36,
  bevelEnabled: true,
  bevelThickness: 0.045,
  bevelSize: 0.045,
  bevelSegments: 4,
  curveSegments: 14,
  steps: 1
});
cabGeo.translate(0, 0, -1.18);
const cabShell = new THREE.Mesh(cabGeo, red);
cabShell.name = 'Cabina Spartan Metro Star LFD';
cabShell.castShadow = true;
cabShell.receiveShadow = true;
vehicle.add(cabShell);

roundedBox(vehicle, 'Remate techo elevado tripulación', [1.82, 0.09, 2.40], [1.86, 3.51, 0], redDark, 0.04, 4);
roundedBox(vehicle, 'Frente bajo de cabina', [0.10, 1.24, 2.46], [4.62, 1.86, 0], redDark, 0.04);

// Interior cabina
roundedBox(vehicle, 'Piso interior cabina', [3.35, 0.10, 2.18], [2.72, 1.15, 0], black, 0.03, 3);
roundedBox(vehicle, 'Tablero cabina', [0.34, 0.38, 2.16], [4.02, 2.10, 0], darkMetal, 0.05, 4);
roundedBox(vehicle, 'Consola superior tablero', [0.24, 0.14, 1.88], [4.05, 2.35, 0], black, 0.03, 3);
for (const z of [-0.72, -0.38, 0.38, 0.72]) {
  cylinder(vehicle, 'Difusor ventilación', 0.048, 0.048, 0.03, [4.20, 2.26, z], steel, [0, Math.PI / 2, 0], 16);
}
const steering = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.022, 10, 40), black);
steering.name = 'Volante';
steering.position.set(3.84, 2.32, -0.66);
steering.rotation.y = Math.PI / 2;
vehicle.add(steering);
rod(vehicle, 'Columna dirección', [3.84, 2.31, -0.66], [4.08, 2.08, -0.66], 0.024, steel, 10);

function addCabSeat(x, z, label) {
  roundedBox(vehicle, `Base asiento ${label}`, [0.56, 0.15, 0.58], [x, 1.36, z], darkMetal, 0.05, 3);
  roundedBox(vehicle, `Cojín asiento ${label}`, [0.53, 0.14, 0.54], [x, 1.47, z], mat('#242d32', 0.72, 0.05), 0.05, 3);
  roundedBox(vehicle, `Respaldo asiento ${label}`, [0.16, 0.64, 0.54], [x - 0.21, 1.82, z], mat('#222a2f', 0.70, 0.05), 0.06, 3);
  roundedBox(vehicle, `Reposacabezas ${label}`, [0.16, 0.22, 0.30], [x - 0.21, 2.22, z], black, 0.05, 3);
}
addCabSeat(3.12, -0.68, 'conductor');
addCabSeat(3.12, 0.68, 'copiloto');
addCabSeat(1.68, -0.68, 'tripulación izq.');
addCabSeat(1.68, 0.68, 'tripulación der.');

// Laterales cabina: ventanas, juntas, manijas, pasamanos, franja recta horizontal y stickers HD
for (const side of [-1, 1]) {
  const rotY = side < 0 ? Math.PI : 0;
  const zFace = side * 1.228;

  const windowSpecs = [
    { x: 1.95, w: 0.74, y: 2.82, h: 0.68 },
    { x: 2.82, w: 0.42, y: 2.80, h: 0.70 },
    { x: 3.84, w: 0.68, y: 2.72, h: 0.66 }
  ];
  for (const w of windowSpecs) {
    roundedBox(vehicle, 'Marco ventana cabina', [w.w + 0.08, w.h + 0.08, 0.06], [w.x, w.y, side * 1.20], black, 0.055, 4);
    roundedBox(vehicle, 'Cristal lateral cabina', [w.w, w.h, 0.064], [w.x, w.y, side * 1.222], glass, 0.048, 4);
    roundedBox(vehicle, 'Borde cromado ventana', [w.w + 0.04, 0.022, 0.028], [w.x, w.y - w.h / 2 - 0.036, side * 1.23], steel, 0.007, 2);
  }

  // Juntas de puertas (delantera 3.36..4.42; tripulación 1.48..2.42)
  for (const x of [1.48, 2.42, 3.36]) {
    rod(vehicle, 'Junta vertical puerta', [x, 1.48, side * 1.224], [x, 2.55, side * 1.224], 0.009, redDark, 8);
  }
  roundedBox(vehicle, 'Manija puerta delantera', [0.24, 0.055, 0.042], [3.50, 2.15, side * 1.232], darkMetal, 0.02);
  roundedBox(vehicle, 'Manija puerta tripulación', [0.24, 0.055, 0.042], [2.26, 2.15, side * 1.232], darkMetal, 0.02);

  // Pasamanos verticales cromados (trasero arriba de LC/RC sin tocar rótulo 202)
  roundedBox(vehicle, 'Asa cromada trasera cabina', [0.06, 0.56, 0.055], [1.42, 2.12, side * 1.25], steel, 0.025);
  roundedBox(vehicle, 'Asa cromada central cabina', [0.06, 0.56, 0.055], [3.22, 2.18, side * 1.25], steel, 0.025);
  // Cajita amarilla lateral (Foto 2/3) y placa dorada conmemorativa
  roundedBox(vehicle, 'Cajita amarilla lateral cabina', [0.14, 0.16, 0.05], [2.52, 2.02, side * 1.242], safetyYellow, 0.015, 2);
  roundedBox(vehicle, 'Placa dorada cabina', [0.14, 0.11, 0.018], [1.42, 2.52, side * 1.232], gold, 0.008, 2);

  // Franja reflectante blanca 100% HORIZONTAL (y = 1.34) — interrumpida limpiamente por la rueda delantera
  box(vehicle, 'Franja blanca cabina media', [0.54, 0.085, 0.012], [1.67, 1.34, zFace], white, false, true);
  box(vehicle, 'Franja blanca cabina delantera', [1.34, 0.085, 0.012], [3.99, 1.34, zFace], white, false, true);

  // Sticker circular oficial CGBVP en puerta delantera (x = 3.64, y = 1.88)
  const cgbvpDisk = new THREE.Mesh(new THREE.CircleGeometry(0.215, 48), decalMat(cgbvpTex, { alphaTest: 0.05 }));
  cgbvpDisk.name = 'Escudo circular CGBVP';
  cgbvpDisk.position.set(3.64, 1.88, zFace + side * 0.003);
  cgbvpDisk.rotation.y = rotY;
  vehicle.add(cgbvpDisk);

  // Rótulo HD "JESÚS MARÍA / 202" con panal reflectante dorado en puerta de tripulación (x = 1.95)
  addDecal(vehicle, 'Rótulo JESÚS MARÍA 202', cabDoorTex, [0.76, 0.44], [1.95, 1.80, zFace + side * 0.004], rotY);

  // Espejos West Coast cromados dobles
  rod(vehicle, 'Brazo espejo superior', [4.18, 2.86, side * 1.20], [4.25, 2.86, side * 1.66], 0.016, steel);
  rod(vehicle, 'Brazo espejo inferior', [4.16, 2.52, side * 1.20], [4.27, 2.52, side * 1.66], 0.013, steel);
  roundedBox(vehicle, 'Carcasa espejo principal', [0.22, 0.54, 0.16], [4.25, 2.76, side * 1.62], steel, 0.055);
  roundedBox(vehicle, 'Cristal espejo principal', [0.025, 0.44, 0.125], [4.365, 2.76, side * 1.64], glass, 0.025);
  cylinder(vehicle, 'Carcasa espejo convexo', 0.135, 0.135, 0.07, [4.26, 2.34, side * 1.59], steel, [0, Math.PI / 2, 0], 24);
  cylinder(vehicle, 'Cristal espejo convexo', 0.105, 0.105, 0.08, [4.27, 2.34, side * 1.59], glass, [0, Math.PI / 2, 0], 24);

  roundedBox(vehicle, 'Luz lateral frontal roja', [0.09, 0.13, 0.036], [4.48, 1.64, side * 1.225], lightRed, 0.018);
  roundedBox(vehicle, 'Luz lateral frontal ámbar', [0.09, 0.095, 0.036], [4.48, 1.47, side * 1.225], lightAmber, 0.016);

  // Estribos de cabina separados claramente de la rueda delantera (x = 2.62, radio 0.70 => x in [1.92, 3.32])
  roundedBox(vehicle, 'Estribo delantero cabina', [1.02, 0.10, 0.22], [3.98, 0.88, side * 1.31], diamondMaterial, 0.028, 3);
  roundedBox(vehicle, 'Estribo trasero cabina', [0.40, 0.10, 0.22], [1.68, 0.88, side * 1.31], diamondMaterial, 0.028, 3);
}

// Parabrisas panorámico dividido, limpiaparabrisas y stickers inclinados
function quadMesh(name, pts, material) {
  const g = new THREE.BufferGeometry();
  const verts = [...pts[0], ...pts[1], ...pts[2], ...pts[0], ...pts[2], ...pts[3]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0], 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.material.side = THREE.DoubleSide;
  m.castShadow = false;
  m.receiveShadow = true;
  vehicle.add(m);
  return m;
}

// Fondo oscuro del parabrisas + 2 vidrios adelantados por delante del bisel de cabina (cabShape biselado llega a ~4.59 abajo / 4.09 arriba)
const wsBackingMat = new THREE.MeshStandardMaterial({ color: '#18242b', roughness: 0.25, metalness: 0.18, side: THREE.DoubleSide });
const wsGlassMat = new THREE.MeshPhysicalMaterial({ color: '#14303e', roughness: 0.08, metalness: 0.08, transparent: true, opacity: 0.72, clearcoat: 1.0, clearcoatRoughness: 0.06, side: THREE.DoubleSide, envMapIntensity: 1.5 });
quadMesh('Marco oscuro parabrisas', [[4.692, 2.535, -1.16], [4.162, 3.165, -1.16], [4.162, 3.165, 1.16], [4.692, 2.535, 1.16]], black);
for (const pane of [-1, 1]) {
  const z0 = pane < 0 ? -0.038 : 0.038;
  const z1 = pane < 0 ? -1.10 : 1.10;
  quadMesh('Fondo interior parabrisas', [[4.698, 2.56, z1], [4.180, 3.145, z1], [4.180, 3.145, z0], [4.698, 2.56, z0]], wsBackingMat);
  quadMesh('Parabrisas panorámico dividido', [[4.706, 2.56, z1], [4.188, 3.145, z1], [4.188, 3.145, z0], [4.706, 2.56, z0]], wsGlassMat);
}
rod(vehicle, 'Divisor central parabrisas', [4.712, 2.545, 0], [4.190, 3.155, 0], 0.034, black, 12);
for (const side of [-1, 1]) {
  rod(vehicle, 'Junta lateral parabrisas', [4.706, 2.545, side * 1.13], [4.186, 3.155, side * 1.13], 0.034, black, 12);
  rod(vehicle, 'Junta inferior parabrisas', [4.706, 2.55, 0], [4.706, 2.55, side * 1.13], 0.026, black, 10);
  rod(vehicle, 'Junta superior parabrisas', [4.186, 3.15, 0], [4.186, 3.15, side * 1.13], 0.026, black, 10);
  rod(vehicle, 'Escobilla limpiaparabrisas', [4.712, 2.60, side * 0.16], [4.692, 2.62, side * 0.88], 0.018, black, 10);
  rod(vehicle, 'Brazo limpiaparabrisas', [4.724, 2.60, side * 0.44], [4.672, 2.68, side * 0.88], 0.013, steel, 8);
}

// Stickers del parabrisas inclinados al ras sobre el vidrio adelantado: "MAQ 202-1" verde (-Z), "202" blanco (+Z)
const wsSlopeAngle = Math.atan2(0.518, 0.585);
const wsMaqDecal = addDecal(vehicle, 'Sticker MAQ 202-1 parabrisas', maq202Tex, [0.24, 0.14], [4.592, 2.710, -0.58], Math.PI / 2);
wsMaqDecal.rotation.order = 'YXZ';
wsMaqDecal.rotation.x = -wsSlopeAngle;
const ws202Decal = addDecal(vehicle, 'Sticker 202 parabrisas', ws202Tex, [0.36, 0.17], [4.602, 2.700, 0.84], Math.PI / 2);
ws202Decal.rotation.order = 'YXZ';
ws202Decal.rotation.x = -wsSlopeAngle;

// Franja blanca horizontal frontal (y = 1.34) y sticker 202 en lado conductor (-Z)
for (const side of [-1, 1]) {
  box(vehicle, 'Franja blanca frontal', [0.02, 0.085, 0.56], [4.68, 1.34, side * 0.94], white, false, true);
}
addDecal(vehicle, 'Sticker 202 frontal', front202Tex, [0.28, 0.12], [4.695, 1.34, -0.95], Math.PI / 2);

// Visera superior, 5 luces ámbar y barra Whelen translúcida
roundedBox(vehicle, 'Frente visera superior', [0.20, 0.12, 2.30], [4.04, 3.18, 0], red, 0.04);
for (const z of [-0.98, -0.58, 0, 0.58, 0.98]) {
  roundedBox(vehicle, 'Luz de gálibo frontal', [0.11, 0.082, 0.16], [4.13, 3.20, z], lightAmber, 0.03);
}
roundedBox(vehicle, 'Base barra de emergencia', [0.46, 0.07, 2.02], [3.64, 3.25, 0], darkMetal, 0.03);
roundedBox(vehicle, 'Domo translúcido barra Whelen', [0.44, 0.16, 2.04], [3.64, 3.33, 0], clearDome, 0.06, 4);
for (let z = -0.88; z <= 0.89; z += 0.295) {
  roundedBox(vehicle, 'Módulo LED barra', [0.22, 0.10, 0.18], [3.66, 3.33, z], Math.abs(z) < 0.2 ? lightWhite : lightRed, 0.03);
}

// Parrilla frontal Spartan limpia (sin ranuras detrás de la barra LED ni de la placa EUD-536)
roundedBox(vehicle, 'Marco cromado parrilla', [0.10, 1.24, 1.56], [4.69, 1.98, 0], steel, 0.055, 4);
roundedBox(vehicle, 'Placa perforada parrilla', [0.05, 1.12, 1.42], [4.745, 1.96, 0], aluminum, 0.035, 3);

const capsuleGeo = new THREE.CapsuleGeometry(0.042, 0.18, 4, 8, 10);
for (const y of [1.54, 1.70, 1.86, 2.24, 2.38]) {
  for (const z of [-0.50, -0.25, 0, 0.25, 0.50]) {
    if (y >= 1.44 && y <= 1.82 && Math.abs(z) < 0.36) continue; // Hueco limpio para placa EUD-536
    const hole = new THREE.Mesh(capsuleGeo, black);
    hole.name = 'Ranura ovalada parrilla';
    hole.rotation.x = Math.PI / 2;
    hole.position.set(4.775, y, z);
    vehicle.add(hole);
  }
}

// Barra LED horizontal auxiliar central
roundedBox(vehicle, 'Carcasa barra LED parrilla', [0.075, 0.11, 1.18], [4.79, 2.06, 0], black, 0.022, 3);
roundedBox(vehicle, 'Lentes barra LED parrilla', [0.028, 0.07, 1.08], [4.828, 2.06, 0], lightAmber, 0.014, 2);

// Emblema superior SPARTAN ajustado dentro de la parrilla
addDecal(vehicle, 'Emblema SPARTAN parrilla', spartanLogoTex, [0.40, 0.125], [4.785, 2.52, 0], Math.PI / 2);

// Placa oficial frontal PERÚ / EUD-536 (sin ranuras detrás)
roundedBox(vehicle, 'Base placa frontal', [0.03, 0.27, 0.62], [4.775, 1.63, 0], steel, 0.015, 2);
addDecal(vehicle, 'Placa PERÚ EUD-536 frontal', plateTex, [0.58, 0.25], [4.794, 1.63, 0], Math.PI / 2, { transparent: false });

// Conjuntos ópticos dobles laterales
for (const side of [-1, 1]) {
  const z = side * 1.02;
  roundedBox(vehicle, 'Marco exterior óptico', [0.13, 0.70, 0.54], [4.68, 1.92, z], steel, 0.065, 4);
  roundedBox(vehicle, 'Fondo negro óptico', [0.07, 0.62, 0.46], [4.75, 1.92, z], black, 0.04, 3);
  roundedBox(vehicle, 'Lente rojo superior', [0.05, 0.15, 0.19], [4.79, 2.11, z - side * 0.105], lightRed, 0.025);
  roundedBox(vehicle, 'Lente ámbar superior', [0.05, 0.15, 0.19], [4.79, 2.11, z + side * 0.105], lightAmber, 0.025);
  for (const zz of [z - side * 0.105, z + side * 0.105]) {
    roundedBox(vehicle, 'Marco faro inferior', [0.06, 0.21, 0.19], [4.79, 1.82, zz], steel, 0.02);
    roundedBox(vehicle, 'Lente faro inferior', [0.035, 0.15, 0.14], [4.822, 1.82, zz], lightWhite, 0.018);
  }
}

// Parachoques cromado frontal extendido con cubierta diamantada, malacate y eslinga roja pegada al labio inferior
roundedBox(vehicle, 'Parachoques cromado frontal', [0.52, 0.35, 2.70], [4.93, 0.84, 0], steel, 0.09, 6);
roundedBox(vehicle, 'Cubierta diamantada parachoques', [0.48, 0.048, 2.62], [4.92, 1.025, 0], diamondMaterial, 0.022, 3);
roundedBox(vehicle, 'Hueco central malacate', [0.045, 0.15, 0.44], [5.19, 0.84, 0], black, 0.02, 2);
cylinder(vehicle, 'Rodillo malacate', 0.055, 0.055, 0.36, [5.20, 0.84, 0], steel, [Math.PI / 2, 0, 0], 18);

// Eslinga textil roja plana saliendo del malacate hacia abajo a la derecha (-Z), pegada al parachoques
const slingCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(5.20, 0.82, -0.04),
  new THREE.Vector3(5.21, 0.72, -0.18),
  new THREE.Vector3(5.19, 0.61, -0.38),
  new THREE.Vector3(5.16, 0.56, -0.54)
]);
const slingGeo = new THREE.TubeGeometry(slingCurve, 16, 0.020, 8, false);
slingGeo.translate(-5.20, -0.82, 0.04);
slingGeo.scale(0.55, 1.0, 1.0);
slingGeo.translate(5.20, 0.82, -0.04);
const slingMesh = new THREE.Mesh(slingGeo, redSling);
slingMesh.name = 'Eslinga roja malacate';
vehicle.add(slingMesh);
roundedBox(vehicle, 'Gancho cromado eslinga', [0.045, 0.045, 0.075], [5.15, 0.55, -0.58], steel, 0.012, 2);

// Boca cromada acompañante (+Z) y sirena con rejilla conductor (-Z)
cylinder(vehicle, 'Aro boca derecha', 0.12, 0.12, 0.06, [5.18, 0.84, 0.98], steel, [Math.PI / 2, 0, 0], 24);
cylinder(vehicle, 'Fondo boca derecha', 0.085, 0.085, 0.07, [5.186, 0.84, 0.98], black, [Math.PI / 2, 0, 0], 22);
cylinder(vehicle, 'Aro sirena izquierda', 0.14, 0.14, 0.06, [5.18, 0.84, -0.98], steel, [Math.PI / 2, 0, 0], 24);
cylinder(vehicle, 'Rejilla sirena izquierda', 0.11, 0.11, 0.07, [5.186, 0.84, -0.98], darkMetal, [Math.PI / 2, 0, 0], 22);
for (const rRing of [0.038, 0.072, 0.102]) {
  const gr = new THREE.Mesh(new THREE.TorusGeometry(rRing, 0.006, 6, 24), steel);
  gr.position.set(5.225, 0.84, -0.98);
  gr.rotation.y = Math.PI / 2;
  vehicle.add(gr);
}
for (const side of [-1, 1]) {
  roundedBox(vehicle, 'Reflector lateral parachoques', [0.16, 0.12, 0.038], [5.04, 0.84, side * 1.35], lightRed, 0.018);
}

// -----------------------------------------------------------------------------
// 6. MÓDULO DE BOMBA LEGEND SERIES (AMBOS LADOS + STICKERS HD + MÁSTIL)
// -----------------------------------------------------------------------------
const pump = new THREE.Group();
pump.name = 'Módulo de bomba Legend Series';
pump.position.x = 0.25;
vehicle.add(pump);

roundedBox(pump, 'Cuerpo estructural módulo bomba', [1.30, 2.26, 2.66], [0, 2.22, 0], darkMetal, 0.03, 3);
roundedBox(pump, 'Cubierta superior módulo bomba', [1.32, 0.12, 2.68], [0, 3.38, 0], diamondMaterial, 0.025, 3);

// Mástil telescópico de iluminación en esquina trasera izquierda de cabina (ajustado al perfil real)
rod(pump, 'Mástil telescópico iluminación', [0.60, 1.56, -1.30], [0.60, 3.68, -1.30], 0.032, steel, 14);
for (const ay of [1.85, 2.65, 3.30]) {
  roundedBox(pump, 'Abrazadera mástil', [0.10, 0.065, 0.10], [0.60, ay, -1.27], aluminum, 0.015, 2);
}
roundedBox(pump, 'Carcasa reflector superior', [0.20, 0.16, 0.30], [0.60, 3.74, -1.30], darkMetal, 0.025, 3);
roundedBox(pump, 'Cabezal reflector superior', [0.22, 0.12, 0.26], [0.62, 3.73, -1.31], lightWhite, 0.02, 2);

// LADO CONDUCTOR (-Z): Panel de bomba Legend Series
roundedBox(pump, 'Marco perimetral panel bomba', [1.28, 1.72, 0.075], [0, 2.16, -1.34], steel, 0.03, 3);
roundedBox(pump, 'Tablero inoxidable bomba', [1.18, 1.60, 0.035], [0, 2.16, -1.38], aluminum, 0.02, 3);

const curtainGeo = new THREE.PlaneGeometry(0.42, 0.44, 8, 10);
const cPos = curtainGeo.attributes.position;
for (let i = 0; i < cPos.count; i++) {
  cPos.setZ(i, 0.022 * Math.sin(((cPos.getX(i) + 0.21) * Math.PI * 8) / 0.42));
}
curtainGeo.computeVertexNormals();
const curtain = new THREE.Mesh(curtainGeo, new THREE.MeshStandardMaterial({ color: '#b82826', roughness: 0.9, side: THREE.DoubleSide }));
curtain.name = 'Lona roja crosslays bomba';
curtain.position.set(0.39, 3.24, -1.372);
pump.add(curtain);

// Fondo oscuro del compartimento superior de crosslays (evita ver huecos laterales)
roundedBox(pump, 'Cajón superior bomba', [1.26, 0.46, 2.66], [0, 3.25, 0], darkMetal, 0.02, 2);
// Puerta superior diamantada + stickers "SPARTAN LEGEND SERIES" y "PERÚ — PROGRESO PARA TODOS"
roundedBox(pump, 'Marco negro puerta superior bomba', [0.76, 0.46, 0.045], [-0.24, 3.24, -1.34], black, 0.018, 3);
roundedBox(pump, 'Puerta diamantada superior bomba', [0.70, 0.40, 0.035], [-0.24, 3.24, -1.372], diamondMaterial, 0.016, 3);
addDecal(pump, 'Sticker SPARTAN LEGEND SERIES', spartanLegendTex, [0.60, 0.10], [-0.24, 3.36, -1.394], Math.PI);
addDecal(pump, 'Sticker PERÚ Progreso para todos', peruProgresoTex, [0.58, 0.18], [-0.24, 3.16, -1.394], Math.PI);

// Gobernador digital, 6 manómetros, etiquetas de color, descargas, succión maestra 6", palanca y 5 drenajes
roundedBox(pump, 'Marco gobernador digital', [0.42, 0.24, 0.038], [-0.32, 2.80, -1.405], black, 0.018, 2);
roundedBox(pump, 'Pantalla gobernador digital', [0.34, 0.14, 0.015], [-0.32, 2.82, -1.425], mat('#1e3842', 0.2, 0.2), 0.01, 2);
for (let i = 0; i < 4; i++) {
  cylinder(pump, 'Botón gobernador', 0.015, 0.015, 0.018, [-0.44 + i * 0.08, 2.72, -1.428], i % 2 ? lightAmber : lightBlue, [Math.PI / 2, 0, 0], 10);
}
for (let i = 0; i < 6; i++) {
  const gx = 0.44 - i * 0.175;
  cylinder(pump, 'Aro manómetro', 0.072, 0.072, 0.038, [gx, 2.50, -1.405], steel, [Math.PI / 2, 0, 0], 24);
  cylinder(pump, 'Esfera manómetro', 0.054, 0.054, 0.042, [gx, 2.50, -1.41], white, [Math.PI / 2, 0, 0], 22);
  rod(pump, 'Aguja manómetro', [gx, 2.50, -1.434], [gx + 0.02, 2.525, -1.434], 0.004, redDark, 6);
}
const tagColors = [mat('#e86420', 0.4, 0.1), lightRed, safetyYellow, lightBlue, greenTag, white];
for (let i = 0; i < 6; i++) {
  roundedBox(pump, 'Etiqueta válvula', [0.135, 0.042, 0.018], [0.44 - i * 0.175, 2.34, -1.405], tagColors[i], 0.007, 2);
}
for (const dx of [0.22, -0.14]) {
  cylinder(pump, 'Boca descarga 2.5"', 0.078, 0.078, 0.09, [dx, 2.16, -1.435], steel, [Math.PI / 2, 0, 0], 22);
  cylinder(pump, 'Tapón descarga 2.5"', 0.058, 0.058, 0.11, [dx, 2.16, -1.46], aluminum, [Math.PI / 2, 0, 0], 20);
}
cylinder(pump, 'Aro boca succión maestra', 0.20, 0.20, 0.085, [0.28, 1.74, -1.435], steel, [Math.PI / 2, 0, 0], 32);
cylinder(pump, 'Tapa rejilla roja succión', 0.168, 0.168, 0.10, [0.28, 1.74, -1.45], redDark, [Math.PI / 2, 0, 0], 28);
roundedBox(pump, 'Aleta succión maestra', [0.42, 0.05, 0.032], [0.28, 1.74, -1.50], steel, 0.012, 2);
cylinder(pump, 'Boca inferior central', 0.09, 0.09, 0.11, [-0.14, 1.68, -1.45], darkMetal, [Math.PI / 2, 0, 0], 22);
box(pump, 'Ranura palanca bomba', [0.038, 0.34, 0.025], [-0.34, 1.72, -1.405], black);
rod(pump, 'Palanca selectora bomba', [-0.34, 1.74, -1.405], [-0.34, 1.54, -1.51], 0.016, steel, 10);
roundedBox(pump, 'Pomo palanca bomba', [0.055, 0.055, 0.055], [-0.34, 1.52, -1.52], black, 0.018, 2);
for (let i = 0; i < 5; i++) {
  cylinder(pump, 'Válvula drenaje', 0.035, 0.035, 0.065, [0.36 - i * 0.175, 1.44, -1.425], steel, [Math.PI / 2, 0, 0], 14);
}
roundedBox(pump, 'Luz roja paso panel', [0.16, 0.065, 0.032], [0.32, 1.54, -1.405], lightRed, 0.014, 2);
// Escalón diamantado ajustado para NO chocar con LC ni con el paño delantero
roundedBox(pump, 'Escalón diamantado panel bomba', [1.22, 0.12, 0.44], [-0.02, 1.00, -1.44], diamondMaterial, 0.028, 3);

// LADO ACOMPAÑANTE (+Z)
roundedBox(pump, 'Panel diamantado derecho bomba', [1.28, 0.46, 0.055], [0, 3.24, 1.34], diamondMaterial, 0.02, 3);
roundedBox(pump, 'Lona crosslay derecha', [0.42, 0.44, 0.038], [0.38, 3.24, 1.37], burgundy, 0.018, 2);
roundedBox(pump, 'Marco inoxidable bomba derecha', [1.26, 1.72, 0.075], [0, 2.16, 1.34], steel, 0.03, 3);
roundedBox(pump, 'Tablero acero bomba derecha', [1.16, 1.58, 0.035], [0, 2.16, 1.38], aluminum, 0.02, 3);
cylinder(pump, 'Toma maestra derecha', 0.19, 0.19, 0.09, [0.05, 1.76, 1.425], darkMetal, [Math.PI / 2, 0, 0], 28);
cylinder(pump, 'Tapón cromado toma derecha', 0.155, 0.155, 0.11, [0.05, 1.76, 1.45], steel, [Math.PI / 2, 0, 0], 26);
cylinder(pump, 'Descarga auxiliar derecha', 0.075, 0.075, 0.09, [-0.28, 2.26, 1.425], steel, [Math.PI / 2, 0, 0], 20);
roundedBox(pump, 'Escalón diamantado derecho bomba', [1.22, 0.12, 0.38], [-0.02, 1.00, 1.42], diamondMaterial, 0.028, 3);

// -----------------------------------------------------------------------------
// 7. CONJUNTO POSTERIOR REAL: CHEVRONES ^, B1 (202), BL/BR, 6 CONOS, ESCALERA PLEGABLE
// -----------------------------------------------------------------------------
const rearGroup = new THREE.Group();
rearGroup.name = 'Conjunto posterior M202-1';
vehicle.add(rearGroup);

// Fondo amarillo segmentado alrededor de B1 (|z|<0.52, y 1.06..2.14), BL (z -0.92..-0.56, y 1.91..2.89), BR (z 0.56..0.92, y 1.91..2.89)
roundedBox(rearGroup, 'Fondo amarillo superior', [0.04, 0.32, 2.58], [-5.51, 3.06, 0], safetyYellow, 0.012, 2);
roundedBox(rearGroup, 'Fondo amarillo centro sup', [0.04, 0.76, 1.08], [-5.51, 2.54, 0], safetyYellow, 0.012, 2);
for (const sideZ of [-1, 1]) {
  roundedBox(rearGroup, 'Fondo amarillo lat bajo', [0.04, 0.85, 0.74], [-5.51, 1.475, sideZ * 0.91], safetyYellow, 0.012, 2);
  roundedBox(rearGroup, 'Columna amarilla exterior', [0.04, 1.04, 0.36], [-5.51, 2.40, sideZ * 1.11], safetyYellow, 0.01, 2);
}

function addClippedRearChevron(z0, y0, z1, y1, width, material) {
  const zMin = -1.26, zMax = 1.26, yMin = 1.06, yMax = 3.18;
  let t0 = 0, t1 = 1;
  const dz = z1 - z0, dy = y1 - y0;
  for (const [p, q] of [[-dz, z0 - zMin], [dz, zMax - z0], [-dy, y0 - yMin], [dy, yMax - y0]]) {
    if (Math.abs(p) < 1e-6) { if (q < 0) return; }
    else {
      const r = q / p;
      if (p < 0) { if (r > t1) return; if (r > t0) t0 = r; }
      else { if (r < t0) return; if (r < t1) t1 = r; }
    }
  }
  const steps = 18;
  for (let s = 0; s < steps; s++) {
    const a = t0 + ((t1 - t0) * s) / steps;
    const b = t0 + ((t1 - t0) * (s + 1)) / steps;
    const mz = z0 + 0.5 * (a + b) * dz;
    const my = y0 + 0.5 * (a + b) * dy;
    const inB1 = Math.abs(mz) < 0.55 && my >= 1.04 && my <= 2.16;
    const inBL = mz >= -0.94 && mz <= -0.54 && my >= 1.89 && my <= 2.91;
    const inBR = mz >= 0.54 && mz <= 0.94 && my >= 1.89 && my <= 2.91;
    if (inB1 || inBL || inBR) continue;
    const p1 = new THREE.Vector3(-5.534, y0 + a * dy, z0 + a * dz);
    const p2 = new THREE.Vector3(-5.534, y0 + b * dy, z0 + b * dz);
    const d = p2.clone().sub(p1);
    if (d.length() < 0.02) continue;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.022, d.length() + 0.015, width), material);
    mesh.name = 'Chevron posterior';
    mesh.position.copy(p1.add(p2).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    rearGroup.add(mesh);
  }
}

for (let offset = -0.75; offset <= 2.25; offset += 0.36) {
  addClippedRearChevron(-1.30, 1.05 + offset, 0.0, 2.35 + offset, 0.16, redLight);
  addClippedRearChevron(1.30, 1.05 + offset, 0.0, 2.35 + offset, 0.16, redLight);
}

roundedBox(rearGroup, 'Cantonera superior posterior', [0.12, 0.16, 2.66], [-5.46, 3.28, 0], diamondMaterial, 0.03, 3);
addDecal(rearGroup, 'Emblema trasero SPARTAN LEGEND', spartanLegendTex, [0.56, 0.095], [-5.555, 2.96, 0], -Math.PI / 2);
roundedBox(rearGroup, 'Carcasa barra LED trasera', [0.05, 0.078, 0.94], [-5.545, 2.36, 0], darkMetal, 0.016, 2);
roundedBox(rearGroup, 'Barra LED horizontal trasera', [0.04, 0.048, 0.88], [-5.565, 2.36, 0], lightWhite, 0.012, 2);

// Persiana posterior central B1 (con "202" reflectante panal dorado mapeado UV por lamas)
const b1Meta = compartmentMeta.find((m) => m.id === 'B1');
(function buildRearRollupB1(c) {
  const w = c.width, h = c.height, yBottom = c.y - h / 2, yTop = c.y + h / 2, outerX = c.x;
  roundedBox(rearGroup, 'Marco sup B1', [0.055, 0.055, w + 0.08], [outerX, yTop + 0.018, 0], darkMetal, 0.012, 2);
  roundedBox(rearGroup, 'Marco inf B1', [0.055, 0.045, w + 0.08], [outerX, yBottom - 0.01, 0], darkMetal, 0.012, 2);
  for (const sz of [-1, 1]) {
    roundedBox(rearGroup, 'Marco lat B1', [0.055, h + 0.05, 0.05], [outerX, c.y, sz * (w / 2 + 0.018)], darkMetal, 0.012, 2);
  }
  const backB1 = box(rearGroup, 'Fondo interior B1', [0.05, h - 0.04, w - 0.04], [outerX + 0.42, c.y, 0], interiorMat);
  backB1.userData.compartmentId = 'B1';
  selectableDoors.push(backB1);
  box(rearGroup, 'Pared izq interior B1', [0.42, h - 0.04, 0.04], [outerX + 0.21, c.y, -w / 2 + 0.02], interiorMat);
  box(rearGroup, 'Pared der interior B1', [0.42, h - 0.04, 0.04], [outerX + 0.21, c.y, w / 2 - 0.02], interiorMat);
  box(rearGroup, 'Techo interior B1', [0.42, 0.04, w - 0.04], [outerX + 0.21, yTop - 0.02, 0], interiorMat);
  box(rearGroup, 'Piso interior B1', [0.42, 0.04, w - 0.04], [outerX + 0.21, yBottom + 0.02, 0], aluminum);
  box(rearGroup, 'Tira LED interior B1', [0.025, 0.022, w - 0.16], [outerX + 0.16, yTop - 0.045, 0], lightWhite, false, false);
  cylinder(rearGroup, 'Tambor enrollador B1', 0.07, 0.07, w - 0.06, [outerX + 0.10, yTop - 0.08, 0], darkMetal, [Math.PI / 2, 0, 0], 16);

  for (const sy of c.shelves) {
    roundedBox(rearGroup, 'Bandeja interior B1', [0.34, 0.038, w - 0.12], [outerX + 0.22, sy, 0], aluminum, 0.01, 2);
  }

  const movingParts = [];
  const slatsCount = 18;
  const pitch = (h - 0.08) / slatsCount;
  const topClipY = yTop - 0.035;
  const b1DecalMat = decalMat(rear202Tex, { alphaTest: 0.05, roughness: 0.30 });
  const yNumMin = 1.48, yNumMax = 1.98, numH = yNumMax - yNumMin, numW = 0.86;

  for (let k = 0; k < slatsCount; k++) {
    const baseY = yBottom + 0.07 + (k + 0.5) * pitch;
    const isWhiteStripe = baseY >= 1.24 && baseY <= 1.33;
    const slat = roundedBox(rearGroup, `Lama B1 #${k}`, [0.03, pitch * 0.89, w - 0.04], [outerX - 0.018, baseY, 0], isWhiteStripe ? white : (k % 2 ? redDark : red), 0.007, 2);
    slat.userData.compartmentId = 'B1';
    selectableDoors.push(slat);
    movingParts.push({ mesh: slat, baseY });

    // Tira UV del número "202" dorado reflectante sobre las lamas medias
    const sBot = baseY - (pitch * 0.92) / 2;
    const sTop = baseY + (pitch * 0.92) / 2;
    const y0 = Math.max(sBot, yNumMin), y1 = Math.min(sTop, yNumMax);
    if (y1 > y0 + 0.002) {
      const sg = new THREE.PlaneGeometry(numW, y1 - y0);
      const uv = sg.attributes.uv;
      const vB = (y0 - yNumMin) / numH, vT = (y1 - yNumMin) / numH;
      uv.setXY(0, 0, vT); uv.setXY(1, 1, vT); uv.setXY(2, 0, vB); uv.setXY(3, 1, vB);
      uv.needsUpdate = true;
      const sm = new THREE.Mesh(sg, b1DecalMat);
      sm.name = `Número 202 B1 #${k}`;
      sm.position.set(outerX - 0.036, (y0 + y1) / 2, 0);
      sm.rotation.y = -Math.PI / 2;
      sm.userData.compartmentId = 'B1';
      rearGroup.add(sm);
      selectableDoors.push(sm);
      movingParts.push({ mesh: sm, baseY: (y0 + y1) / 2 });
    }
  }

  const barBaseY = yBottom + 0.04;
  const bottomBar = roundedBox(rearGroup, 'Barra inferior B1', [0.042, 0.06, w - 0.03], [outerX - 0.022, barBaseY, 0], aluminum, 0.012, 2);
  bottomBar.userData.compartmentId = 'B1'; selectableDoors.push(bottomBar);
  movingParts.push({ mesh: bottomBar, baseY: barBaseY, keepVisible: true });

  const handle = roundedBox(rearGroup, 'Tirador B1', [0.038, 0.038, 0.38], [outerX - 0.046, barBaseY + 0.01, 0], steel, 0.01, 2);
  handle.userData.compartmentId = 'B1'; selectableDoors.push(handle);
  movingParts.push({ mesh: handle, baseY: barBaseY + 0.01, keepVisible: true });

  const label = makeLabel('B1', [outerX - 0.32, yTop + 0.14, 0], [-1, 0, 0]);
  doorRecords.set('B1', { type: 'rollup', movingParts, maxTravel: h - 0.14, topClipY, side: 1, open: false, progress: 0, label });
})(b1Meta);

// Gabinetes verticales diamantados posteriores BL y BR (huecos, abatibles hacia afuera)
for (const c of compartmentMeta.filter((m) => m.type === 'hinged-rear')) {
  const sideZ = Math.sign(c.z);
  const yTop = c.y + c.height / 2, yBot = c.y - c.height / 2;
  roundedBox(rearGroup, `Marco sup ${c.id}`, [0.05, 0.045, c.width + 0.06], [c.x, yTop + 0.012, c.z], darkMetal, 0.012, 2);
  roundedBox(rearGroup, `Marco inf ${c.id}`, [0.05, 0.045, c.width + 0.06], [c.x, yBot - 0.012, c.z], darkMetal, 0.012, 2);
  for (const sz of [-1, 1]) {
    roundedBox(rearGroup, `Marco lat ${c.id}`, [0.05, c.height + 0.05, 0.045], [c.x, c.y, c.z + sz * (c.width / 2 + 0.012)], darkMetal, 0.012, 2);
  }
  const cavity = box(rearGroup, `Fondo gabinete ${c.id}`, [0.04, c.height - 0.03, c.width - 0.03], [c.x + 0.30, c.y, c.z], interiorMat);
  cavity.userData.compartmentId = c.id; selectableDoors.push(cavity);
  box(rearGroup, `Pared izq ${c.id}`, [0.30, c.height - 0.03, 0.025], [c.x + 0.15, c.y, c.z - c.width / 2 + 0.012], interiorMat);
  box(rearGroup, `Pared der ${c.id}`, [0.30, c.height - 0.03, 0.025], [c.x + 0.15, c.y, c.z + c.width / 2 - 0.012], interiorMat);
  box(rearGroup, `Techo ${c.id}`, [0.30, 0.025, c.width - 0.03], [c.x + 0.15, yTop - 0.012, c.z], interiorMat);
  box(rearGroup, `Piso ${c.id}`, [0.30, 0.025, c.width - 0.03], [c.x + 0.15, yBot + 0.012, c.z], aluminum);
  for (const sy of c.shelves) {
    roundedBox(rearGroup, `Bandeja ${c.id}`, [0.24, 0.03, c.width - 0.06], [c.x + 0.15, sy, c.z], aluminum, 0.008, 2);
  }

  const pivot = new THREE.Group();
  pivot.position.set(c.x - 0.03, c.y, c.z + sideZ * (c.width / 2));
  rearGroup.add(pivot);
  const door = roundedBox(pivot, `Puerta diamantada ${c.id}`, [0.042, c.height, c.width], [0, 0, -sideZ * (c.width / 2)], diamondMaterial, 0.018, 3);
  door.userData.compartmentId = c.id; selectableDoors.push(door);
  roundedBox(pivot, `Manija ${c.id}`, [0.04, 0.14, 0.045], [-0.03, -0.28, -sideZ * (c.width - 0.07)], steel, 0.012, 2);

  const label = makeLabel(c.id, [c.x - 0.28, yTop + 0.22, c.z], [-1, 0, 0]);
  doorRecords.set(c.id, { type: 'hinged', pivot, openAngle: sideZ * 1.15, side: sideZ, open: false, angle: 0, label });
}

// Toma trasera y manguera guinda (z = +0.34, y = 2.44 — completamente libre de BR y B1)
cylinder(rearGroup, 'Base toma posterior', 0.11, 0.11, 0.08, [-5.56, 2.44, 0.34], darkMetal, [0, 0, Math.PI / 2], 22);
cylinder(rearGroup, 'Acople cromado toma', 0.082, 0.082, 0.12, [-5.63, 2.44, 0.34], aluminum, [0, 0, Math.PI / 2], 22);
cylinder(rearGroup, 'Codo negro toma', 0.072, 0.072, 0.14, [-5.72, 2.44, 0.34], black, [0, 0, Math.PI / 2], 20);
const hoseCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-5.30, 3.36, 0.48),
  new THREE.Vector3(-5.60, 3.20, 0.44),
  new THREE.Vector3(-5.74, 2.86, 0.38),
  new THREE.Vector3(-5.76, 2.50, 0.35),
  new THREE.Vector3(-5.73, 2.44, 0.34)
]);
const hoseMesh = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 26, 0.06, 14, false), burgundy);
hoseMesh.name = 'Manguera posterior conectada';
hoseMesh.castShadow = true;
rearGroup.add(hoseMesh);

// Soportes cromados derechos, advertencia y placa trasera PERÚ / EUD-536 (sin tocar pilotos ni B1)
roundedBox(rearGroup, 'Soporte derecho superior', [0.10, 0.12, 0.12], [-5.59, 2.08, 1.11], steel, 0.018, 2);
roundedBox(rearGroup, 'Soporte derecho inferior', [0.10, 0.12, 0.12], [-5.59, 1.54, 0.78], steel, 0.018, 2);
addDecal(rearGroup, 'Etiqueta precaución trasera', warnTex, [0.24, 0.085], [-5.545, 2.52, 1.11], -Math.PI / 2, { transparent: false });
roundedBox(rearGroup, 'Base placa posterior', [0.025, 0.18, 0.36], [-5.545, 1.13, 0.78], steel, 0.012, 2);
addDecal(rearGroup, 'Placa PERÚ EUD-536 posterior', plateTex, [0.34, 0.16], [-5.562, 1.13, 0.78], -Math.PI / 2, { transparent: false });

// Plataforma y parachoques trasero
roundedBox(rearGroup, 'Plataforma posterior diamantada', [0.56, 0.11, 2.72], [-5.71, 0.92, 0], diamondMaterial, 0.028, 3);
roundedBox(rearGroup, 'Parachoques trasero acero', [0.22, 0.15, 2.76], [-5.89, 0.80, 0], steel, 0.04, 4);

// 6 CONOS DE SEGURIDAD APILADOS (esquina izquierda de la plataforma trasera)
const coneGroup = new THREE.Group();
coneGroup.name = 'Pila de 6 conos de seguridad';
rearGroup.add(coneGroup);
for (let k = 0; k < 6; k++) {
  const by = 0.992 + k * 0.032;
  roundedBox(coneGroup, `Base cono #${k + 1}`, [0.28, 0.022, 0.28], [-5.76, by, -0.68], coneOrange, 0.006, 2);
  if (k < 5) {
    box(coneGroup, `Separador sombra cono #${k + 1}`, [0.26, 0.008, 0.26], [-5.76, by + 0.016, -0.68], mat('#6b2208', 0.9, 0), false, false);
  }
}
// Cuerpo cónico naranja sobre la 6.ª base con doble banda reflectante blanca
cylinder(coneGroup, 'Cuerpo cono vial', 0.036, 0.122, 0.58, [-5.76, 1.445, -0.68], coneOrange, [0, 0, 0], 24);
cylinder(coneGroup, 'Banda reflectante sup cono', 0.060, 0.075, 0.095, [-5.76, 1.56, -0.68], white, [0, 0, 0], 24);
cylinder(coneGroup, 'Banda reflectante inf cono', 0.082, 0.094, 0.075, [-5.76, 1.41, -0.68], white, [0, 0, 0], 24);

// ESCALERA TRASERA PLEGABLE E INTERACTIVA (tramo fijo sup + bastidor + tramo inferior articulado y extensible)
const ladderState = { open: false, progress: 0 };
const ladderGroup = new THREE.Group();
ladderGroup.name = 'Escalera trasera plegable';
rearGroup.add(ladderGroup);

function tagLadder(mesh) {
  mesh.userData.isLadder = true;
  interactiveExtras.push(mesh);
  return mesh;
}

// Tramo superior fijo (y = 1.98..3.42) y bastidor de anclaje inferior (y = 1.04..1.98)
for (const lz of [-1.25, -0.99]) {
  tagLadder(roundedBox(ladderGroup, 'Larguero sup escalera', [0.055, 1.46, 0.024], [-5.60, 2.71, lz], aluminum, 0.008, 2));
  tagLadder(roundedBox(ladderGroup, 'Riel base inf escalera', [0.048, 0.96, 0.022], [-5.59, 1.52, lz], steel, 0.007, 2));
}
for (let ly = 2.08; ly <= 3.36; ly += 0.30) {
  tagLadder(roundedBox(ladderGroup, 'Peldaño fijo escalera', [0.045, 0.022, 0.28], [-5.61, ly, -1.12], steel, 0.006, 2));
}
// Soportes superiores y bisagras centrales
for (const hy of [1.98, 3.22]) {
  for (const lz of [-1.25, -0.99]) {
    tagLadder(roundedBox(ladderGroup, 'Soporte escalera', [0.08, 0.05, 0.04], [-5.56, hy, lz], darkMetal, 0.008, 2));
  }
}
for (const lz of [-1.27, -0.97]) {
  tagLadder(cylinder(ladderGroup, 'Eje bisagra plegable', 0.026, 0.026, 0.036, [-5.66, 1.98, lz], darkMetal, [Math.PI / 2, 0, 0], 14));
}

// Tramo inferior móvil plegable (plegado: cuelga vertical paralelo frente a 1.04..1.98; desplegado: inclina hacia atrás y extiende al suelo)
const ladderPivot = new THREE.Group();
ladderPivot.name = 'Tramo articulado escalera';
ladderPivot.position.set(-5.67, 1.98, -1.12);
ladderGroup.add(ladderPivot);

for (const sz of [-0.14, 0.14]) {
  tagLadder(roundedBox(ladderPivot, 'Larguero plegable', [0.068, 0.96, 0.026], [-0.02, -0.48, sz], aluminum, 0.01, 2));
  tagLadder(roundedBox(ladderPivot, 'Tope goma escalera', [0.075, 0.045, 0.03], [-0.02, -0.96, sz], black, 0.008, 2));
}
for (const ry of [-0.16, -0.44, -0.72]) {
  tagLadder(roundedBox(ladderPivot, 'Peldaño plegable', [0.055, 0.026, 0.28], [-0.02, ry, 0], steel, 0.007, 2));
}

// Dos tramos telescópicos anidados que bajan sin huecos hasta el suelo cuando se despliega la escalera
const ladderExt1 = new THREE.Group();
ladderExt1.name = 'Extensión telescópica intermedia';
ladderPivot.add(ladderExt1);
for (const sz of [-0.118, 0.118]) {
  tagLadder(roundedBox(ladderExt1, 'Larguero extensible intermedio', [0.052, 0.94, 0.022], [-0.02, -0.47, sz], steel, 0.007, 2));
}
for (const ry of [-0.20, -0.50, -0.80]) {
  tagLadder(roundedBox(ladderExt1, 'Peldaño extensible intermedio', [0.044, 0.022, 0.236], [-0.02, ry, 0], aluminum, 0.006, 2));
}

const ladderExt2 = new THREE.Group();
ladderExt2.name = 'Extensión telescópica inferior';
ladderExt1.add(ladderExt2);
for (const sz of [-0.098, 0.098]) {
  tagLadder(roundedBox(ladderExt2, 'Larguero extensible inferior', [0.044, 0.94, 0.020], [-0.02, -0.47, sz], aluminum, 0.007, 2));
  tagLadder(roundedBox(ladderExt2, 'Zapata suelo escalera', [0.088, 0.04, 0.045], [-0.02, -0.95, sz], rubber, 0.008, 2));
}
for (const ry of [-0.26, -0.56, -0.84]) {
  tagLadder(roundedBox(ladderExt2, 'Peldaño extensible inferior', [0.038, 0.022, 0.196], [-0.02, ry, 0], steel, 0.006, 2));
}

// Pilotos posteriores triples, balizas y focos buscahuellas
for (const z of [-1.13, 1.13]) {
  roundedBox(rearGroup, 'Marco óptico posterior', [0.095, 0.56, 0.25], [-5.575, 1.48, z], steel, 0.035, 3);
  roundedBox(rearGroup, 'Fondo óptico posterior', [0.045, 0.49, 0.20], [-5.61, 1.48, z], black, 0.025, 2);
  roundedBox(rearGroup, 'Luz roja posterior', [0.04, 0.145, 0.165], [-5.625, 1.63, z], lightRed, 0.02);
  roundedBox(rearGroup, 'Luz ámbar posterior', [0.04, 0.13, 0.165], [-5.625, 1.48, z], lightAmber, 0.02);
  roundedBox(rearGroup, 'Luz blanca posterior', [0.04, 0.13, 0.165], [-5.625, 1.33, z], lightWhite, 0.02);
  roundedBox(rearGroup, 'Luz esquina plataforma', [0.075, 0.11, 0.16], [-5.87, 0.86, Math.sign(z) * 1.32], lightRed, 0.02);

  cylinder(rearGroup, 'Baliza roja posterior', 0.115, 0.115, 0.15, [-5.28, 3.55, z], lightRed, [0, 0, 0], 22);
  cylinder(rearGroup, 'Foco buscahuellas', 0.115, 0.095, 0.12, [-5.50, 3.58, Math.sign(z) * 1.02], steel, [0, 0, Math.PI / 2], 18);
  cylinder(rearGroup, 'Lente foco buscahuellas', 0.095, 0.095, 0.025, [-5.555, 3.58, Math.sign(z) * 1.02], lightWhite, [0, 0, Math.PI / 2], 18);
}

// -----------------------------------------------------------------------------
// 8. INTERACCIÓN TOGGLE COMPLETA, ESCALERA, CÁMARA, INVENTARIO Y ANIMACIÓN
// -----------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;

function toggleLadder() {
  ladderState.open = !ladderState.open;
  const txt = document.getElementById('ladder-text');
  const btn = document.getElementById('toggle-ladder');
  if (txt) txt.textContent = ladderState.open ? 'Plegar escalera' : 'Desplegar escalera';
  if (btn) btn.classList.toggle('active-tool', ladderState.open);
  notify(ladderState.open ? 'Escalera trasera desplegada.' : 'Escalera trasera plegada.');
}

function toggleSelectedDoor() {
  if (!selectedId) return;
  const rec = doorRecords.get(selectedId);
  if (!rec) return;
  rec.open = !rec.open;
  renderDetails();
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY };
});

renderer.domElement.addEventListener('pointerup', (e) => {
  if (!pointerDown) return;
  const moved = Math.hypot(e.clientX - pointerDown.x, e.clientY - pointerDown.y);
  pointerDown = null;
  if (moved > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  // Primero comprobar si el usuario hizo clic en la escalera plegable trasera
  const allInteractive = [...interactiveExtras, ...selectableDoors];
  const hits = raycaster.intersectObjects(allInteractive, true);
  if (!hits.length) return;

  let obj = hits[0].object;
  while (obj) {
    if (obj.userData.isLadder) {
      toggleLadder();
      return;
    }
    if (obj.userData.compartmentId) {
      const id = obj.userData.compartmentId;
      const rec = doorRecords.get(id);
      if (rec) {
        const nextOpen = !rec.open;
        selectCompartment(id, nextOpen, nextOpen);
      }
      return;
    }
    obj = obj.parent;
  }
});

function renderCompartmentButtons() {
  compartmentList.innerHTML = '';
  compartmentMeta.forEach((c) => {
    const record = data.compartments[c.id] || { items: [] };
    const rec = doorRecords.get(c.id);
    const isOpen = !!rec?.open;
    const btn = document.createElement('button');
    btn.className = 'compartment-button';
    if (selectedId === c.id) btn.classList.add('selected');
    if (isOpen) btn.classList.add('is-open');
    if (record.items?.length) btn.classList.add('has-items');
    btn.innerHTML = `<strong>${c.id}</strong><small>${isOpen ? 'ABIERTA' : `${record.items?.length || 0} EQ.`}</small><i class="mini-dot"></i>`;
    btn.title = `${c.id} · ${c.label} (${isOpen ? 'clic para cerrar' : 'clic para abrir'})`;
    btn.addEventListener('click', () => {
      const nextOpen = !isOpen;
      selectCompartment(c.id, nextOpen, true);
    });
    compartmentList.appendChild(btn);
  });
}

function renderDetails() {
  if (!selectedId) {
    detailEmpty.hidden = false;
    detailContent.hidden = true;
    renderCompartmentButtons();
    return;
  }
  const c = data.compartments[selectedId];
  const meta = compartmentMeta.find((m) => m.id === selectedId);
  if (!c) return;
  detailEmpty.hidden = true;
  detailContent.hidden = false;
  document.getElementById('detail-title').textContent = selectedId;
  document.getElementById('detail-side-label').textContent = `${meta?.label || c.side}`.toUpperCase();
  const rec = doorRecords.get(selectedId);
  const isOpen = rec?.open ?? false;
  const noun = rec?.type === 'rollup' ? 'Persiana' : 'Puerta';
  const state = document.getElementById('door-state');
  state.classList.toggle('closed', !isOpen);
  state.innerHTML = `<span></span> ${noun} ${isOpen ? 'abierta' : 'cerrada'}`;
  const actionLabel = `${isOpen ? 'Cerrar' : 'Abrir'} ${noun.toLowerCase()} virtual`;
  const bottomBtn = document.getElementById('close-door-button');
  const quickBtn = document.getElementById('quick-toggle-door');
  if (bottomBtn) bottomBtn.textContent = actionLabel;
  if (quickBtn) quickBtn.textContent = actionLabel;

  notesInput.value = c.notes || '';
  inventoryList.innerHTML = '';
  (c.items || []).forEach((item, index) => {
    const li = document.createElement('li');
    const name = document.createElement('span');
    name.textContent = item.name;
    const del = document.createElement('button');
    del.className = 'delete-item';
    del.type = 'button';
    del.textContent = '×';
    del.title = 'Eliminar equipo';
    del.addEventListener('click', () => {
      c.items.splice(index, 1);
      persist();
      renderDetails();
    });
    li.append(name, del);
    inventoryList.appendChild(li);
  });
  noItems.style.display = c.items?.length ? 'none' : 'block';
  itemCount.textContent = `${c.items?.length || 0} EQUIPOS`;
  renderCompartmentButtons();
}

let cameraTargetMotion = null;
function selectCompartment(id, shouldOpen = true, moveCamera = true) {
  selectedId = id;
  const rec = doorRecords.get(id);
  const c = compartmentMeta.find((v) => v.id === id);
  if (rec) rec.open = !!shouldOpen;
  if (rec && c && moveCamera) {
    let target, cameraPos;
    if (c.side === 'Posterior') {
      target = new THREE.Vector3(-5.3, c.y, c.z * 0.4);
      cameraPos = new THREE.Vector3(-10.2, c.y + 0.9, c.z < 0 ? -1.8 : (c.z > 0 ? 1.8 : 0.3));
    } else {
      const zSign = Math.sign(c.z);
      target = new THREE.Vector3(c.x, c.y - 0.1, zSign * 1.25);
      cameraPos = new THREE.Vector3(c.x + 0.6, c.y + 0.7, zSign * 6.4);
    }
    cameraTargetMotion = { target, camera: cameraPos };
  }
  document.getElementById('selection-readout').textContent = `CASILLERO ${id} · ${rec?.open ? 'ABIERTA' : 'CERRADA'} (${c?.label || ''})`;
  document.getElementById('viewport-view-label').textContent = `CASILLERO ${id} · ${c?.side.toUpperCase() || ''}`;
  renderDetails();
}

function setView(view) {
  const presets = {
    '3d': { pos: [10.8, 5.0, -12.6], target: [-0.35, 1.85, 0], label: 'VISTA 3D · MODELO ESTRUCTURAL M202-1' },
    driver: { pos: [-0.3, 3.4, -15.8], target: [-0.3, 1.85, 0], label: 'LATERAL · LADO CONDUCTOR' },
    passenger: { pos: [-0.3, 3.4, 15.8], target: [-0.3, 1.85, 0], label: 'LATERAL · LADO ACOMPAÑANTE' },
    front: { pos: [13.5, 3.8, 0], target: [0.0, 1.85, 0], label: 'VISTA FRONTAL' },
    rear: { pos: [-13.6, 3.6, 0], target: [-1.4, 1.85, 0], label: 'VISTA POSTERIOR' },
    top: { pos: [-0.4, 16.5, 0.1], target: [-0.4, 1.3, 0], label: 'VISTA SUPERIOR' }
  };
  const p = presets[view] || presets['3d'];
  cameraTargetMotion = { target: new THREE.Vector3(...p.target), camera: new THREE.Vector3(...p.pos) };
  document.getElementById('viewport-view-label').textContent = p.label;
  document.querySelectorAll('.view-button').forEach((b) => b.classList.toggle('active', b.dataset.view === view));
}

document.querySelectorAll('.view-button').forEach((b) => b.addEventListener('click', () => setView(b.dataset.view)));
document.getElementById('reset-camera').addEventListener('click', () => {
  selectedId = null;
  renderDetails();
  setView('3d');
  document.getElementById('selection-readout').textContent = 'Selecciona un casillero en el modelo o en la lista';
});

document.getElementById('toggle-labels').addEventListener('click', () => {
  labelsVisible = !labelsVisible;
  labels.visible = labelsVisible;
  document.getElementById('labels-text').textContent = labelsVisible ? 'Ocultar etiquetas' : 'Mostrar etiquetas';
});

document.getElementById('toggle-ladder').addEventListener('click', toggleLadder);

document.getElementById('close-all-doors').addEventListener('click', () => {
  for (const [, rec] of doorRecords) rec.open = false;
  ladderState.open = false;
  const txt = document.getElementById('ladder-text');
  const btn = document.getElementById('toggle-ladder');
  if (txt) txt.textContent = 'Desplegar escalera';
  if (btn) btn.classList.remove('active-tool');
  renderDetails();
  notify('Todas las puertas cerradas y escalera plegada.');
});

document.getElementById('close-door-button').addEventListener('click', toggleSelectedDoor);
const quickToggleBtn = document.getElementById('quick-toggle-door');
if (quickToggleBtn) quickToggleBtn.addEventListener('click', toggleSelectedDoor);

// Inventario y persistencia local
itemInput.form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!selectedId) return;
  const value = itemInput.value.trim();
  if (!value) return;
  data.compartments[selectedId].items.push({ name: value });
  itemInput.value = '';
  setSavePending();
  persist();
  renderDetails();
});

notesInput.addEventListener('input', () => {
  if (!selectedId) return;
  data.compartments[selectedId].notes = notesInput.value;
  setSavePending();
  persist();
});

document.getElementById('export-button').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'M202_gemelo_digital_copia.json';
  a.click();
  URL.revokeObjectURL(url);
  notify('Copia JSON exportada.');
});

document.getElementById('import-button').addEventListener('click', () => document.getElementById('import-file').click());
document.getElementById('import-file').addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    if (!parsed?.compartments) throw new Error('Formato inválido');
    const base = freshData();
    data = { ...base, ...parsed, compartments: { ...base.compartments, ...parsed.compartments } };
    persist();
    renderDetails();
    notify('Copia importada correctamente.');
  } catch (err) {
    notify('No se pudo importar: revisa que sea una copia JSON válida.');
  }
  e.target.value = '';
});

document.getElementById('export-glb-button').addEventListener('click', () => {
  const button = document.getElementById('export-glb-button');
  button.disabled = true;
  button.textContent = 'Preparando…';
  const exporter = new GLTFExporter();
  exporter.parse(
    vehicle,
    (result) => {
      const blob = new Blob([result], { type: 'model/gltf-binary' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'M202_modelado_3D_v3.2.glb';
      a.click();
      URL.revokeObjectURL(url);
      button.disabled = false;
      button.innerHTML = '<span class="button-icon">⬡</span> Exportar 3D';
      notify('Geometría 3D GLB exportada.');
    },
    (error) => {
      console.error(error);
      button.disabled = false;
      button.innerHTML = '<span class="button-icon">⬡</span> Exportar 3D';
      notify('No se pudo exportar el modelo 3D.');
    },
    { binary: true, onlyVisible: true }
  );
});

function resize() {
  const w = root.clientWidth;
  const h = root.clientHeight;
  if (!w || !h) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
}

let resizePending = false;
const resizeObserver = new ResizeObserver(() => {
  if (resizePending) return;
  resizePending = true;
  requestAnimationFrame(() => {
    resizePending = false;
    resize();
  });
});
resizeObserver.observe(root);
resize();

const tmpVec = new THREE.Vector3();
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Persianas enrollables y puertas abatibles
  for (const [, rec] of doorRecords) {
    if (rec.type === 'rollup') {
      const targetProgress = rec.open ? 1 : 0;
      rec.progress = THREE.MathUtils.damp(rec.progress, targetProgress, 5.2, dt);
      for (const part of rec.movingParts) {
        const nextY = part.baseY + rec.progress * rec.maxTravel;
        part.mesh.position.y = nextY;
        part.mesh.visible = part.keepVisible ? true : nextY <= rec.topClipY;
      }
    } else if (rec.type === 'hinged') {
      const targetAngle = rec.open ? rec.openAngle : 0;
      rec.angle = THREE.MathUtils.damp(rec.angle, targetAngle, 5.2, dt);
      rec.pivot.rotation.y = rec.angle;
    }
  }

  // Escalera trasera plegable y telescópica (2 tramos anidados sin huecos hasta el suelo)
  ladderState.progress = THREE.MathUtils.damp(ladderState.progress, ladderState.open ? 1 : 0, 4.8, dt);
  ladderPivot.rotation.z = -0.34 * ladderState.progress;
  ladderExt1.position.y = -0.56 * ladderState.progress;
  ladderExt2.position.y = -0.54 * ladderState.progress;

  // Ocultamiento direccional automático de etiquetas 3D para que las del lado opuesto no atraviesen el camión
  if (labelsVisible) {
    for (const entry of labelEntries) {
      tmpVec.subVectors(camera.position, entry.anchor).normalize();
      const topView = tmpVec.y > 0.84;
      entry.sprite.visible = topView || tmpVec.dot(entry.normal) > -0.10;
    }
  }

  if (cameraTargetMotion) {
    controls.target.lerp(cameraTargetMotion.target, 0.085);
    camera.position.lerp(cameraTargetMotion.camera, 0.085);
    if (
      controls.target.distanceTo(cameraTargetMotion.target) < 0.025 &&
      camera.position.distanceTo(cameraTargetMotion.camera) < 0.04
    ) {
      cameraTargetMotion = null;
    }
  }

  controls.update();
  renderer.render(scene, camera);
}

animate();
setTimeout(() => loadingCover.classList.add('hidden'), 600);
renderCompartmentButtons();
