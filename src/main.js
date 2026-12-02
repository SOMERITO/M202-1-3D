import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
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

// Distribución real de los 9 accesos de la unidad M202-1 (Spartan Metro Star / Legend Series):
// - Dos persianas enrollables por costado (media altura sobre eje trasero y altura completa detrás de rueda)
// - Dos compartimentos bajos de cabina (marcados "11") con puerta abatible
// - Un acceso posterior central ("202") enrollable y dos gabinetes verticales diamantados abatibles
const compartmentMeta = [
  { id: 'LC', side: 'Conductor', type: 'hinged-cab', x: 1.24, y: 1.48, z: -1.21, width: 0.44, height: 0.66, label: 'Cabina inferior izq. (11)' },
  { id: 'L1', side: 'Conductor', type: 'rollup', x: -2.55, y: 2.50, z: -1.36, width: 1.90, height: 1.44, shelves: [1.95, 2.52], label: 'Central sobre rueda izq.' },
  { id: 'L2', side: 'Conductor', type: 'rollup', x: -4.46, y: 2.18, z: -1.36, width: 1.72, height: 2.08, shelves: [1.30, 1.88, 2.48], hasLowStripe: true, hasBearEmblem: true, label: 'Posterior profundo izq.' },
  { id: 'RC', side: 'Acompañante', type: 'hinged-cab', x: 1.24, y: 1.48, z: 1.21, width: 0.44, height: 0.66, label: 'Cabina inferior der. (11)' },
  { id: 'R1', side: 'Acompañante', type: 'rollup', x: -2.55, y: 2.50, z: 1.36, width: 1.90, height: 1.44, shelves: [1.95, 2.52], label: 'Central sobre rueda der.' },
  { id: 'R2', side: 'Acompañante', type: 'rollup', x: -4.46, y: 2.18, z: 1.36, width: 1.72, height: 2.08, shelves: [1.30, 1.88, 2.48], hasLowStripe: true, hasBearEmblem: true, label: 'Posterior profundo der.' },
  { id: 'B1', side: 'Posterior', type: 'rollup-rear', x: -5.54, y: 1.62, z: 0, width: 1.12, height: 1.12, shelves: [1.22, 1.66], label: 'Persiana central 202' },
  { id: 'BL', side: 'Posterior', type: 'hinged-rear', x: -5.54, y: 2.42, z: -0.76, width: 0.42, height: 1.02, shelves: [2.05, 2.50], label: 'Gabinete diamantado izq.' },
  { id: 'BR', side: 'Posterior', type: 'hinged-rear', x: -5.54, y: 2.42, z: 0.92, width: 0.46, height: 1.02, shelves: [2.05, 2.50], label: 'Gabinete diamantado der.' }
];

function freshData() {
  const compartments = {};
  compartmentMeta.forEach(({ id, side, label }) => {
    compartments[id] = { id, side, label, items: [], notes: '' };
  });
  return {
    version: 3.1,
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
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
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
scene.fog = new THREE.Fog('#17232b', 22, 52);

const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 130);
camera.position.set(10.6, 5.2, -11.8);

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.16;
root.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 4.0;
controls.maxDistance = 26;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(-0.45, 1.90, 0);
controls.update();

// Entorno de estudio para reflejos realistas sobre pintura roja y acero cromado
const pmrem = new THREE.PMREMGenerator(renderer);
const studio = new RoomEnvironment();
scene.environment = pmrem.fromScene(studio).texture;
studio.dispose();
pmrem.dispose();

scene.add(new THREE.HemisphereLight(0xe6f0f5, 0x303941, 1.15));
const keyLight = new THREE.DirectionalLight(0xfff0dc, 3.5);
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

const rimLight = new THREE.DirectionalLight(0x9bc6e5, 1.75);
rimLight.position.set(-8, 6, -7);
scene.add(rimLight);

const rearFill = new THREE.DirectionalLight(0xf3f7fa, 1.15);
rearFill.position.set(-10, 4.5, 2);
scene.add(rearFill);

const frontFill = new THREE.DirectionalLight(0xffffff, 1.25);
frontFill.position.set(9, 4, -3);
scene.add(frontFill);

const underFill = new THREE.DirectionalLight(0x8296a2, 0.55);
underFill.position.set(0, -2, 2);
scene.add(underFill);

const warmFill = new THREE.PointLight(0xff6a58, 0.22, 24);
warmFill.position.set(-1, 3.5, -5);
scene.add(warmFill);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(200, 200),
  new THREE.MeshStandardMaterial({ color: '#202a31', roughness: 0.82, metalness: 0.16 })
);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -0.06;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(60, 60, '#596a74', '#39464e');
grid.position.y = -0.05;
grid.material.transparent = true;
grid.material.opacity = 0.075;
scene.add(grid);

// Materiales PBR
const mat = (color, roughness = 0.62, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const red = new THREE.MeshPhysicalMaterial({ color: '#bd101d', roughness: 0.24, metalness: 0.22, clearcoat: 0.72, clearcoatRoughness: 0.18, envMapIntensity: 1.25 });
const redLight = new THREE.MeshPhysicalMaterial({ color: '#d41c29', roughness: 0.27, metalness: 0.16, clearcoat: 0.62, clearcoatRoughness: 0.20, envMapIntensity: 1.1 });
const redDark = new THREE.MeshPhysicalMaterial({ color: '#79111a', roughness: 0.30, metalness: 0.28, clearcoat: 0.38, clearcoatRoughness: 0.22, envMapIntensity: 1.0 });
const burgundy = mat('#7c1e26', 0.86, 0.03);
const black = mat('#11171b', 0.56, 0.10);
const interiorMat = mat('#1d2429', 0.72, 0.18);
const rubber = mat('#080b0d', 0.94, 0.02);
const rubberDetail = mat('#202528', 0.88, 0.02);
const steel = new THREE.MeshPhysicalMaterial({ color: '#b4bec4', roughness: 0.16, metalness: 0.95, clearcoat: 0.30, clearcoatRoughness: 0.10, envMapIntensity: 1.5 });
const aluminum = new THREE.MeshPhysicalMaterial({ color: '#d7dcdd', roughness: 0.22, metalness: 0.91, clearcoat: 0.18, clearcoatRoughness: 0.14, envMapIntensity: 1.35 });
const darkMetal = mat('#303a40', 0.42, 0.72);
const white = mat('#f0eee6', 0.32, 0.18);
const safetyYellow = mat('#f0d32d', 0.44, 0.12);
const coneOrange = mat('#e85a1b', 0.45, 0.05);
const gold = new THREE.MeshStandardMaterial({ color: '#e6c05c', roughness: 0.30, metalness: 0.52, envMapIntensity: 1.1 });
const greenTag = mat('#19754c', 0.40, 0.08);
const glass = new THREE.MeshPhysicalMaterial({ color: '#102630', roughness: 0.09, metalness: 0.05, transparent: true, opacity: 0.88, transmission: 0.10, thickness: 0.08, ior: 1.48, side: THREE.DoubleSide, envMapIntensity: 1.25 });
const clearDome = new THREE.MeshPhysicalMaterial({ color: '#dce8ed', roughness: 0.10, metalness: 0.05, transparent: true, opacity: 0.46, transmission: 0.45, thickness: 0.08, ior: 1.49, side: THREE.DoubleSide, envMapIntensity: 1.4 });
const lightWhite = new THREE.MeshStandardMaterial({ color: '#f1f7f6', emissive: '#cde5f2', emissiveIntensity: 0.45, roughness: 0.18, metalness: 0.08 });
const lightAmber = new THREE.MeshStandardMaterial({ color: '#ffb32e', emissive: '#ff8c18', emissiveIntensity: 1.05, roughness: 0.20 });
const lightRed = new THREE.MeshStandardMaterial({ color: '#ed303a', emissive: '#ca1c2a', emissiveIntensity: 0.95, roughness: 0.18 });
const lightBlue = new THREE.MeshStandardMaterial({ color: '#2b9be3', emissive: '#1d7ac2', emissiveIntensity: 0.75, roughness: 0.22 });

const labels = new THREE.Group();
scene.add(labels);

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

function cylinder(parent, name, radiusTop, radiusBottom, height, position, material, rotation = [0, 0, 0], segments = 32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop, radiusBottom, height, segments), material);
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

function flatStrip(parent, name, a, b, width, thickness, material) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(length, width, thickness), material);
  mesh.name = name;
  mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  mesh.rotation.z = Math.atan2(dy, dx);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function makeLabel(text, position, color = '#f7e5d1') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(12,20,26,.85)';
  ctx.fillRect(7, 17, 498, 94);
  ctx.strokeStyle = '#d45a54';
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 17, 498, 94);
  ctx.font = 'bold 42px Arial';
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.position.set(...position);
  sprite.scale.set(1.25, 0.31, 1);
  sprite.userData.isLabel = true;
  labels.add(sprite);
  return sprite;
}

function canvasTexture(draw, width = 1024, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function makeDiamondTexture() {
  return canvasTexture((ctx, w, h) => {
    ctx.fillStyle = '#bfc6c8';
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
        ctx.fillStyle = 'rgba(245,248,248,.48)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(77,88,93,.38)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
    }
  }, 512, 256);
}

const diamondTexture = makeDiamondTexture();
const diamondMaterial = new THREE.MeshStandardMaterial({
  map: diamondTexture,
  color: '#ffffff',
  roughness: 0.36,
  metalness: 0.74,
  envMapIntensity: 1.15
});

const vehicle = new THREE.Group();
vehicle.name = 'M202-1 · Modelado estructural 3D v3.1';
scene.add(vehicle);

const selectableDoors = [];
const doorRecords = new Map();

// -----------------------------------------------------------------------------
// 1. CHASIS SPARTAN METRO STAR 4x2 (Eje delantero x=2.60, eje trasero x=-2.55)
// -----------------------------------------------------------------------------
const REAR_AXLE_X = -2.55;
const FRONT_AXLE_X = 2.60;

const chassisGroup = new THREE.Group();
chassisGroup.name = 'Chasis Spartan Metro Star 4x2';
vehicle.add(chassisGroup);

for (const side of [-1, 1]) {
  roundedBox(chassisGroup, 'Larguero principal galvanizado', [9.55, 0.27, 0.20], [-0.28, 0.68, side * 0.88], darkMetal, 0.045, 4);
  roundedBox(chassisGroup, 'Refuerzo inferior larguero', [9.10, 0.09, 0.14], [-0.28, 0.49, side * 0.88], black, 0.025, 3);
  for (let x = -4.55; x <= 4.10; x += 0.62) {
    cylinder(chassisGroup, 'Perno de unión de bastidor', 0.028, 0.028, 0.025, [x, 0.68, side * 1.0], aluminum, [Math.PI / 2, 0, 0], 12);
  }
}

for (let x = -4.65; x <= 4.10; x += 0.82) {
  roundedBox(chassisGroup, 'Travesaño estructural de chasis', [0.17, 0.18, 1.72], [x, 0.68, 0], darkMetal, 0.025, 3);
  for (const side of [-1, 1]) {
    roundedBox(chassisGroup, 'Placa soporte travesaño', [0.28, 0.25, 0.08], [x, 0.69, side * 0.90], steel, 0.025, 3);
  }
}

for (const x of [REAR_AXLE_X, FRONT_AXLE_X]) {
  rod(chassisGroup, x < 0 ? 'Eje trasero motriz' : 'Eje delantero direccional', [x, 0.76, -1.32], [x, 0.76, 1.32], 0.12, darkMetal, 24);
  for (const side of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      rod(chassisGroup, 'Paquete de ballestas', [x - 0.72, 0.61 - k * 0.035, side * 0.78], [x + 0.72, 0.61 - k * 0.035, side * 0.78], 0.025, darkMetal, 10);
    }
    roundedBox(chassisGroup, 'Soporte delantero ballesta', [0.18, 0.24, 0.18], [x - 0.63, 0.72, side * 0.78], steel, 0.025, 3);
    roundedBox(chassisGroup, 'Soporte posterior ballesta', [0.18, 0.24, 0.18], [x + 0.63, 0.72, side * 0.78], steel, 0.025, 3);
    rod(chassisGroup, 'Amortiguador telescópico', [x + 0.36, 0.72, side * 0.76], [x + 0.18, 1.20, side * 0.75], 0.052, steel, 12);
    roundedBox(chassisGroup, 'Abrazadera de eje', [0.18, 0.09, 0.22], [x, 0.72, side * 0.82], aluminum, 0.018, 3);
  }
}

const diff = new THREE.Mesh(new THREE.SphereGeometry(0.29, 28, 20), darkMetal);
diff.name = 'Carcasa diferencial';
diff.position.set(REAR_AXLE_X, 0.75, 0);
diff.castShadow = true;
chassisGroup.add(diff);

rod(chassisGroup, 'Árbol cardán', [REAR_AXLE_X + 0.24, 0.85, 0], [1.72, 0.88, 0], 0.075, steel, 16);
roundedBox(chassisGroup, 'Caja de transmisión', [0.92, 0.55, 0.88], [1.88, 1.02, 0], darkMetal, 0.09, 4);
roundedBox(chassisGroup, 'Cárter y bloque motor', [1.45, 0.72, 1.18], [3.25, 1.10, 0], black, 0.10, 4);
for (const side of [-1, 1]) {
  roundedBox(chassisGroup, 'Depósito bajo chasis', [1.55, 0.42, 0.62], [-0.95, 0.48, side * 0.50], darkMetal, 0.08, 4);
  for (let k = 0; k < 5; k++) {
    roundedBox(chassisGroup, 'Aleta cárter motor', [0.11, 0.42, 0.86], [3.08 + k * 0.13, 0.78, side * 0.38], steel, 0.018, 2);
  }
}

// -----------------------------------------------------------------------------
// 2. CARROCERÍA TRASERA LEGEND SERIES CON HUECOS REALES PARA PERSIANAS
//    x = -5.50 (posterior) hasta x = -0.42 (límite módulo de bomba)
// -----------------------------------------------------------------------------
const bodyGroup = new THREE.Group();
bodyGroup.name = 'Carrocería trasera Legend Series';
vehicle.add(bodyGroup);

// Núcleo longitudinal interior que divide ambos costados y deja libre la zona posterior para B1/BL/BR
roundedBox(bodyGroup, 'Núcleo central tanque y estructura', [4.30, 2.28, 1.46], [-2.62, 2.22, 0], interiorMat, 0.03, 3);

// Paño delantero fijo rojo en ambos costados (x = -1.56 a -0.42) — sin persiana, con escudo y CBP-1284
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

// Dintel superior continuo sobre las persianas laterales (y = 3.22 a 3.35) y zócalo bajo rueda (x = -3.56 a -1.56)
for (const side of [-1, 1]) {
  // Dintel superior rojo donde se enrolla el tambor de L1/L2/R1/R2
  roundedBox(bodyGroup, 'Dintel superior compartimentos', [3.98, 0.16, 0.66], [-3.52, 3.28, side * 1.06], red, 0.025, 3);
  // Pilar central entre L1/R1 (sobre rueda) y L2/R2 (posterior)
  roundedBox(bodyGroup, 'Pilar divisor entre persianas', [0.16, 2.18, 0.66], [-3.55, 2.19, side * 1.06], red, 0.02, 3);
  // Pilar extremo posterior
  roundedBox(bodyGroup, 'Pilar esquinero posterior', [0.18, 2.24, 0.66], [-5.41, 2.20, side * 1.06], red, 0.02, 3);
  // Falda sobre el arco de rueda (debajo de L1/R1, y = 1.08 a 1.76 con recorte semicircular en x = -2.55)
  const wheelSkirt = new THREE.Shape();
  wheelSkirt.moveTo(-3.55, 1.08);
  wheelSkirt.lineTo(-3.36, 1.08);
  wheelSkirt.quadraticCurveTo(-3.20, 1.61, REAR_AXLE_X, 1.64);
  wheelSkirt.quadraticCurveTo(-1.90, 1.61, -1.74, 1.08);
  wheelSkirt.lineTo(-1.54, 1.08);
  wheelSkirt.lineTo(-1.54, 1.78);
  wheelSkirt.lineTo(-3.55, 1.78);
  wheelSkirt.closePath();
  const skirtGeo = new THREE.ExtrudeGeometry(wheelSkirt, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2 });
  skirtGeo.translate(0, 0, side < 0 ? -1.36 : 0.74);
  const skirtMesh = new THREE.Mesh(skirtGeo, red);
  skirtMesh.name = 'Faldón sobre arco de rueda';
  skirtMesh.castShadow = true;
  skirtMesh.receiveShadow = true;
  bodyGroup.add(skirtMesh);

  // Tapa de combustible cuadrada detrás del arco de rueda (x = -3.38)
  roundedBox(bodyGroup, 'Tapa cuadrada combustible', [0.22, 0.22, 0.03], [-3.36, 1.48, side * 1.375], aluminum, 0.015, 2);

  // Revestimiento interior negro del arco de rueda trasero
  const liner = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.035, 10, 64, Math.PI), black);
  liner.name = 'Revestimiento interior arco rueda trasera';
  liner.position.set(REAR_AXLE_X, 0.79, side * 1.375);
  liner.castShadow = true;
  bodyGroup.add(liner);

  // Escudo heráldico geométrico B-202 en el paño fijo delantero (x = -0.99, y = 2.38)
  addShieldEmblem(bodyGroup, [-0.99, 2.38, side * 1.372], side, 0.34);

  // Remate superior, perfil de aluminio, zócalo y franja reflectante quebrada
  roundedBox(bodyGroup, 'Perfil superior carrocería', [5.12, 0.10, 0.10], [-2.96, 3.39, side * 1.335], aluminum, 0.03, 3);
  roundedBox(bodyGroup, 'Borde antideslizante lateral', [5.08, 0.13, 0.09], [-2.96, 3.30, side * 1.355], diamondMaterial, 0.02, 3);
  roundedBox(bodyGroup, 'Zócalo inferior carrocería', [5.04, 0.14, 0.12], [-2.96, 1.07, side * 1.355], steel, 0.03, 3);

  // Cinta reflectante blanca sobre carrocería (en paño fijo y faldón sobre rueda; en L2/R2 va montada sobre las lamas)
  const bodyStripe = [
    [-3.55, 1.34],
    [-3.32, 1.44],
    [-3.12, 1.56],
    [-2.86, 1.64],
    [REAR_AXLE_X, 1.66],
    [-2.24, 1.64],
    [-1.98, 1.56],
    [-1.78, 1.44],
    [-1.56, 1.34],
    [-0.44, 1.34]
  ];
  for (let i = 0; i < bodyStripe.length - 1; i++) {
    flatStrip(
      bodyGroup,
      'Cinta reflectante blanca carrocería',
      [bodyStripe[i][0], bodyStripe[i][1], side * 1.38],
      [bodyStripe[i + 1][0], bodyStripe[i + 1][1], side * 1.38],
      0.075,
      0.014,
      white
    );
  }

  // Luces laterales ámbar y roja posterior
  for (const x of [-3.46, -1.62, -0.56]) {
    roundedBox(bodyGroup, 'Luz lateral ámbar', [0.12, 0.065, 0.035], [x, 1.72, side * 1.37], lightAmber, 0.018);
  }
  roundedBox(bodyGroup, 'Luz lateral posterior roja', [0.14, 0.08, 0.04], [-5.32, 1.24, side * 1.375], lightRed, 0.02);

  // Estribos laterales diamantados delante y detrás de la rueda trasera
  roundedBox(bodyGroup, 'Estribo lateral posterior', [1.10, 0.11, 0.32], [-4.50, 0.94, side * 1.46], diamondMaterial, 0.03, 3);
  roundedBox(bodyGroup, 'Estribo lateral delantero carrocería', [1.15, 0.11, 0.32], [-0.98, 0.94, side * 1.46], diamondMaterial, 0.03, 3);
}

// Tapa superior de carrocería y cama de mangueras con lona guinda
roundedBox(bodyGroup, 'Tapa superior carrocería', [5.14, 0.15, 2.70], [-2.96, 3.38, 0], redDark, 0.05, 4);
roundedBox(bodyGroup, 'Cubierta superior antideslizante', [4.95, 0.07, 2.58], [-2.96, 3.475, 0], diamondMaterial, 0.025, 3);
roundedBox(bodyGroup, 'Cama superior de mangueras (lona)', [4.50, 0.24, 1.62], [-3.12, 3.55, 0], burgundy, 0.09, 5);
for (const z of [-0.84, 0.84]) {
  roundedBox(bodyGroup, 'Borde lateral cama mangueras', [4.65, 0.26, 0.08], [-3.10, 3.56, z], aluminum, 0.02, 3);
}

// Helper de escudo heráldico geométrico en relieve
function addShieldEmblem(parent, pos, sideSign, scale = 0.35, namePrefix = 'Escudo B-202') {
  const g = new THREE.Group();
  g.name = namePrefix;
  g.position.set(...pos);
  // Fondo dorado del escudo
  roundedBox(g, `${namePrefix} base`, [scale * 1.15, scale * 1.28, 0.018], [0, 0, 0], gold, 0.02, 2);
  // Cuerpo oscuro interior
  roundedBox(g, `${namePrefix} centro`, [scale * 0.96, scale * 1.06, 0.022], [0, 0, sideSign * 0.005], black, 0.016, 2);
  // Cruz de Malta roja/dorada estilizada
  roundedBox(g, `${namePrefix} barra V`, [scale * 0.28, scale * 0.82, 0.026], [0, 0, sideSign * 0.009], redLight, 0.01, 2);
  roundedBox(g, `${namePrefix} barra H`, [scale * 0.78, scale * 0.28, 0.026], [0, 0, sideSign * 0.009], redLight, 0.01, 2);
  cylinder(g, `${namePrefix} centro dorado`, scale * 0.22, scale * 0.22, 0.032, [0, 0, sideSign * 0.012], gold, [Math.PI / 2, 0, 0], 20);
  parent.add(g);
  return g;
}

// -----------------------------------------------------------------------------
// 3. COMPARTIMENTOS INTERACTIVOS (PERSIANAS ENROLLABLES + PUERTAS CON BISAGRA)
// -----------------------------------------------------------------------------
function buildSideRollupCompartment(c) {
  const side = Math.sign(c.z);
  const w = c.width;
  const h = c.height;
  const yBottom = c.y - h / 2;
  const yTop = c.y + h / 2;
  const outerZ = side * 1.375;

  const group = new THREE.Group();
  group.name = `Compartimento ${c.id}`;
  vehicle.add(group);

  // Marco perimetral metálico
  roundedBox(group, `Marco superior ${c.id}`, [w + 0.10, 0.08, 0.075], [c.x, yTop + 0.02, outerZ], steel, 0.02, 3);
  roundedBox(group, `Marco inferior ${c.id}`, [w + 0.10, 0.06, 0.075], [c.x, yBottom - 0.01, outerZ], steel, 0.02, 3);
  for (const sx of [-1, 1]) {
    roundedBox(group, `Guía vertical ${c.id}`, [0.065, h + 0.06, 0.08], [c.x + sx * (w / 2 + 0.015), c.y, outerZ], aluminum, 0.018, 3);
  }

  // Cavidad interior real (profundidad 0.56 m desde outerZ hacia el núcleo central)
  const depth = 0.56;
  const zBack = outerZ - side * depth;
  const zMid = outerZ - side * (depth / 2);
  box(group, `Fondo interior ${c.id}`, [w - 0.04, h - 0.04, 0.04], [c.x, c.y, zBack], interiorMat);
  box(group, `Techo interior ${c.id}`, [w - 0.04, 0.04, depth], [c.x, yTop - 0.02, zMid], interiorMat);
  box(group, `Piso interior ${c.id}`, [w - 0.04, 0.04, depth], [c.x, yBottom + 0.02, zMid], aluminum);
  for (const sx of [-1, 1]) {
    box(group, `Pared lateral interior ${c.id}`, [0.04, h - 0.04, depth], [c.x + sx * (w / 2 - 0.02), c.y, zMid], interiorMat);
  }

  // Tambor superior donde se enrolla la persiana + tira LED interior
  cylinder(group, `Tambor enrollador ${c.id}`, 0.085, 0.085, w - 0.10, [c.x, yTop - 0.09, outerZ - side * 0.12], darkMetal, [0, 0, Math.PI / 2], 18);
  box(group, `Tira LED interior ${c.id}`, [w - 0.24, 0.025, 0.03], [c.x, yTop - 0.04, outerZ - side * 0.24], lightWhite, false, false);

  // Bandejas interiores de aluminio con labio frontal
  for (const sy of (c.shelves || [])) {
    roundedBox(group, `Bandeja interior ${c.id}`, [w - 0.14, 0.045, depth - 0.10], [c.x, sy, zMid - side * 0.02], aluminum, 0.014, 2);
    roundedBox(group, `Labio bandeja ${c.id}`, [w - 0.14, 0.04, 0.035], [c.x, sy + 0.035, outerZ - side * 0.10], steel, 0.01, 2);
  }

  // Placa trasera seleccionable (para poder hacer clic también cuando la persiana está abierta)
  const hitBack = box(group, `Zona seleccionable ${c.id}`, [w - 0.06, h - 0.06, 0.02], [c.x, c.y, zBack + side * 0.025], interiorMat, false, false);
  hitBack.userData.compartmentId = c.id;
  selectableDoors.push(hitBack);

  // Lamas individuales que suben verticalmente y desaparecen al llegar al dintel superior
  const movingParts = [];
  const slatsCount = Math.round(h / 0.056);
  const pitch = (h - 0.08) / slatsCount;
  const topClipY = yTop - 0.04;
  const slatZ = outerZ + side * 0.01;

  for (let k = 0; k < slatsCount; k++) {
    const baseY = yBottom + 0.08 + (k + 0.5) * pitch;
    const isStripeSlat = c.hasLowStripe && baseY >= 1.29 && baseY <= 1.40;
    const slatMat = isStripeSlat ? white : (k % 2 ? redDark : red);
    const slat = roundedBox(group, `Lama ${c.id} #${k}`, [w - 0.05, pitch * 0.88, 0.028], [c.x, baseY, slatZ], slatMat, 0.008, 2);
    slat.userData.compartmentId = c.id;
    selectableDoors.push(slat);
    movingParts.push({ mesh: slat, baseY });

    // Si es la persiana posterior L2/R2, agregar piezas del emblema central JM 202 sobre las lamas medias
    if (c.hasBearEmblem && baseY >= 1.82 && baseY <= 2.62) {
      const distNorm = Math.abs(baseY - 2.22) / 0.42;
      const halfSpan = Math.max(0.14, 0.52 * Math.sqrt(Math.max(0.05, 1 - distNorm * distNorm)));
      const emblemBand = roundedBox(
        group,
        `Emblema JM 202 ${c.id} #${k}`,
        [halfSpan * 2, pitch * 0.82, 0.014],
        [c.x, baseY, slatZ + side * 0.018],
        distNorm < 0.45 ? gold : (k % 2 ? black : redDark),
        0.005,
        2
      );
      emblemBand.userData.compartmentId = c.id;
      selectableDoors.push(emblemBand);
      movingParts.push({ mesh: emblemBand, baseY });
    }
  }

  // Barra inferior reforzada + manija tiradora + cerraduras (suben hasta el dintel sin desaparecer)
  const barBaseY = yBottom + 0.045;
  const bottomBar = roundedBox(group, `Barra inferior ${c.id}`, [w - 0.04, 0.075, 0.042], [c.x, barBaseY, slatZ + side * 0.008], aluminum, 0.015, 3);
  bottomBar.userData.compartmentId = c.id;
  selectableDoors.push(bottomBar);
  movingParts.push({ mesh: bottomBar, baseY: barBaseY, keepVisible: true });

  const handleBaseY = yBottom + 0.055;
  const handle = roundedBox(group, `Tirador persiana ${c.id}`, [0.68, 0.042, 0.036], [c.x, handleBaseY, slatZ + side * 0.035], darkMetal, 0.012, 2);
  handle.userData.compartmentId = c.id;
  selectableDoors.push(handle);
  movingParts.push({ mesh: handle, baseY: handleBaseY, keepVisible: true });

  const maxTravel = h - 0.14;
  const label = makeLabel(c.id, [c.x, yTop + 0.28, outerZ + side * 0.25]);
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
  const outerZ = side * 1.245;

  const group = new THREE.Group();
  group.name = `Compartimento cabina ${c.id}`;
  vehicle.add(group);

  // Marco e interior oscuro ligeramente adelantado al ras de cabina para evitar z-fighting
  roundedBox(group, `Marco cabina ${c.id}`, [w + 0.06, h + 0.06, 0.04], [c.x, c.y, outerZ - side * 0.015], darkMetal, 0.015, 2);
  const backPlate = box(group, `Interior cabina ${c.id}`, [w - 0.04, h - 0.04, 0.02], [c.x, c.y, outerZ - side * 0.005], interiorMat);
  backPlate.userData.compartmentId = c.id;
  selectableDoors.push(backPlate);
  roundedBox(group, `Bandeja cabina ${c.id}`, [w - 0.08, 0.025, 0.04], [c.x, c.y - 0.06, outerZ + side * 0.01], aluminum, 0.008, 2);

  // Puerta abatible con bisagra en el borde delantero (+X)
  const pivot = new THREE.Group();
  pivot.position.set(c.x + w / 2, c.y, outerZ + side * 0.03);
  vehicle.add(pivot);

  const doorPanel = roundedBox(pivot, `Puerta cabina ${c.id}`, [w, h, 0.045], [-w / 2, 0, 0], red, 0.015, 3);
  doorPanel.userData.compartmentId = c.id;
  selectableDoors.push(doorPanel);

  // Cerradura cromada y franja blanca inferior en la parte baja de la portezuela
  cylinder(pivot, `Cerradura ${c.id}`, 0.045, 0.045, 0.035, [-w * 0.72, -0.02, side * 0.028], steel, [Math.PI / 2, 0, 0], 18);
  roundedBox(pivot, `Franja blanca ${c.id}`, [w - 0.02, 0.075, 0.015], [-w / 2, -0.10, side * 0.028], white, 0.005, 2);

  const label = makeLabel(c.id, [c.x, c.y - 0.16, outerZ + side * 0.28]);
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
// 4. RUEDAS Y GUARDABARROS (Delanteras x=2.60, Traseras x=-2.55)
// -----------------------------------------------------------------------------
function makeWheel(x, z, tag) {
  cylinder(vehicle, `Neumático radial ${tag}`, 0.735, 0.735, 0.48, [x, 0.79, z], rubber, [Math.PI / 2, 0, 0], 72);
  const side = Math.sign(z);
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    const tread = roundedBox(
      vehicle,
      `Taco de banda ${tag}`,
      [0.145, 0.095, 0.405],
      [x + Math.sin(a) * 0.718, 0.79 + Math.cos(a) * 0.718, z],
      rubber,
      0.024,
      3
    );
    tread.rotation.z = -a;
  }
  for (const rr of [0.625, 0.675]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.012, 8, 72), mat('#171c1f', 0.82, 0.04));
    ring.name = `Relieve neumático ${tag}`;
    ring.position.set(x, 0.79, z + side * 0.247);
    ring.castShadow = true;
    vehicle.add(ring);
  }
  const outer = z + side * 0.255;
  cylinder(vehicle, `Aro blanco ${tag}`, 0.48, 0.48, 0.50, [x, 0.79, outer], white, [Math.PI / 2, 0, 0], 56);
  cylinder(vehicle, `Disco interior ${tag}`, 0.355, 0.355, 0.515, [x, 0.79, outer + side * 0.015], steel, [Math.PI / 2, 0, 0], 48);
  cylinder(vehicle, `Cubo central ${tag}`, 0.19, 0.19, 0.535, [x, 0.79, outer + side * 0.03], darkMetal, [Math.PI / 2, 0, 0], 32);
  cylinder(vehicle, `Tapa de cubo ${tag}`, 0.115, 0.115, 0.55, [x, 0.79, outer + side * 0.045], aluminum, [Math.PI / 2, 0, 0], 32);
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    cylinder(
      vehicle,
      `Perno rueda ${tag}`,
      0.034,
      0.034,
      0.54,
      [x + Math.cos(a) * 0.315, 0.79 + Math.sin(a) * 0.315, outer + side * 0.045],
      darkMetal,
      [Math.PI / 2, 0, 0],
      12
    );
  }
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.81, 0.05, 12, 64, Math.PI), steel);
  trim.name = `Arco guardabarros ${tag}`;
  trim.position.set(x, 0.79, side * 1.44);
  trim.castShadow = true;
  vehicle.add(trim);
  for (const a of [0, Math.PI]) {
    roundedBox(vehicle, 'Remate guardabarros', [0.10, 0.14, 0.08], [x + Math.cos(a) * 0.80, 0.79 + Math.sin(a) * 0.80, side * 1.44], aluminum, 0.03);
  }
}

for (const side of [-1, 1]) {
  makeWheel(REAR_AXLE_X, side * 1.38, `posterior ${side}`);
  makeWheel(FRONT_AXLE_X, side * 1.28, `delantero ${side}`);
  const frontLiner = new THREE.Mesh(new THREE.TorusGeometry(0.70, 0.035, 10, 64, Math.PI), black);
  frontLiner.name = 'Revestimiento arco rueda delantero';
  frontLiner.position.set(FRONT_AXLE_X, 0.79, side * 1.22);
  frontLiner.castShadow = true;
  vehicle.add(frontLiner);
}

// -----------------------------------------------------------------------------
// 5. CABINA SPARTAN METRO STAR CON TECHO ESCALONADO REAL Y FRENTE DETALLADO
// -----------------------------------------------------------------------------
const cabShape = new THREE.Shape();
cabShape.moveTo(0.92, 1.04);
cabShape.lineTo(1.78, 1.04);
cabShape.quadraticCurveTo(1.90, 1.59, FRONT_AXLE_X, 1.63);
cabShape.quadraticCurveTo(3.30, 1.59, 3.42, 1.04);
cabShape.lineTo(4.62, 1.04);
cabShape.lineTo(4.67, 1.18);
cabShape.lineTo(4.67, 2.38);
cabShape.quadraticCurveTo(4.67, 2.52, 4.56, 2.60);
// Parabrisas inclinado hasta el techo delantero bajo (y = 3.16)
cabShape.lineTo(4.06, 3.14);
cabShape.quadraticCurveTo(3.96, 3.18, 3.75, 3.18);
// Techo delantero bajo sobre piloto/copiloto -> escalón inclinado detrás del pilar B -> techo elevado trasero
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
cabShell.name = 'Cabina Spartan Metro Star LFD (techo escalonado)';
cabShell.castShadow = true;
cabShell.receiveShadow = true;
vehicle.add(cabShell);

// Remate techo elevado trasero y frente bajo cabina
roundedBox(vehicle, 'Remate techo elevado tripulación', [1.82, 0.09, 2.40], [1.86, 3.51, 0], redDark, 0.04, 4);
roundedBox(vehicle, 'Frente bajo de cabina', [0.10, 1.24, 2.46], [4.62, 1.86, 0], redDark, 0.04);

// Interior de cabina visible por parabrisas y ventanas
roundedBox(vehicle, 'Piso interior cabina', [3.35, 0.10, 2.18], [2.72, 1.15, 0], black, 0.035, 3);
roundedBox(vehicle, 'Tablero principal cabina', [0.34, 0.38, 2.16], [4.02, 2.10, 0], darkMetal, 0.05, 4);
roundedBox(vehicle, 'Consola superior tablero', [0.24, 0.14, 1.88], [4.05, 2.35, 0], black, 0.03, 3);
for (const z of [-0.72, -0.38, 0.38, 0.72]) {
  cylinder(vehicle, 'Difusor ventilación tablero', 0.05, 0.05, 0.03, [4.20, 2.26, z], steel, [0, Math.PI / 2, 0], 18);
}

// Volante y columna de dirección (lado conductor -Z)
const steering = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.022, 10, 48), black);
steering.name = 'Volante de dirección';
steering.position.set(3.84, 2.32, -0.66);
steering.rotation.y = Math.PI / 2;
steering.castShadow = true;
vehicle.add(steering);
rod(vehicle, 'Columna de dirección', [3.84, 2.31, -0.66], [4.08, 2.08, -0.66], 0.025, steel, 12);
cylinder(vehicle, 'Centro del volante', 0.08, 0.08, 0.075, [3.82, 2.32, -0.66], darkMetal, [0, Math.PI / 2, 0], 20);
for (let a = 0; a < 3; a++) {
  const t = (a * Math.PI * 2) / 3;
  rod(vehicle, 'Radio volante', [3.82, 2.32, -0.66], [3.82, 2.32 + Math.sin(t) * 0.19, -0.66 + Math.cos(t) * 0.19], 0.011, steel, 8);
}

// Placa verde "MAQ 202-1" en la esquina interior del parabrisas conductor (-Z)
roundedBox(vehicle, 'Placa verde MAQ 202-1 interior', [0.02, 0.16, 0.22], [4.46, 2.66, -0.58], greenTag, 0.006, 2);

function addCabSeat(x, z, label) {
  roundedBox(vehicle, `Base asiento ${label}`, [0.58, 0.15, 0.60], [x, 1.36, z], darkMetal, 0.06, 4);
  roundedBox(vehicle, `Cojín asiento ${label}`, [0.55, 0.14, 0.56], [x, 1.47, z], mat('#242d32', 0.72, 0.05), 0.06, 4);
  roundedBox(vehicle, `Respaldo asiento ${label}`, [0.17, 0.65, 0.56], [x - 0.22, 1.82, z], mat('#222a2f', 0.70, 0.05), 0.07, 4);
  roundedBox(vehicle, `Reposacabezas ${label}`, [0.18, 0.23, 0.32], [x - 0.22, 2.24, z], black, 0.06, 4);
}
addCabSeat(3.12, -0.68, 'conductor');
addCabSeat(3.12, 0.68, 'copiloto');
addCabSeat(1.62, -0.68, 'tripulación izq.');
addCabSeat(1.62, 0.68, 'tripulación der.');
roundedBox(vehicle, 'Consola central cabina', [0.68, 0.22, 0.35], [3.22, 1.63, 0], black, 0.04, 3);
rod(vehicle, 'Palanca de cambios', [3.44, 1.73, -0.05], [3.54, 1.96, -0.05], 0.024, steel, 10);

// Ventanas laterales, manijas, pasamanos, medallones y espejos
for (const side of [-1, 1]) {
  const windowSpecs = [
    { x: 1.84, w: 0.80, y: 2.82, h: 0.68 },
    { x: 2.80, w: 0.44, y: 2.80, h: 0.70 },
    { x: 3.82, w: 0.68, y: 2.72, h: 0.66 }
  ];
  for (const w of windowSpecs) {
    roundedBox(vehicle, 'Marco de goma ventana cabina', [w.w + 0.09, w.h + 0.09, 0.07], [w.x, w.y, side * 1.20], black, 0.065, 4);
    roundedBox(vehicle, 'Cristal lateral cabina', [w.w, w.h, 0.075], [w.x, w.y, side * 1.225], glass, 0.055, 4);
    roundedBox(vehicle, 'Borde cromado inferior ventana', [w.w + 0.04, 0.024, 0.032], [w.x, w.y - w.h / 2 - 0.04, side * 1.235], steel, 0.008, 3);
  }

  // Juntas de puertas, manijas y pasamanos verticales
  for (const x of [1.34, 2.38, 3.26]) {
    rod(vehicle, 'Junta vertical puerta', [x, 1.48, side * 1.21], [x, 2.65, side * 1.21], 0.011, redDark, 8);
  }
  roundedBox(vehicle, 'Manija puerta delantera', [0.25, 0.06, 0.05], [3.46, 2.15, side * 1.235], darkMetal, 0.024);
  roundedBox(vehicle, 'Manija puerta tripulación', [0.25, 0.06, 0.05], [2.22, 2.15, side * 1.235], darkMetal, 0.024);
  roundedBox(vehicle, 'Asa cromada trasera cabina', [0.07, 0.62, 0.065], [1.26, 2.36, side * 1.255], steel, 0.03);
  roundedBox(vehicle, 'Asa cromada central cabina', [0.07, 0.62, 0.065], [3.14, 2.36, side * 1.255], steel, 0.03);

  // Cinta reflectante blanca quebrada en cabina
  const cabStripe = [
    [0.98, 1.38],
    [1.68, 1.38],
    [1.86, 1.48],
    [2.05, 1.58],
    [2.30, 1.65],
    [FRONT_AXLE_X, 1.67],
    [2.90, 1.65],
    [3.15, 1.58],
    [3.34, 1.48],
    [3.52, 1.38],
    [4.60, 1.38]
  ];
  for (let i = 0; i < cabStripe.length - 1; i++) {
    flatStrip(
      vehicle,
      'Cinta reflectante blanca cabina',
      [cabStripe[i][0], cabStripe[i][1], side * 1.24],
      [cabStripe[i + 1][0], cabStripe[i + 1][1], side * 1.24],
      0.072,
      0.014,
      white
    );
  }

  // Espejos West Coast cromados dobles
  rod(vehicle, 'Brazo espejo superior', [4.18, 2.86, side * 1.20], [4.25, 2.86, side * 1.72], 0.017, steel);
  rod(vehicle, 'Brazo espejo inferior', [4.16, 2.52, side * 1.20], [4.27, 2.52, side * 1.72], 0.014, steel);
  roundedBox(vehicle, 'Carcasa espejo principal', [0.23, 0.56, 0.18], [4.25, 2.76, side * 1.68], steel, 0.06);
  roundedBox(vehicle, 'Cristal espejo principal', [0.03, 0.46, 0.135], [4.37, 2.76, side * 1.70], glass, 0.03);
  cylinder(vehicle, 'Carcasa espejo convexo redondo', 0.14, 0.14, 0.08, [4.26, 2.34, side * 1.64], steel, [0, Math.PI / 2, 0], 24);
  cylinder(vehicle, 'Cristal espejo convexo', 0.11, 0.11, 0.09, [4.27, 2.34, side * 1.64], glass, [0, Math.PI / 2, 0], 24);

  // Luces laterales frontales (roja y ámbar)
  roundedBox(vehicle, 'Luz lateral frontal roja', [0.09, 0.14, 0.04], [4.48, 1.64, side * 1.225], lightRed, 0.02);
  roundedBox(vehicle, 'Luz lateral frontal ámbar', [0.09, 0.10, 0.04], [4.48, 1.46, side * 1.225], lightAmber, 0.018);

  // Medallón circular CGBVP en puerta delantera (anillo blanco/naranja y centro dorado)
  cylinder(vehicle, 'Base medallón puerta', 0.21, 0.21, 0.025, [3.62, 1.92, side * 1.235], white, [Math.PI / 2, 0, 0], 36);
  cylinder(vehicle, 'Anillo naranja medallón', 0.185, 0.185, 0.032, [3.62, 1.92, side * 1.242], lightAmber, [Math.PI / 2, 0, 0], 36);
  cylinder(vehicle, 'Centro dorado medallón', 0.145, 0.145, 0.038, [3.62, 1.92, side * 1.248], gold, [Math.PI / 2, 0, 0], 36);
  cylinder(vehicle, 'Escudo interno medallón', 0.08, 0.08, 0.044, [3.62, 1.92, side * 1.253], black, [Math.PI / 2, 0, 0], 20);

  // Estribos de cabina (delantero largo y trasero bajo puerta de tripulación)
  roundedBox(vehicle, 'Estribo delantero cabina', [1.14, 0.12, 0.36], [3.68, 0.90, side * 1.40], diamondMaterial, 0.035, 3);
  roundedBox(vehicle, 'Estribo trasero cabina', [0.62, 0.12, 0.36], [1.84, 0.90, side * 1.40], diamondMaterial, 0.035, 3);
}

// Parabrisas panorámico dividido y limpiaparabrisas (ajustado al techo delantero bajo y=3.14)
function quadMesh(name, pts, material) {
  const g = new THREE.BufferGeometry();
  const verts = [...pts[0], ...pts[1], ...pts[2], ...pts[0], ...pts[2], ...pts[3]];
  g.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.name = name;
  m.material.side = THREE.DoubleSide;
  m.castShadow = false;
  m.receiveShadow = true;
  vehicle.add(m);
  return m;
}

for (const pane of [-1, 1]) {
  const z0 = pane < 0 ? -0.035 : 0.035;
  const z1 = pane < 0 ? -1.14 : 1.14;
  const pts = [[4.54, 2.50, z1], [4.08, 3.09, z1], [4.08, 3.09, z0], [4.54, 2.50, z0]];
  quadMesh('Parabrisas panorámico dividido', pts, glass);
}
rod(vehicle, 'Divisor central parabrisas', [4.55, 2.49, 0], [4.08, 3.10, 0], 0.032, black, 12);
for (const side of [-1, 1]) {
  rod(vehicle, 'Junta lateral parabrisas', [4.54, 2.49, side * 1.16], [4.08, 3.10, side * 1.16], 0.032, black, 12);
  rod(vehicle, 'Escobilla limpiaparabrisas', [4.52, 2.54, side * 0.16], [4.50, 2.56, side * 0.86], 0.02, black, 10);
  rod(vehicle, 'Brazo limpiaparabrisas', [4.53, 2.56, side * 0.44], [4.48, 2.60, side * 0.85], 0.015, steel, 8);
}

// Visera superior con 5 luces de gálibo ámbar y barra de emergencia Whelen translúcida sobre el techo delantero bajo
roundedBox(vehicle, 'Frente visera superior', [0.20, 0.12, 2.30], [4.04, 3.18, 0], red, 0.04);
for (const z of [-0.98, -0.58, 0, 0.58, 0.98]) {
  roundedBox(vehicle, 'Luz de gálibo frontal', [0.11, 0.085, 0.16], [4.13, 3.20, z], lightAmber, 0.03);
}
// Barra de emergencia sobre techo delantero bajo (x = 3.64, y = 3.29)
roundedBox(vehicle, 'Base barra de emergencia', [0.46, 0.07, 2.02], [3.64, 3.25, 0], darkMetal, 0.03);
roundedBox(vehicle, 'Domo translúcido barra Whelen', [0.44, 0.16, 2.04], [3.64, 3.33, 0], clearDome, 0.06, 4);
for (let z = -0.88; z <= 0.89; z += 0.295) {
  const ledMat = Math.abs(z) < 0.2 ? lightWhite : lightRed;
  roundedBox(vehicle, 'Módulo LED interno barra', [0.22, 0.10, 0.18], [3.66, 3.33, z], ledMat, 0.03);
}

// Parrilla frontal Spartan con barra LED central y placa EUD-536 integrada abajo
roundedBox(vehicle, 'Marco cromado parrilla', [0.12, 1.12, 1.72], [4.69, 2.04, 0], steel, 0.065, 5);
roundedBox(vehicle, 'Placa perforada parrilla', [0.055, 0.98, 1.56], [4.76, 2.02, 0], aluminum, 0.04, 4);

const capsuleGeo = new THREE.CapsuleGeometry(0.045, 0.21, 4, 10, 12);
for (const y of [1.70, 1.84, 1.98, 2.26, 2.40]) {
  for (const z of [-0.58, -0.29, 0, 0.29, 0.58]) {
    if (y === 1.70 && Math.abs(z) < 0.35) continue; // Espacio para placa EUD-536
    const hole = new THREE.Mesh(capsuleGeo, black);
    hole.name = 'Ranura ovalada parrilla';
    hole.rotation.x = Math.PI / 2;
    hole.position.set(4.795, y, z);
    vehicle.add(hole);
  }
}

// Barra LED auxiliar horizontal en el centro de la parrilla (como en Foto 1)
roundedBox(vehicle, 'Carcasa barra LED parrilla', [0.08, 0.12, 1.24], [4.81, 2.12, 0], black, 0.025, 3);
roundedBox(vehicle, 'Lentes barra LED parrilla', [0.03, 0.075, 1.14], [4.85, 2.12, 0], lightAmber, 0.015, 2);

// Emblema romboidal SPARTAN en la parte superior central de la parrilla
roundedBox(vehicle, 'Escudo superior SPARTAN', [0.06, 0.18, 0.42], [4.79, 2.56, 0], darkMetal, 0.03);

// Placa peruana PERU / EUD-536 integrada en la parte inferior de la parrilla (y = 1.62)
roundedBox(vehicle, 'Marco placa frontal', [0.045, 0.27, 0.64], [4.78, 1.62, 0], steel, 0.02, 3);
roundedBox(vehicle, 'Base roja matrícula frontal', [0.03, 0.23, 0.59], [4.805, 1.62, 0], red, 0.015, 3);

// Conjuntos ópticos dobles laterales
for (const side of [-1, 1]) {
  const z = side * 1.06;
  roundedBox(vehicle, 'Marco exterior óptico', [0.14, 0.72, 0.56], [4.68, 1.92, z], steel, 0.07, 5);
  roundedBox(vehicle, 'Fondo negro óptico', [0.075, 0.64, 0.48], [4.76, 1.92, z], black, 0.045, 4);
  roundedBox(vehicle, 'Lente rojo superior', [0.055, 0.16, 0.20], [4.80, 2.12, z - side * 0.11], lightRed, 0.03);
  roundedBox(vehicle, 'Lente ámbar superior', [0.055, 0.16, 0.20], [4.80, 2.12, z + side * 0.11], lightAmber, 0.03);
  for (const zz of [z - side * 0.11, z + side * 0.11]) {
    roundedBox(vehicle, 'Marco faro inferior', [0.065, 0.22, 0.20], [4.80, 1.82, zz], steel, 0.02);
    roundedBox(vehicle, 'Lente faro inferior', [0.04, 0.16, 0.15], [4.835, 1.82, zz], lightWhite, 0.02);
  }
}

// Parachoques cromado frontal extendido con plancha diamantada, malacate con eslinga roja, boca derecha y sirena izquierda
roundedBox(vehicle, 'Parachoques cromado frontal', [0.54, 0.36, 2.74], [4.94, 0.84, 0], steel, 0.095, 6);
roundedBox(vehicle, 'Cubierta diamantada parachoques', [0.50, 0.05, 2.66], [4.93, 1.03, 0], diamondMaterial, 0.025, 3);
roundedBox(vehicle, 'Hueco central malacate', [0.05, 0.16, 0.48], [5.21, 0.84, 0], black, 0.025, 3);
cylinder(vehicle, 'Rodillos guía malacate', 0.065, 0.065, 0.38, [5.23, 0.84, 0], steel, [Math.PI / 2, 0, 0], 20);

// Correa/eslinga textil roja saliendo del malacate hacia la esquina conductor (-Z) con gancho metálico
const slingCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(5.23, 0.83, -0.08),
  new THREE.Vector3(5.27, 0.72, -0.26),
  new THREE.Vector3(5.24, 0.59, -0.48),
  new THREE.Vector3(5.16, 0.56, -0.62)
]);
const slingGeo = new THREE.TubeGeometry(slingCurve, 18, 0.028, 8, false);
const slingMesh = new THREE.Mesh(slingGeo, redDark);
slingMesh.name = 'Eslinga roja malacate frontal';
slingMesh.castShadow = true;
vehicle.add(slingMesh);
roundedBox(vehicle, 'Gancho metálico eslinga', [0.06, 0.05, 0.09], [5.15, 0.55, -0.66], steel, 0.015, 2);

// Lado acompañante (+Z): boca circular cromada hundida; Lado conductor (-Z): sirena/parlante circular cromado
cylinder(vehicle, 'Aro boca derecha parachoques', 0.125, 0.125, 0.08, [5.19, 0.84, 1.00], steel, [Math.PI / 2, 0, 0], 28);
cylinder(vehicle, 'Fondo boca derecha parachoques', 0.088, 0.088, 0.09, [5.20, 0.84, 1.00], black, [Math.PI / 2, 0, 0], 24);

cylinder(vehicle, 'Aro sirena izquierda parachoques', 0.145, 0.145, 0.08, [5.19, 0.84, -1.00], steel, [Math.PI / 2, 0, 0], 28);
cylinder(vehicle, 'Rejilla sirena izquierda', 0.115, 0.115, 0.09, [5.20, 0.84, -1.00], darkMetal, [Math.PI / 2, 0, 0], 24);
for (const rRing of [0.04, 0.075, 0.105]) {
  const gr = new THREE.Mesh(new THREE.TorusGeometry(rRing, 0.007, 6, 24), steel);
  gr.position.set(5.245, 0.84, -1.00);
  gr.rotation.y = Math.PI / 2;
  vehicle.add(gr);
}
for (const side of [-1, 1]) {
  roundedBox(vehicle, 'Reflector lateral parachoques', [0.18, 0.13, 0.045], [5.05, 0.84, side * 1.38], lightRed, 0.02);
}

// -----------------------------------------------------------------------------
// 6. MÓDULO DE BOMBA LEGEND SERIES (x = -0.42 a +0.92, AMBOS LADOS + MÁSTIL)
// -----------------------------------------------------------------------------
const pump = new THREE.Group();
pump.name = 'Módulo de bomba Legend Series';
pump.position.x = 0.25; // Centro del módulo en x = 0.25 (extiende -0.67..+0.67 => x global -0.42..+0.92)
vehicle.add(pump);

// Caja estructural completa del módulo de bomba (cierra ambos costados y el techo)
roundedBox(pump, 'Cuerpo estructural módulo bomba', [1.32, 2.26, 2.66], [0, 2.22, 0], darkMetal, 0.035, 3);
roundedBox(pump, 'Cubierta superior módulo bomba', [1.34, 0.12, 2.68], [0, 3.38, 0], diamondMaterial, 0.025, 3);

// Mástil telescópico de iluminación en esquina trasera izquierda de cabina (x local +0.60 => x global +0.85, z = -1.28)
rod(pump, 'Mástil telescópico de iluminación', [0.60, 1.56, -1.28], [0.60, 3.84, -1.28], 0.034, steel, 16);
for (const ay of [1.85, 2.65, 3.40]) {
  roundedBox(pump, 'Abrazadera mástil iluminación', [0.11, 0.07, 0.11], [0.60, ay, -1.25], aluminum, 0.015, 2);
}
roundedBox(pump, 'Soporte cabezal reflector', [0.12, 0.14, 0.14], [0.60, 3.86, -1.28], aluminum, 0.02, 2);
roundedBox(pump, 'Cabezal reflector superior', [0.24, 0.18, 0.34], [0.64, 3.92, -1.32], lightWhite, 0.03, 3);
roundedBox(pump, 'Carcasa reflector superior', [0.22, 0.20, 0.36], [0.64, 3.94, -1.30], darkMetal, 0.03, 3);

// LADO CONDUCTOR (-Z): Panel de bomba completo
roundedBox(pump, 'Marco perimetral panel bomba', [1.30, 1.72, 0.08], [0, 2.16, -1.34], steel, 0.035, 3);
roundedBox(pump, 'Tablero acero inoxidable bomba', [1.20, 1.60, 0.04], [0, 2.16, -1.385], aluminum, 0.02, 3);

// Parte superior del panel: mitad delantera lona roja (crosslays), mitad trasera puerta diamantada Legend Series + PERU
const curtainGeo = new THREE.PlaneGeometry(0.46, 0.72, 8, 12);
const cPos = curtainGeo.attributes.position;
for (let i = 0; i < cPos.count; i++) {
  const cx = cPos.getX(i);
  const cy = cPos.getY(i);
  cPos.setZ(i, 0.028 * Math.sin(((cx + 0.23) * Math.PI * 8) / 0.46) + 0.012 * Math.sin(cy * 16));
}
curtainGeo.computeVertexNormals();
const curtain = new THREE.Mesh(curtainGeo, new THREE.MeshStandardMaterial({ color: '#b52826', roughness: 0.9, side: THREE.DoubleSide }));
curtain.name = 'Lona roja crosslays panel bomba';
curtain.position.set(0.39, 3.36, -1.37);
curtain.castShadow = true;
pump.add(curtain);

// Puerta superior derecha diamantada (x local = -0.22)
roundedBox(pump, 'Marco negro puerta superior bomba', [0.80, 0.72, 0.05], [-0.24, 3.36, -1.34], black, 0.02, 3);
roundedBox(pump, 'Puerta diamantada superior bomba', [0.74, 0.66, 0.04], [-0.24, 3.36, -1.375], diamondMaterial, 0.02, 3);
roundedBox(pump, 'Placa negra SPARTAN LEGEND', [0.50, 0.11, 0.015], [-0.24, 3.55, -1.40], black, 0.01, 2);
// Arco rojo simbólico "PERU" en la puerta diamantada
const peruArc = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.022, 8, 24, Math.PI * 1.25), redLight);
peruArc.position.set(-0.34, 3.33, -1.40);
peruArc.rotation.z = 0.8;
pump.add(peruArc);

// Controlador electrónico superior derecho (x local = -0.34, y = 2.80)
roundedBox(pump, 'Marco gobernador digital', [0.42, 0.24, 0.04], [-0.32, 2.80, -1.41], black, 0.02, 3);
roundedBox(pump, 'Pantalla gobernador digital', [0.34, 0.14, 0.015], [-0.32, 2.82, -1.432], mat('#1e3842', 0.2, 0.2), 0.01, 2);
for (let i = 0; i < 4; i++) {
  cylinder(pump, 'Botón gobernador', 0.015, 0.015, 0.02, [-0.44 + i * 0.08, 2.72, -1.435], i % 2 ? lightAmber : lightBlue, [Math.PI / 2, 0, 0], 12);
}

// 6 manómetros horizontales
for (let i = 0; i < 6; i++) {
  const gx = 0.45 - i * 0.18;
  const gy = 2.50;
  cylinder(pump, 'Aro cromado manómetro', 0.075, 0.075, 0.04, [gx, gy, -1.41], steel, [Math.PI / 2, 0, 0], 28);
  cylinder(pump, 'Esfera blanca manómetro', 0.056, 0.056, 0.045, [gx, gy, -1.416], white, [Math.PI / 2, 0, 0], 24);
  rod(pump, 'Aguja manómetro', [gx, gy, -1.442], [gx + 0.022, gy + 0.028, -1.442], 0.005, redDark, 6);
}

// 6 placas codificadas por color (naranja, rojo, amarillo, celeste, verde, blanco)
const tagColors = [mat('#e86420', 0.4, 0.1), lightRed, safetyYellow, lightBlue, greenTag, white];
for (let i = 0; i < 6; i++) {
  roundedBox(pump, 'Etiqueta color válvula', [0.14, 0.045, 0.02], [0.45 - i * 0.18, 2.34, -1.41], tagColors[i], 0.008, 2);
}

// 2 bocas de descarga con tapa cromada + 2 manómetros pequeños
for (const dx of [0.22, -0.14]) {
  cylinder(pump, 'Boca descarga 2.5"', 0.08, 0.08, 0.10, [dx, 2.16, -1.44], steel, [Math.PI / 2, 0, 0], 24);
  cylinder(pump, 'Tapón descarga 2.5"', 0.06, 0.06, 0.12, [dx, 2.16, -1.47], aluminum, [Math.PI / 2, 0, 0], 20);
}
for (const mx of [0.04, -0.32]) {
  cylinder(pump, 'Manómetro auxiliar descarga', 0.05, 0.05, 0.035, [mx, 2.20, -1.41], white, [Math.PI / 2, 0, 0], 20);
}

// Gran boca de succión maestra de 6" con colador rojo oscuro (abajo izquierda del panel)
cylinder(pump, 'Aro boca succión maestra', 0.21, 0.21, 0.09, [0.28, 1.74, -1.44], steel, [Math.PI / 2, 0, 0], 36);
cylinder(pump, 'Tapa rejilla roja succión', 0.175, 0.175, 0.11, [0.28, 1.74, -1.46], redDark, [Math.PI / 2, 0, 0], 32);
roundedBox(pump, 'Aleta succión maestra', [0.44, 0.055, 0.035], [0.28, 1.74, -1.51], steel, 0.015, 2);

// Boca inferior central y palanca selectora en ranura vertical
cylinder(pump, 'Boca inferior central', 0.095, 0.095, 0.12, [-0.14, 1.68, -1.46], darkMetal, [Math.PI / 2, 0, 0], 24);
cylinder(pump, 'Tapón boca inferior', 0.07, 0.07, 0.14, [-0.14, 1.68, -1.48], steel, [Math.PI / 2, 0, 0], 20);
box(pump, 'Ranura palanca bomba', [0.04, 0.36, 0.03], [-0.34, 1.72, -1.41], black);
rod(pump, 'Palanca selectora bomba', [-0.34, 1.74, -1.41], [-0.34, 1.54, -1.53], 0.018, steel, 10);
roundedBox(pump, 'Pomo palanca bomba', [0.06, 0.06, 0.06], [-0.34, 1.52, -1.54], black, 0.02, 2);

// 5 válvulas inferiores de drenaje + luz de paso roja + micrófono lateral
for (let i = 0; i < 5; i++) {
  cylinder(pump, 'Válvula inferior drenaje', 0.038, 0.038, 0.07, [0.36 - i * 0.18, 1.44, -1.43], steel, [Math.PI / 2, 0, 0], 16);
}
roundedBox(pump, 'Luz roja paso panel', [0.18, 0.07, 0.035], [0.32, 1.54, -1.41], lightRed, 0.015, 2);
roundedBox(pump, 'Caja micrófono bomba', [0.11, 0.18, 0.09], [0.60, 1.98, -1.36], white, 0.02, 2);
rod(pump, 'Cable micrófono bomba', [0.60, 1.88, -1.38], [0.56, 1.48, -1.39], 0.014, black, 8);

// Escalón diamantado bajo el panel conductor
roundedBox(pump, 'Escalón diamantado panel bomba', [1.34, 0.14, 0.56], [0, 1.06, -1.48], diamondMaterial, 0.03, 3);

// LADO ACOMPAÑANTE (+Z): Módulo de bomba derecho cerrado y detallado (como Foto 11)
roundedBox(pump, 'Panel diamantado derecho bomba', [1.30, 0.72, 0.06], [0, 3.36, 1.34], diamondMaterial, 0.025, 3);
roundedBox(pump, 'Lona crosslay derecha', [0.44, 0.68, 0.04], [0.38, 3.36, 1.37], burgundy, 0.02, 3);
roundedBox(pump, 'Marco inoxidable bomba derecha', [1.28, 1.72, 0.08], [0, 2.16, 1.34], steel, 0.035, 3);
roundedBox(pump, 'Tablero acero bomba derecha', [1.16, 1.58, 0.04], [0, 2.16, 1.385], aluminum, 0.02, 3);
// Toma maestra derecha con tapón cromado y descarga superior
cylinder(pump, 'Toma maestra derecha bomba', 0.20, 0.20, 0.10, [0.05, 1.76, 1.43], darkMetal, [Math.PI / 2, 0, 0], 32);
cylinder(pump, 'Tapón cromado toma derecha', 0.16, 0.16, 0.12, [0.05, 1.76, 1.46], steel, [Math.PI / 2, 0, 0], 28);
cylinder(pump, 'Descarga auxiliar derecha', 0.08, 0.08, 0.10, [-0.28, 2.26, 1.43], steel, [Math.PI / 2, 0, 0], 22);
roundedBox(pump, 'Escalón diamantado derecho bomba', [1.34, 0.14, 0.44], [0, 1.06, 1.44], diamondMaterial, 0.03, 3);

// -----------------------------------------------------------------------------
// 7. CONJUNTO POSTERIOR REAL (CHEVRONES EN ^, B1, BL, BR, MANGUERA, ESCALERA, CONOS)
// -----------------------------------------------------------------------------
const rearGroup = new THREE.Group();
rearGroup.name = 'Conjunto posterior M202-1';
vehicle.add(rearGroup);

// Panel amarillo posterior segmentado alrededor de B1, BL y BR para dejar los vanos huecos reales
roundedBox(rearGroup, 'Fondo amarillo superior posterior', [0.04, 0.30, 2.58], [-5.51, 3.08, 0], safetyYellow, 0.012, 2);
roundedBox(rearGroup, 'Fondo amarillo centro superior posterior', [0.04, 0.76, 1.08], [-5.51, 2.56, 0.06], safetyYellow, 0.012, 2);
for (const sideZ of [-1, 1]) {
  roundedBox(rearGroup, 'Fondo amarillo lateral bajo posterior', [0.04, 0.86, 0.68], [-5.51, 1.47, sideZ * 0.93], safetyYellow, 0.012, 2);
}
roundedBox(rearGroup, 'Columna amarilla izq. exterior', [0.04, 1.12, 0.28], [-5.51, 2.42, -1.14], safetyYellow, 0.01, 2);
roundedBox(rearGroup, 'Columna amarilla der. exterior', [0.04, 1.12, 0.14], [-5.51, 2.42, 1.22], safetyYellow, 0.01, 2);
roundedBox(rearGroup, 'Columna amarilla der. interior', [0.04, 1.12, 0.14], [-5.51, 2.42, 0.62], safetyYellow, 0.01, 2);

// Recorte exacto de chevrones en ^ (V invertida simétrica: suben hacia el centro z = 0) en las zonas visibles
function addClippedRearChevron(z0, y0, z1, y1, width, material) {
  const zMin = -1.26;
  const zMax = 1.26;
  const yMin = 1.06;
  const yMax = 3.18;
  let t0 = 0;
  let t1 = 1;
  const dz = z1 - z0;
  const dy = y1 - y0;
  const checks = [
    [-dz, z0 - zMin],
    [dz, zMax - z0],
    [-dy, y0 - yMin],
    [dy, yMax - y0]
  ];
  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-6) {
      if (q < 0) return;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return;
        if (r < t1) t1 = r;
      }
    }
  }
  // Subdivide el segmento y omite los tramos que cruzan el interior de B1, BL o BR
  const steps = 16;
  for (let s = 0; s < steps; s++) {
    const a = t0 + ((t1 - t0) * s) / steps;
    const b = t0 + ((t1 - t0) * (s + 1)) / steps;
    const mz = z0 + 0.5 * (a + b) * dz;
    const my = y0 + 0.5 * (a + b) * dy;
    const inB1 = Math.abs(mz) < 0.58 && my >= 1.04 && my <= 2.20;
    const inBL = mz >= -0.99 && mz <= -0.53 && my >= 1.88 && my <= 2.95;
    const inBR = mz >= 0.67 && mz <= 1.17 && my >= 1.88 && my <= 2.95;
    if (inB1 || inBL || inBR) continue;

    const p1 = new THREE.Vector3(-5.535, y0 + a * dy, z0 + a * dz);
    const p2 = new THREE.Vector3(-5.535, y0 + b * dy, z0 + b * dz);
    const d = p2.clone().sub(p1);
    if (d.length() < 0.02) continue;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.025, d.length() + 0.015, width), material);
    mesh.name = 'Franja chevron posterior';
    mesh.position.copy(p1.add(p2).multiplyScalar(0.5));
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    rearGroup.add(mesh);
  }
}

for (let offset = -0.75; offset <= 2.25; offset += 0.36) {
  // Ala izquierda (-Z hacia el centro z=0 subiendo)
  addClippedRearChevron(-1.30, 1.05 + offset, 0.0, 2.35 + offset, 0.16, redLight);
  // Ala derecha (+Z hacia el centro z=0 subiendo)
  addClippedRearChevron(1.30, 1.05 + offset, 0.0, 2.35 + offset, 0.16, redLight);
}

// Marco superior posterior y placa SPARTAN LEGEND SERIES + Barra LED central trasera
roundedBox(rearGroup, 'Cantonera superior posterior', [0.12, 0.16, 2.66], [-5.46, 3.28, 0], diamondMaterial, 0.03, 3);
roundedBox(rearGroup, 'Placa superior trasera LEGEND', [0.03, 0.12, 0.56], [-5.55, 2.88, 0], darkMetal, 0.015, 2);
roundedBox(rearGroup, 'Barra LED horizontal trasera', [0.06, 0.08, 1.18], [-5.56, 2.66, 0], lightWhite, 0.02, 2);

// Persiana posterior central B1 (enrollable con 202 dorado que sube solidario)
const b1Meta = compartmentMeta.find((m) => m.id === 'B1');
(function buildRearRollupB1(c) {
  const w = c.width;
  const h = c.height;
  const yBottom = c.y - h / 2;
  const yTop = c.y + h / 2;
  const outerX = c.x;

  // Marco perimetral hueco de B1 (4 listones) para que NO tape las lamas ni la cavidad interior
  roundedBox(rearGroup, 'Marco sup B1', [0.06, 0.06, w + 0.10], [outerX, yTop + 0.02, 0], darkMetal, 0.015, 2);
  roundedBox(rearGroup, 'Marco inf B1', [0.06, 0.05, w + 0.10], [outerX, yBottom - 0.01, 0], darkMetal, 0.015, 2);
  for (const sz of [-1, 1]) {
    roundedBox(rearGroup, 'Marco lat B1', [0.06, h + 0.06, 0.06], [outerX, c.y, sz * (w / 2 + 0.02)], darkMetal, 0.015, 2);
  }
  const backB1 = box(rearGroup, 'Fondo interior B1', [0.05, h - 0.04, w - 0.04], [outerX + 0.42, c.y, 0], interiorMat);
  backB1.userData.compartmentId = 'B1';
  selectableDoors.push(backB1);
  box(rearGroup, 'Pared izq interior B1', [0.42, h - 0.04, 0.04], [outerX + 0.21, c.y, -w / 2 + 0.02], interiorMat);
  box(rearGroup, 'Pared der interior B1', [0.42, h - 0.04, 0.04], [outerX + 0.21, c.y, w / 2 - 0.02], interiorMat);
  box(rearGroup, 'Techo interior B1', [0.42, 0.04, w - 0.04], [outerX + 0.21, yTop - 0.02, 0], interiorMat);
  box(rearGroup, 'Piso interior B1', [0.42, 0.04, w - 0.04], [outerX + 0.21, yBottom + 0.02, 0], aluminum);
  box(rearGroup, 'Tira LED interior B1', [0.03, 0.025, w - 0.18], [outerX + 0.16, yTop - 0.05, 0], lightWhite, false, false);
  cylinder(rearGroup, 'Tambor enrollador B1', 0.075, 0.075, w - 0.08, [outerX + 0.10, yTop - 0.08, 0], darkMetal, [Math.PI / 2, 0, 0], 18);

  for (const sy of c.shelves) {
    roundedBox(rearGroup, 'Bandeja interior B1', [0.34, 0.04, w - 0.12], [outerX + 0.22, sy, 0], aluminum, 0.012, 2);
  }

  const movingParts = [];
  const slatsCount = 18;
  const pitch = (h - 0.08) / slatsCount;
  const topClipY = yTop - 0.04;

  for (let k = 0; k < slatsCount; k++) {
    const baseY = yBottom + 0.07 + (k + 0.5) * pitch;
    const isWhiteStripe = baseY >= 1.24 && baseY <= 1.32;
    const slatMat = isWhiteStripe ? white : (k % 2 ? redDark : red);
    const slat = roundedBox(rearGroup, `Lama B1 #${k}`, [0.032, pitch * 0.88, w - 0.04], [outerX - 0.02, baseY, 0], slatMat, 0.008, 2);
    slat.userData.compartmentId = 'B1';
    selectableDoors.push(slat);
    movingParts.push({ mesh: slat, baseY });
  }

  const barBaseY = yBottom + 0.04;
  const bottomBar = roundedBox(rearGroup, 'Barra inferior B1', [0.045, 0.065, w - 0.03], [outerX - 0.025, barBaseY, 0], aluminum, 0.014, 2);
  bottomBar.userData.compartmentId = 'B1';
  selectableDoors.push(bottomBar);
  movingParts.push({ mesh: bottomBar, baseY: barBaseY, keepVisible: true });

  const handle = roundedBox(rearGroup, 'Tirador B1', [0.04, 0.04, 0.42], [outerX - 0.05, barBaseY + 0.01, 0], steel, 0.012, 2);
  handle.userData.compartmentId = 'B1';
  selectableDoors.push(handle);
  movingParts.push({ mesh: handle, baseY: barBaseY + 0.01, keepVisible: true });

  const label = makeLabel('B1', [outerX - 0.35, yTop + 0.20, 0]);
  doorRecords.set('B1', {
    type: 'rollup',
    movingParts,
    maxTravel: h - 0.14,
    topClipY,
    side: 1,
    open: false,
    progress: 0,
    label
  });
})(b1Meta);

// Dos gabinetes verticales diamantados posteriores (BL y BR) abatibles con bisagra exterior y marco hueco
for (const c of compartmentMeta.filter((m) => m.type === 'hinged-rear')) {
  const sideZ = Math.sign(c.z);
  const yTop = c.y + c.height / 2;
  const yBot = c.y - c.height / 2;
  roundedBox(rearGroup, `Marco sup ${c.id}`, [0.055, 0.05, c.width + 0.08], [c.x, yTop + 0.015, c.z], darkMetal, 0.015, 2);
  roundedBox(rearGroup, `Marco inf ${c.id}`, [0.055, 0.05, c.width + 0.08], [c.x, yBot - 0.015, c.z], darkMetal, 0.015, 2);
  for (const sz of [-1, 1]) {
    roundedBox(rearGroup, `Marco lat ${c.id}`, [0.055, c.height + 0.06, 0.05], [c.x, c.y, c.z + sz * (c.width / 2 + 0.015)], darkMetal, 0.015, 2);
  }
  const cavity = box(rearGroup, `Fondo gabinete ${c.id}`, [0.04, c.height - 0.04, c.width - 0.04], [c.x + 0.30, c.y, c.z], interiorMat);
  cavity.userData.compartmentId = c.id;
  selectableDoors.push(cavity);
  box(rearGroup, `Pared izq ${c.id}`, [0.30, c.height - 0.04, 0.03], [c.x + 0.15, c.y, c.z - c.width / 2 + 0.015], interiorMat);
  box(rearGroup, `Pared der ${c.id}`, [0.30, c.height - 0.04, 0.03], [c.x + 0.15, c.y, c.z + c.width / 2 - 0.015], interiorMat);
  box(rearGroup, `Techo ${c.id}`, [0.30, 0.03, c.width - 0.04], [c.x + 0.15, yTop - 0.015, c.z], interiorMat);
  box(rearGroup, `Piso ${c.id}`, [0.30, 0.03, c.width - 0.04], [c.x + 0.15, yBot + 0.015, c.z], aluminum);
  for (const sy of c.shelves) {
    roundedBox(rearGroup, `Bandeja gabinete ${c.id}`, [0.24, 0.035, c.width - 0.08], [c.x + 0.15, sy, c.z], aluminum, 0.01, 2);
  }

  // Bisagra en borde hacia el exterior (BL hacia izquierda; BR hacia derecha)
  const pivot = new THREE.Group();
  pivot.position.set(c.x - 0.035, c.y, c.z + sideZ * (c.width / 2));
  rearGroup.add(pivot);

  const door = roundedBox(pivot, `Puerta diamantada ${c.id}`, [0.045, c.height, c.width], [0, 0, -sideZ * (c.width / 2)], diamondMaterial, 0.02, 3);
  door.userData.compartmentId = c.id;
  selectableDoors.push(door);
  roundedBox(pivot, `Manija gabinete ${c.id}`, [0.045, 0.16, 0.05], [-0.035, -0.30, -sideZ * (c.width - 0.08)], steel, 0.014, 2);

  const label = makeLabel(c.id, [c.x - 0.30, c.y + c.height / 2 + 0.22, c.z]);
  doorRecords.set(c.id, {
    type: 'hinged',
    pivot,
    openAngle: sideZ * 1.15,
    side: sideZ,
    open: false,
    angle: 0,
    label
  });
}

// Toma de descarga posterior derecha (z = +0.44, y = 2.48) + manguera guinda conectada desde cama superior
cylinder(rearGroup, 'Base toma posterior', 0.12, 0.12, 0.09, [-5.56, 2.48, 0.44], darkMetal, [0, 0, Math.PI / 2], 24);
cylinder(rearGroup, 'Acople cromado toma posterior', 0.09, 0.09, 0.13, [-5.64, 2.48, 0.44], aluminum, [0, 0, Math.PI / 2], 24);
cylinder(rearGroup, 'Codo negro toma posterior', 0.078, 0.078, 0.16, [-5.75, 2.48, 0.44], black, [0, 0, Math.PI / 2], 20);

const hoseCurve = new THREE.CatmullRomCurve3([
  new THREE.Vector3(-5.30, 3.38, 0.78),
  new THREE.Vector3(-5.64, 3.24, 0.68),
  new THREE.Vector3(-5.78, 2.92, 0.56),
  new THREE.Vector3(-5.80, 2.54, 0.46),
  new THREE.Vector3(-5.76, 2.48, 0.44)
]);
const hoseMesh = new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 26, 0.068, 14, false), burgundy);
hoseMesh.name = 'Manguera posterior conectada';
hoseMesh.castShadow = true;
rearGroup.add(hoseMesh);

// Escalera vertical posterior lado conductor (z = -1.28 a -1.00, despejando BL)
for (const lz of [-1.28, -1.00]) {
  rod(rearGroup, 'Larguero escalera posterior', [-5.62, 0.96, lz], [-5.62, 3.42, lz], 0.022, steel, 12);
}
for (let ly = 1.15; ly <= 3.30; ly += 0.30) {
  rod(rearGroup, 'Peldaño escalera posterior', [-5.64, ly, -1.28], [-5.64, ly, -1.00], 0.017, aluminum, 10);
}

// Plataforma y parachoques posterior diamantado + pila de conos naranjas (izquierda) + matrícula EUD-536 (derecha)
roundedBox(rearGroup, 'Plataforma posterior diamantada', [0.58, 0.12, 2.74], [-5.72, 0.92, 0], diamondMaterial, 0.03, 3);
roundedBox(rearGroup, 'Parachoques trasero acero', [0.24, 0.16, 2.78], [-5.90, 0.80, 0], steel, 0.045, 4);

// Pila de 4 conos naranjas con collar reflectante blanco sobre esquina izquierda de plataforma
for (let k = 0; k < 4; k++) {
  roundedBox(rearGroup, 'Base cono vial', [0.30, 0.028, 0.30], [-5.76, 0.995 + k * 0.032, -0.68], coneOrange, 0.008, 2);
}
cylinder(rearGroup, 'Cono vial naranja', 0.038, 0.125, 0.62, [-5.76, 1.40, -0.68], coneOrange, [0, 0, 0], 24);
cylinder(rearGroup, 'Collar reflectante cono', 0.068, 0.088, 0.14, [-5.76, 1.49, -0.68], white, [0, 0, 0], 24);

// Soportes porta-accesorios derechos y placa roja trasera EUD-536
for (const hy of [1.56, 2.00]) {
  roundedBox(rearGroup, 'Soporte metálico posterior der.', [0.11, 0.13, 0.14], [-5.60, hy, 0.94], steel, 0.02, 2);
}
roundedBox(rearGroup, 'Base roja matrícula posterior', [0.04, 0.24, 0.56], [-5.56, 1.08, 0.94], red, 0.02, 3);
roundedBox(rearGroup, 'Marco placa posterior', [0.025, 0.26, 0.58], [-5.545, 1.08, 0.94], steel, 0.015, 2);

// Pilotos posteriores triples, balizas y focos de trabajo superiores
for (const z of [-1.14, 1.14]) {
  roundedBox(rearGroup, 'Marco óptico posterior', [0.11, 0.66, 0.30], [-5.58, 1.44, z], steel, 0.04, 3);
  roundedBox(rearGroup, 'Fondo óptico posterior', [0.05, 0.58, 0.24], [-5.62, 1.44, z], black, 0.03, 3);
  roundedBox(rearGroup, 'Luz roja posterior', [0.045, 0.17, 0.20], [-5.64, 1.62, z], lightRed, 0.025);
  roundedBox(rearGroup, 'Luz ámbar posterior', [0.045, 0.15, 0.20], [-5.64, 1.44, z], lightAmber, 0.025);
  roundedBox(rearGroup, 'Luz blanca posterior', [0.045, 0.15, 0.20], [-5.64, 1.26, z], lightWhite, 0.025);
  roundedBox(rearGroup, 'Luz esquina plataforma trasera', [0.08, 0.12, 0.18], [-5.88, 0.86, Math.sign(z) * 1.33], lightRed, 0.025);

  cylinder(rearGroup, 'Baliza roja posterior techo', 0.12, 0.12, 0.16, [-5.28, 3.55, z], lightRed, [0, 0, 0], 24);
  cylinder(rearGroup, 'Foco buscahuellas posterior', 0.12, 0.10, 0.13, [-5.50, 3.58, Math.sign(z) * 1.02], steel, [0, 0, Math.PI / 2], 20);
  cylinder(rearGroup, 'Lente foco buscahuellas', 0.10, 0.10, 0.03, [-5.56, 3.58, Math.sign(z) * 1.02], lightWhite, [0, 0, Math.PI / 2], 20);
}

// -----------------------------------------------------------------------------
// 8. TIPOGRAFÍA 3D CORREGIDA (Three.js r180 usa `depth`, NO `height`)
// -----------------------------------------------------------------------------
const fontLoader3D = new FontLoader();
fontLoader3D.load(
  'https://cdn.jsdelivr.net/npm/three@0.180.0/examples/fonts/helvetiker_bold.typeface.json',
  (font) => {
    function add3DText(text, size, depth, position, material, rotationY = 0, align = 'center', parent = vehicle) {
      const geo = new TextGeometry(text, {
        font,
        size,
        depth, // Propiedad correcta en Three.js r180 (antes "height" dejaba depth=50)
        curveSegments: 6,
        bevelEnabled: true,
        bevelThickness: 0.003,
        bevelSize: 0.0025,
        bevelSegments: 2
      });
      geo.computeBoundingBox();
      const bb = geo.boundingBox;
      if (align === 'center') {
        geo.translate(-0.5 * (bb.max.x + bb.min.x), -0.5 * (bb.max.y + bb.min.y), -bb.min.z);
      } else {
        geo.translate(-bb.min.x, -0.5 * (bb.max.y + bb.min.y), -bb.min.z);
      }
      const mesh = new THREE.Mesh(geo, material);
      mesh.name = `Texto 3D ${text}`;
      mesh.position.set(...position);
      mesh.rotation.y = rotationY;
      mesh.castShadow = true;
      parent.add(mesh);
      return mesh;
    }

    // Frente (+X): rotationY = +Math.PI / 2
    add3DText('SPARTAN', 0.072, 0.014, [4.825, 2.56, 0], white, Math.PI / 2);
    add3DText('PERU', 0.055, 0.010, [4.822, 1.69, 0], white, Math.PI / 2);
    add3DText('EUD-536', 0.105, 0.012, [4.822, 1.57, 0], white, Math.PI / 2);
    // "202" frontal en franja blanca del lado conductor (-Z) y "202" blanco interior parabrisas acompañante (+Z)
    add3DText('202', 0.105, 0.010, [4.685, 1.38, -1.02], redDark, Math.PI / 2);
    add3DText('202', 0.16, 0.012, [4.46, 2.63, 0.84], white, Math.PI / 2);

    // Laterales cabina y carrocería (conductor -Z usa Math.PI, acompañante +Z usa 0)
    for (const side of [-1, 1]) {
      const rotY = side < 0 ? Math.PI : 0;
      const zCab = side * 1.235;
      add3DText('JESUS MARIA', 0.095, 0.014, [1.84, 2.10, zCab], gold, rotY);
      add3DText('202', 0.36, 0.020, [1.84, 1.72, zCab], gold, rotY);
      add3DText('CBP-1284', 0.052, 0.008, [-0.99, 1.24, side * 1.375], white, rotY);
    }

    // Panel de bomba superior (-Z -> rotationY = Math.PI para que NO salga espejado)
    add3DText('SPARTAN', 0.048, 0.008, [-0.24, 3.57, -1.41], white, Math.PI, 'center', pump);
    add3DText('LEGEND SERIES', 0.032, 0.007, [-0.24, 3.51, -1.41], gold, Math.PI, 'center', pump);
    add3DText('PERU', 0.065, 0.010, [-0.17, 3.31, -1.40], black, Math.PI, 'center', pump);

    // Parte posterior (-X): rotationY = -Math.PI / 2
    add3DText('EUD-536', 0.095, 0.012, [-5.585, 1.08, 0.94], white, -Math.PI / 2);
    add3DText('SPARTAN', 0.045, 0.008, [-5.57, 2.88, 0], white, -Math.PI / 2, 'center', rearGroup);

    // Número "202" de B1 unido a las lamas móviles para que suba y se oculte al enrollarse B1
    const b1Rec = doorRecords.get('B1');
    if (b1Rec) {
      const b1Text = add3DText('202', 0.38, 0.016, [-5.582, 1.74, 0], gold, -Math.PI / 2, 'center', rearGroup);
      b1Text.userData.compartmentId = 'B1';
      selectableDoors.push(b1Text);
      b1Rec.movingParts.push({ mesh: b1Text, baseY: 1.74 });
    }
  },
  undefined,
  (error) => console.warn('Tipografía 3D no disponible:', error)
);

// -----------------------------------------------------------------------------
// 9. SELECCIÓN, CÁMARA, INVENTARIO Y ANIMACIÓN
// -----------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let pointerDown = null;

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
  const hits = raycaster.intersectObjects(selectableDoors, true);
  if (hits.length) {
    let object = hits[0].object;
    let id = object.userData.compartmentId;
    while (!id && object.parent) {
      object = object.parent;
      id = object.userData.compartmentId;
    }
    if (id) selectCompartment(id, true);
  }
});

function renderCompartmentButtons() {
  compartmentList.innerHTML = '';
  compartmentMeta.forEach((c) => {
    const record = data.compartments[c.id] || { items: [] };
    const btn = document.createElement('button');
    btn.className = 'compartment-button';
    if (selectedId === c.id) btn.classList.add('selected');
    if (record.items?.length) btn.classList.add('has-items');
    btn.innerHTML = `<strong>${c.id}</strong><small>${record.items?.length || 0} EQ.</small><i class="mini-dot"></i>`;
    btn.title = `${c.id} · ${c.label}`;
    btn.addEventListener('click', () => selectCompartment(c.id, true));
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
  document.getElementById('close-door-button').textContent = `${isOpen ? 'Cerrar' : 'Abrir'} ${noun.toLowerCase()} virtual`;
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
function selectCompartment(id, open = true) {
  selectedId = id;
  const rec = doorRecords.get(id);
  const c = compartmentMeta.find((v) => v.id === id);
  if (open && rec) rec.open = true;
  if (rec && c) {
    let target;
    let cameraPos;
    if (c.side === 'Posterior') {
      target = new THREE.Vector3(-5.3, c.y, c.z * 0.4);
      cameraPos = new THREE.Vector3(-10.4, c.y + 1.1, c.z < 0 ? -2.2 : (c.z > 0 ? 2.2 : 0.4));
    } else {
      const zSign = Math.sign(c.z);
      target = new THREE.Vector3(c.x, c.y - 0.1, zSign * 1.25);
      cameraPos = new THREE.Vector3(c.x + 0.9, c.y + 0.8, zSign * 6.5);
    }
    cameraTargetMotion = { target, camera: cameraPos };
  }
  document.getElementById('selection-readout').textContent = `ELEMENTO SELECCIONADO · ${id} (${c?.label || ''})`;
  document.getElementById('viewport-view-label').textContent = `CASILLERO ${id} · ${c?.side.toUpperCase() || ''}`;
  renderDetails();
}

function setView(view) {
  const presets = {
    '3d': { pos: [10.6, 5.2, -11.8], target: [-0.45, 1.90, 0], label: 'VISTA 3D · MODELO ESTRUCTURAL M202-1' },
    driver: { pos: [-0.6, 4.2, -14.4], target: [-0.6, 1.95, 0], label: 'LATERAL · LADO CONDUCTOR' },
    passenger: { pos: [-0.6, 4.2, 14.4], target: [-0.6, 1.95, 0], label: 'LATERAL · LADO ACOMPAÑANTE' },
    front: { pos: [14.2, 4.0, 0], target: [0.0, 1.95, 0], label: 'VISTA FRONTAL' },
    rear: { pos: [-14.4, 3.9, 0], target: [-1.2, 1.90, 0], label: 'VISTA POSTERIOR' },
    top: { pos: [-0.5, 16.5, 0.1], target: [-0.4, 1.3, 0], label: 'VISTA SUPERIOR' }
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

document.getElementById('close-door-button').addEventListener('click', () => {
  if (!selectedId) return;
  const rec = doorRecords.get(selectedId);
  if (!rec) return;
  rec.open = !rec.open;
  renderDetails();
});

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
      a.download = 'B202_modelado_3D_v3.1.glb';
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

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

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
      rec.angle = THREE.MathUtils.damp(rec.angle, targetAngle, 5.0, dt);
      rec.pivot.rotation.y = rec.angle;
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
setTimeout(() => loadingCover.classList.add('hidden'), 650);
renderCompartmentButtons();
