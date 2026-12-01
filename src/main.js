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

// The photographs show three side access doors per side: a wide rear bay,
// a wide central bay and a narrower forward bay. B1 is the central rear hatch.
const compartmentMeta = [
  { id: 'L1', side: 'Conductor', x: -4.18, z: -1.405, width: 2.10, label: 'Lateral posterior' },
  { id: 'L2', side: 'Conductor', x: -2.10, z: -1.405, width: 2.04, label: 'Lateral central' },
  { id: 'L3', side: 'Conductor', x: -0.45, z: -1.405, width: 1.05, label: 'Lateral delantero' },
  { id: 'R1', side: 'Acompañante', x: -4.18, z: 1.405, width: 2.10, label: 'Lateral posterior' },
  { id: 'R2', side: 'Acompañante', x: -2.10, z: 1.405, width: 2.04, label: 'Lateral central' },
  { id: 'R3', side: 'Acompañante', x: -0.45, z: 1.405, width: 1.05, label: 'Lateral delantero' },
  { id: 'B1', side: 'Posterior', x: -5.48, z: 0, width: 1.48, label: 'Acceso posterior' }
];

function freshData() {
  const compartments = {};
  compartmentMeta.forEach(({id, side, label}) => compartments[id] = { id, side, label, items: [], notes: '' });
  return { version: 3, unit: { code: 'B-202', company: 'Compañía de Bomberos Jesús María N.º 202', chassis: 'Spartan Metro Star LFD · batalla y cotas por verificar', brand: 'Carrocería tipo Legend Series' }, compartments };
}

let data = freshData();
try {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored) {
    const parsed = JSON.parse(stored);
    if (parsed?.compartments) {
      const base = freshData();
      data = { ...base, ...parsed, compartments: { ...base.compartments, ...parsed.compartments } };
      // Ensure the current set of visible compartments exists in older backups.
      compartmentMeta.forEach(({id,side,label}) => {
        if (!data.compartments[id]) data.compartments[id] = {id,side,label,items:[],notes:''};
      });
    }
  }
} catch (error) { console.warn('No se pudo leer el guardado local', error); }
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
    notify('No se pudo guardar. Exporta una copia JSON y elimina alguna foto pesada.');
  }
}
function setSavePending() {
  saveStatus.textContent = 'Guardando…';
  saveStatus.parentElement.querySelector('i').style.background = 'var(--amber)';
}

// -----------------------------------------------------------------------------
// Three.js scene and exterior shell. Front of the vehicle is +X; driver side is -Z.
// ----------------------------------------------------------------------------
const scene = new THREE.Scene();
scene.background = new THREE.Color('#17232b');
scene.fog = new THREE.Fog('#17232b', 20, 48);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 120);
camera.position.set(10.8, 5.5, -12.1);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
root.appendChild(renderer.domElement);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.065;
controls.minDistance = 4.4;
controls.maxDistance = 26;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(-0.30, 1.90, 0);
controls.update();

// Studio reflections make the red paint and the metalwork read as real materials.
const pmrem = new THREE.PMREMGenerator(renderer);
const studio = new RoomEnvironment();
scene.environment = pmrem.fromScene(studio).texture;
studio.dispose(); pmrem.dispose();
scene.add(new THREE.HemisphereLight(0xe6f0f5, 0x303941, 1.15));
const keyLight = new THREE.DirectionalLight(0xfff0dc, 3.6);
keyLight.position.set(7, 13, 8); keyLight.castShadow = true;
keyLight.shadow.mapSize.set(3072,3072);
keyLight.shadow.camera.left = -12; keyLight.shadow.camera.right = 12; keyLight.shadow.camera.top = 10; keyLight.shadow.camera.bottom = -10;
keyLight.shadow.bias = -0.00018; keyLight.shadow.normalBias = 0.025;
scene.add(keyLight);
const rimLight = new THREE.DirectionalLight(0x9bc6e5, 1.8); rimLight.position.set(-8, 6, -7); scene.add(rimLight);
const frontFill = new THREE.DirectionalLight(0xffffff, 1.25); frontFill.position.set(9, 4, -3); scene.add(frontFill);
const underFill = new THREE.DirectionalLight(0x8296a2, .55); underFill.position.set(0, -2, 2); scene.add(underFill);
const warmFill = new THREE.PointLight(0xff6a58, 0.22, 24); warmFill.position.set(-1, 3.5, -5); scene.add(warmFill);

const floor = new THREE.Mesh(new THREE.PlaneGeometry(200,200), new THREE.MeshStandardMaterial({color:'#202a31',roughness:.82,metalness:.16}));
floor.rotation.x = -Math.PI/2; floor.position.y = -.06; floor.receiveShadow = true; scene.add(floor);
const grid = new THREE.GridHelper(60,60,'#596a74','#39464e'); grid.position.y = -.05; grid.material.transparent = true; grid.material.opacity = .075; scene.add(grid);

const mat = (color, roughness=.62, metalness=0) => new THREE.MeshStandardMaterial({color,roughness,metalness});
const red = new THREE.MeshPhysicalMaterial({color:'#bd101d',roughness:.24,metalness:.22,clearcoat:.72,clearcoatRoughness:.18,envMapIntensity:1.25});
const redLight = new THREE.MeshPhysicalMaterial({color:'#d41c29',roughness:.27,metalness:.16,clearcoat:.62,clearcoatRoughness:.2,envMapIntensity:1.1});
const redDark = new THREE.MeshPhysicalMaterial({color:'#79111a',roughness:.30,metalness:.28,clearcoat:.38,clearcoatRoughness:.22,envMapIntensity:1.0});
const black = mat('#11171b',.56,.10);
const rubber = mat('#080b0d',.94,.02);
const rubberDetail = mat('#202528',.88,.02);
const steel = new THREE.MeshPhysicalMaterial({color:'#aeb8bd',roughness:.18,metalness:.94,clearcoat:.28,clearcoatRoughness:.12,envMapIntensity:1.45});
const aluminum = new THREE.MeshPhysicalMaterial({color:'#d7dcdd',roughness:.22,metalness:.91,clearcoat:.18,envMapIntensity:1.35});
const darkMetal = mat('#303a40',.42,.72);
const white = mat('#eeece3',.34,.2);
const safetyYellow = mat('#f0d32d',.46,.12);
const glass = new THREE.MeshPhysicalMaterial({color:'#102630',roughness:.10,metalness:.05,transparent:true,opacity:.91,transmission:.08,thickness:.08,ior:1.48,side:THREE.DoubleSide,envMapIntensity:1.2});
const lightWhite = new THREE.MeshStandardMaterial({color:'#f1f7f6',emissive:'#b7d5e6',emissiveIntensity:.35,roughness:.18,metalness:.08});
const lightAmber = new THREE.MeshStandardMaterial({color:'#ffb32e',emissive:'#ff8c18',emissiveIntensity:1.05,roughness:.2});
const lightRed = new THREE.MeshStandardMaterial({color:'#ed303a',emissive:'#ca1c2a',emissiveIntensity:.95,roughness:.18});
const gold = new THREE.MeshStandardMaterial({color:'#e6c46d',roughness:.32,metalness:.45,envMapIntensity:1});

const labels = new THREE.Group(); scene.add(labels);

function box(parent,name,size,position,material,cast=true,receive=true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  mesh.name=name; mesh.position.set(...position); mesh.castShadow=cast; mesh.receiveShadow=receive; parent.add(mesh); return mesh;
}
function cylinder(parent,name,radiusTop,radiusBottom,height,position,material,rotation=[0,0,0],segments=32) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radiusTop,radiusBottom,height,segments),material);
  mesh.name=name; mesh.position.set(...position); mesh.rotation.set(...rotation); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
}
function makeLabel(text,position,color='#f7e5d1') {
  const canvas=document.createElement('canvas'); canvas.width=512; canvas.height=128;
  const ctx=canvas.getContext('2d'); ctx.fillStyle='rgba(12,20,26,.82)'; ctx.fillRect(7,17,498,94);
  ctx.strokeStyle='#d45a54'; ctx.lineWidth=4; ctx.strokeRect(7,17,498,94);
  ctx.font='bold 42px Arial'; ctx.fillStyle=color; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.fillText(text,256,64,470);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace;
  const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,transparent:true,depthTest:false}));
  sprite.position.set(...position); sprite.scale.set(1.4,.35,1); sprite.userData.isLabel=true; labels.add(sprite); return sprite;
}
function canvasTexture(draw,width=1024,height=512) {
  const canvas=document.createElement('canvas'); canvas.width=width; canvas.height=height;
  draw(canvas.getContext('2d'),width,height);
  const texture=new THREE.CanvasTexture(canvas); texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=8; return texture;
}
// -----------------------------------------------------------------------------
// Detailed exterior reconstruction v1.1. Dimensions remain provisional until
// measured on the real unit. Front = +X; driver side = -Z.
// -----------------------------------------------------------------------------
function roundedBox(parent,name,size,position,material,radius=.045,segments=4){
  const geo=new RoundedBoxGeometry(size[0],size[1],size[2],segments,radius);
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.position.set(...position);
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function extrudedProfile(parent,name,points,depth,material,zCenter=0,bevel=.045){
  const shape=new THREE.Shape();shape.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++) shape.lineTo(points[i][0],points[i][1]);
  shape.closePath();
  const geo=new THREE.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:8,steps:1});
  geo.translate(0,0,zCenter-depth/2);
  const mesh=new THREE.Mesh(geo,material);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function rod(parent,name,a,b,radius,material,radial=12){
  const va=new THREE.Vector3(...a),vb=new THREE.Vector3(...b),dir=new THREE.Vector3().subVectors(vb,va);
  const mesh=new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,dir.length(),radial),material);
  mesh.name=name;mesh.position.copy(va).add(vb).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());
  mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function flatStrip(parent,name,a,b,width,thickness,material){
  const dx=b[0]-a[0],dy=b[1]-a[1],length=Math.hypot(dx,dy);
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(length,width,thickness),material);
  mesh.name=name;
  mesh.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
  mesh.rotation.z=Math.atan2(dy,dx);
  mesh.castShadow=false;mesh.receiveShadow=true;parent.add(mesh);return mesh;
}
function makeDiamondTexture(){
  return canvasTexture((ctx,w,h)=>{
    ctx.fillStyle='#bfc6c8';ctx.fillRect(0,0,w,h);
    const s=38;for(let y=-s;y<h+s;y+=s)for(let x=-s;x<w+s;x+=s){
      ctx.save();ctx.translate(x+(Math.floor(y/s)%2)*s/2,y);ctx.beginPath();ctx.moveTo(s/2,3);ctx.lineTo(s-5,s/2);ctx.lineTo(s/2,s-3);ctx.lineTo(5,s/2);ctx.closePath();
      ctx.fillStyle='rgba(245,248,248,.48)';ctx.fill();ctx.strokeStyle='rgba(77,88,93,.38)';ctx.lineWidth=2;ctx.stroke();ctx.restore();
    }
  },512,256);
}
const diamondTexture=makeDiamondTexture();
const diamondMaterial=new THREE.MeshStandardMaterial({map:diamondTexture,color:'#ffffff',roughness:.38,metalness:.72,envMapIntensity:1.1});
const vehicle=new THREE.Group();vehicle.name='B-202 · modelado estructural 3D v3.0';scene.add(vehicle);
const selectableDoors=[];const doorRecords=new Map();

// CHASIS 3D: bastidor escalera, largueros, travesaños, ejes y suspensión.
// Escala visual basada en la cabina Spartan Metro Star de 94 pulgadas de ancho.
const chassisGroup = new THREE.Group(); chassisGroup.name='Chasis Spartan Metro Star 4x2'; vehicle.add(chassisGroup);
for(const side of [-1,1]){
  roundedBox(chassisGroup,'Larguero principal galvanizado',[9.35,.27,.20],[-.22,.68,side*.88],darkMetal,.045,4);
  roundedBox(chassisGroup,'Refuerzo inferior larguero',[8.95,.09,.14],[-.22,.49,side*.88],black,.025,3);
  // Perforaciones y placas de unión del larguero.
  for(let x=-4.35;x<=4.05;x+=.62){
    cylinder(chassisGroup,'Perno de unión de bastidor',.028,.028,.025,[x,.68,side*1.0],aluminum,[Math.PI/2,0,0],12);
  }
}
for(let x=-4.55;x<=4.10;x+=.82){
  roundedBox(chassisGroup,'Travesaño estructural de chasis',[.17,.18,1.72],[x,.68,0],darkMetal,.025,3);
  for(const side of [-1,1])roundedBox(chassisGroup,'Placa soporte travesaño',[.28,.25,.08],[x,.69,side*.90],steel,.025,3);
}
// Dos ejes sencillos: delantero direccional y trasero motriz.
for(const x of [-3.72,2.57]){
  rod(chassisGroup,x<0?'Eje trasero motriz':'Eje delantero direccional',[x,.76,-1.32],[x,.76,1.32],.12,darkMetal,24);
  for(const side of [-1,1]){
    for(let k=0;k<4;k++)rod(chassisGroup,'Paquete de ballestas',[x-.72,.61-k*.035,side*.78],[x+.72,.61-k*.035,side*.78],.025,darkMetal,10);
    roundedBox(chassisGroup,'Soporte delantero ballesta',[.18,.24,.18],[x-.63,.72,side*.78],steel,.025,3);
    roundedBox(chassisGroup,'Soporte posterior ballesta',[.18,.24,.18],[x+.63,.72,side*.78],steel,.025,3);
    rod(chassisGroup,'Amortiguador telescópico',[x+.36,.72,side*.76],[x+.18,1.20,side*.75],.052,steel,12);
    roundedBox(chassisGroup,'Abrazadera de eje',[.18,.09,.22],[x,.72,side*.82],aluminum,.018,3);
  }
}
// Diferencial, árbol cardán, caja de transmisión, bloque motor inferior y depósito.
const diff = new THREE.Mesh(new THREE.SphereGeometry(.29,28,20),darkMetal);diff.name='Carcasa diferencial';diff.position.set(-3.72,.75,0);diff.castShadow=true;chassisGroup.add(diff);
rod(chassisGroup,'Árbol cardán',[-3.48,.85,0],[1.72,.88,0],.075,steel,16);
roundedBox(chassisGroup,'Caja de transmisión',[.92,.55,.88],[1.88,1.02,0],darkMetal,.09,4);
roundedBox(chassisGroup,'Cárter y bloque motor',[1.45,.72,1.18],[3.25,1.10,0],black,.10,4);
for(let side of [-1,1]){
  roundedBox(chassisGroup,'Depósito bajo chasis',[1.55,.42,.62],[-1.22,.48,side*.50],darkMetal,.08,4);
  for(let k=0;k<5;k++)roundedBox(chassisGroup,'Aleta cárter motor',[.11,.42,.86],[3.08+k*.13,.78,side*.38],steel,.018,2);
}
// Apparatus body: softened corners, panel seams and a clearly defined upper cap.
const bodyProfile = new THREE.Shape();
bodyProfile.moveTo(-5.50,1.14);
bodyProfile.lineTo(-4.56,1.14);
bodyProfile.quadraticCurveTo(-4.42,1.61,-3.72,1.63);
bodyProfile.quadraticCurveTo(-3.02,1.61,-2.88,1.14);
bodyProfile.lineTo(1.455,1.14);
bodyProfile.lineTo(1.455,3.33);
bodyProfile.lineTo(-5.50,3.33);
bodyProfile.closePath();
const bodyGeo = new THREE.ExtrudeGeometry(bodyProfile,{depth:2.66,bevelEnabled:true,bevelThickness:.055,bevelSize:.055,bevelSegments:4,curveSegments:14,steps:1});
bodyGeo.translate(0,0,-1.33);
const bodyShell = new THREE.Mesh(bodyGeo,red);bodyShell.name='Carrocería principal Legend Series con arco de rueda';bodyShell.castShadow=true;bodyShell.receiveShadow=true;vehicle.add(bodyShell);
roundedBox(vehicle,'Tapa superior carrocería',[6.98,.16,2.72],[-2.02,3.38,0],redDark,.055,5);
roundedBox(vehicle,'Cubierta superior antideslizante',[6.82,.075,2.62],[-2.02,3.485,0],diamondMaterial,.025,3);
for(const side of [-1,1]){
  roundedBox(vehicle,'Perfil superior de carrocería',[6.92,.105,.105],[-2.02,3.39,side*1.335],aluminum,.035);
  roundedBox(vehicle,'Cantonera superior trasera',[.13,.18,2.58],[-5.43,3.30,0],diamondMaterial,.035);
  roundedBox(vehicle,'Zócalo de carrocería',[6.80,.14,.13],[-2.02,1.16,side*1.365],steel,.035);
  const bodyStripe=[[-5.39,1.43],[-4.63,1.43],[-4.46,1.51],[-4.28,1.59],[-4.03,1.64],[-3.72,1.66],[-3.41,1.64],[-3.16,1.59],[-2.98,1.51],[-2.81,1.43],[1.34,1.43]];
  for(let i=0;i<bodyStripe.length-1;i++)flatStrip(vehicle,'Cinta reflectante blanca de carrocería',[bodyStripe[i][0],bodyStripe[i][1],side*1.392],[bodyStripe[i+1][0],bodyStripe[i+1][1],side*1.392],.045,.014,white);
  roundedBox(vehicle,'Filete inferior carrocería',[6.78,.035,.04],[-2.02,1.28,side*1.36],redDark,.01);
  // Narrow amber side markers distributed along the box body.
  for(const x of [-5.10,-2.95,-.72,.92]){
    roundedBox(vehicle,'Luz lateral de gálibo',[.13,.08,.045],[x,1.73,side*1.365],lightAmber,.025);
  }
  // Diamond-plate rub rail across the upper edge.
  const cap=roundedBox(vehicle,'Borde antideslizante lateral',[6.85,.14,.095],[-2.02,3.30,side*1.365],diamondMaterial,.025);
}

// Three red roll-up compartments per side: wide rear and central doors plus a narrower forward access.
const doorHeight=1.55,doorY=2.44;
for(const c of compartmentMeta.filter(c=>c.id!=='B1')){
  const side=Math.sign(c.z),surface=side*1.37,doorWidth=c.width;
  roundedBox(vehicle,`Marco empotrado ${c.id}`,[doorWidth+.13,doorHeight+.13,.085],[c.x,doorY,surface],darkMetal,.035);
  roundedBox(vehicle,`Cavidad interior ${c.id}`,[doorWidth-.06,doorHeight-.06,.05],[c.x,doorY,side*1.415],black,.025);
  for(const shelfY of [1.72,2.28,2.78]){
    roundedBox(vehicle,`Bandeja interior ${c.id}`,[Math.max(.62,doorWidth-.22),.055,.48],[c.x,shelfY,side*1.18],aluminum,.018);
    roundedBox(vehicle,`Labio bandeja ${c.id}`,[Math.max(.62,doorWidth-.22),.045,.045],[c.x,shelfY+.045,side*1.43],steel,.014);
  }
  // Hinged reference shutter made from individually modelled horizontal slats.
  const pivot=new THREE.Group();pivot.position.set(c.x-doorWidth/2,doorY,side*1.45);vehicle.add(pivot);
  const panel=roundedBox(pivot,`Persiana exterior ${c.id}`,[doorWidth,doorHeight,.075],[doorWidth/2,0,0],redLight,.035,4);
  panel.userData.compartmentId=c.id;selectableDoors.push(panel);
  for(let k=0;k<29;k++){
    const y=-doorHeight/2+.035+k*((doorHeight-.07)/28);
    roundedBox(pivot,`Lama horizontal persiana ${c.id}`,[doorWidth-.085,.035,.026],[doorWidth/2,y,side*.052],k%2?redDark:red,.012,3);
    if(k%4===0) roundedBox(pivot,`Brillo de lama ${c.id}`,[doorWidth-.13,.008,.009],[doorWidth/2,y+.015,side*.067],redLight,.003,2);
  }
  for(const px of [.065,doorWidth-.065]) roundedBox(pivot,`Guía cromada persiana ${c.id}`,[.055,doorHeight+.08,.075],[px,0,side*.075],steel,.02);
  roundedBox(pivot,`Tirador horizontal persiana ${c.id}`,[.76,.075,.06],[doorWidth/2,-doorHeight/2+.11,side*.095],darkMetal,.025);
  roundedBox(pivot,`Barra inferior de refuerzo ${c.id}`,[doorWidth-.18,.055,.035],[doorWidth/2,-doorHeight/2+.19,side*.092],steel,.015,3);
  for(let q=0;q<8;q++)cylinder(pivot,`Remache lama persiana ${c.id}`,.012,.012,.025,[.18+q*(doorWidth-.36)/7,doorHeight/2-.045,side*.10],aluminum,[Math.PI/2,0,0],10);
  for(const px of [.16,doorWidth-.16]){
    cylinder(pivot,`Cierre persiana ${c.id}`,.035,.035,.045,[px,-doorHeight/2+.11,side*.13],steel,[Math.PI/2,0,0],16);
  }
  const tag=makeLabel(c.id,[c.x,doorY+.94,side*1.63]);
  doorRecords.set(c.id,{pivot,door:panel,side,open:false,target:0,label:tag});
}


// Aro de protección del arco de rueda posterior, siguiendo la forma recortada de la carrocería.
for(const side of [-1,1]){
  const liner=new THREE.Mesh(new THREE.TorusGeometry(.70,.035,10,64,Math.PI),black);
  liner.name='Revestimiento interior arco rueda trasera';liner.position.set(-3.72,.79,side*1.375);liner.castShadow=true;vehicle.add(liner);
}

// Cab shell: a shaped, extruded profile with a swept front windscreen, not a simple cube.
// La cabina LFD es una pieza extruida de aluminio con parabrisas inclinado y arco de rueda delantero.
const cabShape = new THREE.Shape();
cabShape.moveTo(.92,1.04);
cabShape.lineTo(1.76,1.04);
cabShape.quadraticCurveTo(1.88,1.59,2.57,1.62);
cabShape.quadraticCurveTo(3.26,1.59,3.38,1.04);
cabShape.lineTo(4.62,1.04);
cabShape.lineTo(4.67,1.17);
cabShape.lineTo(4.67,2.42);
cabShape.quadraticCurveTo(4.67,2.55,4.57,2.62);
cabShape.lineTo(4.12,3.22);
cabShape.quadraticCurveTo(3.95,3.45,3.62,3.49);
cabShape.lineTo(1.10,3.49);
cabShape.quadraticCurveTo(.96,3.46,.96,3.30);
cabShape.lineTo(.92,3.20);
cabShape.closePath();
const cabGeo = new THREE.ExtrudeGeometry(cabShape,{depth:2.39,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:4,curveSegments:14,steps:1});
cabGeo.translate(0,0,-1.195);
const cabShell = new THREE.Mesh(cabGeo,red);cabShell.name='Cabina Spartan Metro Star LFD';cabShell.castShadow=true;cabShell.receiveShadow=true;vehicle.add(cabShell);
roundedBox(vehicle,'Remate techo elevado cabina',[2.60,.11,2.43],[2.28,3.50,0],redDark,.045,5);
// Lower front fascia and rear cab seam details.
roundedBox(vehicle,'Frente bajo de cabina',[.12,1.25,2.52],[4.62,1.88,0],redDark,.045);
// Cabina interior visible a través de los cristales: piso, tablero, volante y asientos.
roundedBox(vehicle,'Piso interior cabina',[3.35,.10,2.20],[2.72,1.15,0],black,.035,3);
roundedBox(vehicle,'Tablero principal cabina',[.34,.42,2.18],[4.00,2.12,0],darkMetal,.055,4);
roundedBox(vehicle,'Consola superior tablero',[.26,.16,1.90],[4.03,2.39,0],black,.035,3);
for(const z of [-.72,-.38,.38,.72])cylinder(vehicle,'Difusor ventilación tablero',.055,.055,.03,[4.19,2.30,z],steel,[0,Math.PI/2,0],20);
// Volante del conductor y columna de dirección, orientados hacia el parabrisas.
const steering=new THREE.Mesh(new THREE.TorusGeometry(.235,.022,10,48),black);steering.name='Volante de dirección';steering.position.set(3.82,2.35,-.66);steering.rotation.y=Math.PI/2;steering.castShadow=true;vehicle.add(steering);
rod(vehicle,'Columna de dirección',[3.82,2.34,-.66],[4.08,2.10,-.66],.026,steel,12);
cylinder(vehicle,'Centro del volante',.085,.085,.08,[3.80,2.35,-.66],darkMetal,[0,Math.PI/2,0],24);
for(let a=0;a<3;a++){const t=a*Math.PI*2/3;rod(vehicle,'Radio volante',[3.80,2.35,-.66],[3.80,2.35+Math.sin(t)*.19,-.66+Math.cos(t)*.19],.012,steel,8);}
// Front row driver/passenger seats and two rear crew seats per side.
function addCabSeat(x,z,label){
  roundedBox(vehicle,`Base asiento ${label}`,[.60,.16,.62],[x,1.36,z],darkMetal,.07,4);
  roundedBox(vehicle,`Cojín asiento ${label}`,[.57,.15,.58],[x,1.47,z],mat('#242d32',.72,.05),.07,4);
  roundedBox(vehicle,`Respaldo asiento ${label}`,[.18,.68,.58],[x-.22,1.83,z],mat('#222a2f',.70,.05),.075,4);
  roundedBox(vehicle,`Reposacabezas ${label}`,[.19,.25,.34],[x-.22,2.27,z],black,.065,4);
}
addCabSeat(3.10,-.68,'conductor');addCabSeat(3.10,.68,'copiloto');
addCabSeat(1.55,-.68,'tripulación posterior izquierdo');addCabSeat(1.55,.68,'tripulación posterior derecho');
roundedBox(vehicle,'Consola central cabina',[.70,.23,.36],[3.20,1.64,0],black,.04,3);
rod(vehicle,'Palanca de cambios',[3.42,1.74,-.05],[3.52,1.98,-.05],.025,steel,10);

for(const side of [-1,1]){
  // Side windows: two crew windows and a larger front door window.
  const windowSpecs=[{x:1.80,w:.85,y:2.95,h:.72},{x:2.79,w:.70,y:2.95,h:.72},{x:3.83,w:.68,y:2.82,h:.82}];
  for(const w of windowSpecs){
    roundedBox(vehicle,'Marco de goma ventana cabina',[w.w+.10,w.h+.10,.075],[w.x,w.y,side*1.215],black,.075,5);
    roundedBox(vehicle,'Cristal lateral cabina',[w.w,w.h,.078],[w.x,w.y,side*1.245],glass,.065,5);
    roundedBox(vehicle,'Borde cromado inferior ventana',[w.w+.05,.025,.035],[w.x,w.y-w.h/2-.045,side*1.255],steel,.009,3);
  }
  // Door cuts, recessed handles and polished grab rails.
  for(const x of [1.48,3.34]) rod(vehicle,'Junta vertical de puerta',[x,1.47,side*1.215],[x,2.68,side*1.365],.012,redDark,8);
  roundedBox(vehicle,'Manija exterior puerta cabina',[.27,.065,.055],[3.47,2.17,side*1.255],darkMetal,.028);
  roundedBox(vehicle,'Asa vertical cromada posterior',[.085,.66,.075],[1.37,2.23,side*1.275],steel,.035);
  roundedBox(vehicle,'Asa vertical cromada delantera',[.075,.54,.065],[3.08,2.23,side*1.275],steel,.03);
  // Rear cab-door and front driver's-door details.
  roundedBox(vehicle,'Marco de panel puerta cabina',[.035,.82,.025],[2.17,1.98,side*1.22],redDark,.01);
  const cabStripe=[[.99,1.39],[1.65,1.39],[1.82,1.48],[2.02,1.58],[2.28,1.64],[2.57,1.66],[2.86,1.64],[3.12,1.58],[3.32,1.48],[3.49,1.39],[4.57,1.39]];
  for(let i=0;i<cabStripe.length-1;i++)flatStrip(vehicle,'Cinta reflectante blanca de cabina',[cabStripe[i][0],cabStripe[i][1],side*1.255],[cabStripe[i+1][0],cabStripe[i+1][1],side*1.255],.045,.014,white);
  roundedBox(vehicle,'Banda roja inferior cabina',[3.50,.035,.045],[2.79,1.29,side*1.235],redDark,.01);
  // Twin mirror assembly and support arms, characteristic of the reference photos.
  rod(vehicle,'Brazo espejo superior',[4.20,2.88,side*1.22],[4.27,2.88,side*1.78],.018,darkMetal);
  rod(vehicle,'Brazo espejo inferior',[4.18,2.55,side*1.22],[4.29,2.55,side*1.78],.014,steel);
  roundedBox(vehicle,'Carcasa espejo principal',[.25,.62,.20],[4.27,2.79,side*1.72],steel,.065);
  roundedBox(vehicle,'Cristal espejo principal',[.035,.50,.145],[4.405,2.79,side*1.74],glass,.035);
  roundedBox(vehicle,'Carcasa espejo auxiliar',[.17,.26,.16],[4.28,2.35,side*1.68],darkMetal,.05);
  roundedBox(vehicle,'Cristal espejo auxiliar',[.03,.18,.12],[4.375,2.35,side*1.70],glass,.025);
  // Front side marker lights and chrome fender lip.
  roundedBox(vehicle,'Luz lateral frontal roja',[.09,.16,.045],[4.48,1.64,side*1.235],lightRed,.025);
  roundedBox(vehicle,'Luz lateral frontal ámbar',[.09,.11,.045],[4.48,1.43,side*1.235],lightAmber,.02);
  // Two pressed vents on the low cab side panel, above the running board.
  for(let k=0;k<3;k++)roundedBox(vehicle,'Ranura de ventilación cabina',[.16,.018,.018],[4.02+k*.12,1.18,side*1.24],darkMetal,.006,2);
}

// Slanted, split front windshield with dark seals and two wipers.
function quadMesh(name,pts,material){
  const g=new THREE.BufferGeometry();const verts=[...pts[0],...pts[1],...pts[2],...pts[0],...pts[2],...pts[3]];
  g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.computeVertexNormals();
  const m=new THREE.Mesh(g,material);m.name=name;m.material.side=THREE.DoubleSide;m.castShadow=false;m.receiveShadow=true;vehicle.add(m);return m;
}
for(const pane of [-1,1]){
  const z0=pane<0?-.035:.045,z1=pane<0?-1.18:1.18;
  const pts=[[4.55,2.52,z1],[4.10,3.25,z1],[4.10,3.25,z0],[4.55,2.52,z0]];
  quadMesh('Parabrisas panorámico dividido',pts,glass);
}
rod(vehicle,'Divisor central parabrisas',[4.55,2.51,0],[4.10,3.25,0],.034,black,12);
for(const side of [-1,1]){
  rod(vehicle,'Junta lateral parabrisas',[4.55,2.51,side*1.20],[4.10,3.25,side*1.20],.035,black,12);
  rod(vehicle,'Limpiaparabrisas',[4.52,2.55,side*.12],[4.50,2.56,side*.86],.022,black,10);
  rod(vehicle,'Brazo limpiaparabrisas',[4.54,2.58,side*.43],[4.49,2.61,side*.84],.016,steel,8);
}
// Roof brow and the row of small marker lamps visible above the windshield.
roundedBox(vehicle,'Visera superior frontal',[.26,.16,2.36],[4.10,3.46,0],redDark,.06);
for(let z=-1.04;z<=1.05;z+=.52){
  roundedBox(vehicle,'Luz de gálibo superior',[.12,.105,.19],[4.22,3.50,z],lightAmber,.035);
}
// Roof-mounted low profile emergency light housing.
roundedBox(vehicle,'Base barra de emergencia',[.60,.11,2.04],[3.18,3.62,0],black,.055);
for(let z=-.94;z<=.95;z+=.315){
  roundedBox(vehicle,'Módulo LED rojo barra',[.39,.17,.22],[3.20,3.75,z],lightRed,.065);
}
for(const z of [-1.13,1.13]) roundedBox(vehicle,'Luz de trabajo superior',[.22,.12,.28],[1.30,3.63,z],lightWhite,.05);

// Front grill: brushed-metal frame with several rows of rounded horizontal apertures.
roundedBox(vehicle,'Marco cromado parrilla',[.12,1.03,1.95],[4.70,2.10,0],steel,.07,5);
roundedBox(vehicle,'Placa de acero perforada parrilla',[.055,.91,1.79],[4.775,2.10,0],aluminum,.045,4);
const capsuleGeo=new THREE.CapsuleGeometry(.055,.23,4,10,12);
for(const y of [1.72,1.91,2.10,2.29,2.48]){
  for(const z of [-.69,-.35,0,.35,.69]){
    const hole=new THREE.Mesh(capsuleGeo,black);hole.name='Ranura ovalada parrilla';hole.rotation.x=Math.PI/2;hole.position.set(4.814,y,z);hole.scale.set(1,1,1);vehicle.add(hole);
  }
}
// Slim cross-braces and the central Spartan medallion.
for(const y of [1.62,2.62]) roundedBox(vehicle,'Travesaño parrilla',[.06,.045,1.88],[4.82,y,0],aluminum,.015);
roundedBox(vehicle,'Placa superior SPARTAN',[.055,.18,.65],[4.82,2.69,0],darkMetal,.035);
// El nombre SPARTAN se añade como letras extruidas en la fase de tipografía 3D.

// Twin rectangular headlamp clusters: red/amber upper lenses and two clear lamps below.
for(const side of [-1,1]){
  const z=side*1.08;
  roundedBox(vehicle,'Marco exterior conjunto óptico',[.14,.88,.60],[4.70,2.02,z],steel,.075,5);
  roundedBox(vehicle,'Fondo negro conjunto óptico',[.075,.79,.51],[4.79,2.02,z],black,.05,4);
  roundedBox(vehicle,'Lente rojo superior',[.055,.17,.22],[4.84,2.30,z-side*.125],lightRed,.035);
  roundedBox(vehicle,'Lente ámbar superior',[.055,.17,.22],[4.84,2.30,z+side*.125],lightAmber,.035);
  for(const zz of [z-side*.125,z+side*.125]){
    roundedBox(vehicle,'Marco faro inferior',[.07,.27,.22],[4.84,1.95,zz],steel,.025);
    roundedBox(vehicle,'Lente faro inferior',[.045,.20,.16],[4.88,1.95,zz],lightWhite,.025);
    roundedBox(vehicle,'Reflector interior faro',[.025,.11,.10],[4.905,1.95,zz],white,.018);
  }
}
// Large polished bumper with a checker-plate tread and central winch opening.
roundedBox(vehicle,'Parachoques cromado frontal',[.46,.40,3.48],[4.90,.82,0],steel,.105,6);
roundedBox(vehicle,'Alma oscura parachoques',[.08,.18,2.84],[5.145,.78,0],darkMetal,.045);
roundedBox(vehicle,'Placa antideslizante superior parachoques',[.47,.075,3.30],[4.91,1.04,0],diamondMaterial,.04);
roundedBox(vehicle,'Hueco central de malacate',[.045,.18,.68],[5.154,.80,0],black,.035);
cylinder(vehicle,'Tambor malacate frontal',.10,.10,.52,[5.18,.81,0],darkMetal,[Math.PI/2,0,0],28);
for(const z of [-.20,-.10,0,.10,.20])rod(vehicle,'Guía horizontal malacate',[5.19,.76,z],[5.19,.86,z],.008,steel,8);
// Registration plate copied from the legible front/rear photographs (EUD-536).
roundedBox(vehicle,'Marco de matrícula delantera',[.065,.30,.80],[4.91,1.53,0],steel,.035,4);
roundedBox(vehicle,'Base matrícula delantera',[.035,.25,.74],[4.955,1.53,0],redDark,.018,3);
// Matrículas y números: bases físicas sin canvas ni calcomanías. Las letras se extruyen en 3D.
roundedBox(vehicle,'Marco placa frontal',[.045,.30,.80],[4.91,1.53,0],steel,.025,4);
roundedBox(vehicle,'Base placa frontal',[.025,.255,.75],[4.946,1.53,0],redDark,.018,3);
roundedBox(vehicle,'Placa interior frontal',[.016,.22,.69],[4.966,1.53,0],darkMetal,.012,2);
for(const z of [-1.12,1.12])roundedBox(vehicle,'Base número 202 frontal',[.025,.15,.40],[4.69,1.37,z],white,.015,3);
// El texto PERU / EUD-536 y los números se añaden como geometría extruida.

for(const z of [-1.35,1.35]){
  roundedBox(vehicle,'Tapa lateral parachoques',[.38,.34,.40],[4.91,.83,z],aluminum,.09);
  if(z<0){
    cylinder(vehicle,'Alojamiento de gancho frontal',.145,.145,.11,[5.13,.80,z],darkMetal,[Math.PI/2,0,0],32);
    cylinder(vehicle,'Aro de boca de remolque frontal',.112,.112,.13,[5.17,.80,z],steel,[Math.PI/2,0,0],32);
    cylinder(vehicle,'Interior oscuro boca de remolque',.078,.078,.14,[5.19,.80,z],black,[Math.PI/2,0,0],32);
  } else {
    cylinder(vehicle,'Tapa circular cerrada parachoques',.135,.135,.12,[5.13,.80,z],steel,[Math.PI/2,0,0],32);
    cylinder(vehicle,'Centro de tapa circular',.045,.045,.14,[5.18,.80,z],darkMetal,[Math.PI/2,0,0],24);
  }
}

// Fine fasteners, brushed trim and inset bumper details visible in the frontal photograph.
for(const z of [-.91,.91]){
  for(const y of [1.67,2.53]) cylinder(vehicle,'Tornillo marco parrilla',.026,.026,.03,[4.84,y,z],darkMetal,[0,Math.PI/2,0],12);
  cylinder(vehicle,'Reflector red bumper',.075,.075,.06,[5.15,.82,z],lightRed,[Math.PI/2,0,0],24);
}
for(const z of [-1.43,1.43]){
  roundedBox(vehicle,'Reflector lateral parachoques',[.08,.18,.27],[5.04,.82,z],lightRed,.035);
  roundedBox(vehicle,'Tapa cromada esquina parachoques',[.16,.25,.34],[4.97,.83,z],aluminum,.06);
}

// Axles, detailed tyres, wheel hubs and formed stainless fender arches.
function makeWheel(x,z,tag){
  cylinder(vehicle,`Neumático radial ${tag}`,.735,.735,.48,[x,.79,z],rubber,[Math.PI/2,0,0],72);
  const side=Math.sign(z);
  // Tread blocks around the circumference: deliberately separate geometry so the
  // tyre reads as rubber instead of a smooth black cylinder in close-up views.
  for(let k=0;k<32;k++){
    const a=(k/32)*Math.PI*2;
    const tread=roundedBox(vehicle,`Taco de banda de rodadura ${tag}`,[.145,.095,.405],
      [x+Math.sin(a)*.718,.79+Math.cos(a)*.718,z],rubber,.024,3);
    tread.rotation.z=-a;
  }
  // Two subtle sidewall rings and molded sidewall rib markers.
  for(const rr of [.625,.675]){
    const ring=new THREE.Mesh(new THREE.TorusGeometry(rr,.012,8,72),mat('#171c1f',.82,.04));
    ring.name=`Relieve lateral de neumático ${tag}`;ring.position.set(x,.79,z+side*.247);ring.castShadow=true;vehicle.add(ring);
  }
  for(let k=0;k<24;k++){
    const a=(k/24)*Math.PI*2;
    const rib=roundedBox(vehicle,`Relieve lateral neumático ${tag}`,[.035,.012,.018],
      [x+Math.sin(a)*.69,.79+Math.cos(a)*.69,z+side*.249],rubberDetail,.004,2);
    rib.rotation.z=-a;
  }
  const outer=z+side*.255;
  cylinder(vehicle,`Aro de acero blanco ${tag}`,.48,.48,.50,[x,.79,outer],white,[Math.PI/2,0,0],56);
  cylinder(vehicle,`Disco interior rueda ${tag}`,.355,.355,.515,[x,.79,outer+Math.sign(z)*.015],steel,[Math.PI/2,0,0],48);
  cylinder(vehicle,`Cubo central ${tag}`,.19,.19,.535,[x,.79,outer+Math.sign(z)*.03],darkMetal,[Math.PI/2,0,0],32);
  cylinder(vehicle,`Tapa de cubo ${tag}`,.115,.115,.55,[x,.79,outer+Math.sign(z)*.045],aluminum,[Math.PI/2,0,0],32);
  for(let k=0;k<10;k++){
    const a=k/10*Math.PI*2;
    cylinder(vehicle,`Perno rueda ${tag}`,.034,.034,.54,[x+Math.cos(a)*.315,.79+Math.sin(a)*.315,outer+Math.sign(z)*.045],darkMetal,[Math.PI/2,0,0],12);
  }
  const trim=new THREE.Mesh(new THREE.TorusGeometry(.81,.055,12,64,Math.PI),steel);
  trim.name=`Arco superior guardabarros ${tag}`;trim.position.set(x,.79,side*1.54);trim.castShadow=true;vehicle.add(trim);
  // short stainless wheel-arch end caps
  for(const a of [0,Math.PI]) roundedBox(vehicle,'Remate guardabarros',[.11,.15,.08],[x+Math.cos(a)*.80,.79+Math.sin(a)*.80,side*1.54],aluminum,.035);
}
for(const side of [-1,1]){
  makeWheel(-3.72,side*1.44,`posterior ${side}`);
  makeWheel(2.57,side*1.30,`delantero ${side}`);
  const frontLiner=new THREE.Mesh(new THREE.TorusGeometry(.70,.035,10,64,Math.PI),black);
  frontLiner.name='Revestimiento interior arco rueda delantero';frontLiner.position.set(2.57,.79,side*1.245);frontLiner.castShadow=true;vehicle.add(frontLiner);
  roundedBox(vehicle,'Estribo metálico cabina',[1.25,.14,.48],[2.08,.91,side*1.51],diamondMaterial,.045);
  roundedBox(vehicle,'Soporte de estribo',[.18,.30,.20],[2.08,.70,side*1.37],darkMetal,.025);
}

// Placas físicas sin fotografías ni calcomanías: la rotulación real se incorporará en una fase posterior.
for(const side of [-1,1]){
  // Medallón circular de puerta, cuerpo, aro y relieve 3D sin imagen aplicada.
  cylinder(vehicle,'Base medallón de cabina',.19,.19,.045,[3.58,1.96,side*1.255],gold,[Math.PI/2,0,0],40);
  cylinder(vehicle,'Centro medallón de cabina',.145,.145,.055,[3.58,1.96,side*1.282],redDark,[Math.PI/2,0,0],40);
  cylinder(vehicle,'Anillo medallón de cabina',.16,.16,.065,[3.58,1.96,side*1.30],gold,[Math.PI/2,0,0],40);
  // Superficie plana de identificación en el panel de la puerta, pendiente de calcomanía real.
  roundedBox(vehicle,'Placa lisa identificación lateral',[.72,.25,.025],[2.16,2.04,side*1.245],redDark,.025,3);
}

// Tipografía extruida auténticamente en 3D, sin imágenes de referencia.
const fontLoader3D = new FontLoader();
fontLoader3D.load('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/fonts/helvetiker_bold.typeface.json',font=>{
  function add3DText(text,size,depth,position,material,rotationY=0,align='center'){
    const geo=new TextGeometry(text,{font,size,height:depth,curveSegments:6,bevelEnabled:true,bevelThickness:.006,bevelSize:.004,bevelSegments:2});
    geo.computeBoundingBox();
    const bb=geo.boundingBox;
    if(align==='center')geo.translate(-(bb.max.x-bb.min.x)/2,0,0);
    const mesh=new THREE.Mesh(geo,material);mesh.name=`Texto 3D ${text}`;mesh.position.set(...position);mesh.rotation.y=rotationY;mesh.castShadow=true;vehicle.add(mesh);return mesh;
  }
  for(const side of [-1,1]){
    add3DText('JESUS MARIA',.105,.018,[1.72,2.02,side*1.255],gold,side<0?Math.PI:0);
    add3DText('202',.39,.025,[1.72,1.53,side*1.255],gold,side<0?Math.PI:0);
  }
  // Raised lettering on the grille, front plate and windshield marking.
  add3DText('SPARTAN',.09,.018,[4.865,2.66,0],white,Math.PI/2);
  add3DText('PERU',.065,.010,[4.984,1.62,0],white,Math.PI/2);
  add3DText('EUD-536',.112,.012,[4.985,1.43,0],white,Math.PI/2);
  for(const side of [-1,1])add3DText('202',.125,.015,[4.705,1.31,side*1.12],gold,Math.PI/2);
  add3DText('202',.19,.018,[4.49,2.66,-.86],white,Math.PI/2);
  // Rear identity and plate, oriented toward the back (-X).
  add3DText('202',.55,.026,[-5.79,1.82,0],gold,-Math.PI/2);
  add3DText('EUD-536',.095,.012,[-5.80,1.02,1.02],white,-Math.PI/2);
  // Pump upper cover carries the model badge as raised letters, not a printed card.
  add3DText('SPARTAN',.075,.012,[.80,3.39,-1.62],white,0);
  add3DText('LEGEND SERIES',.042,.009,[.80,3.27,-1.62],white,0);
},undefined,error=>console.warn('Tipografía 3D no disponible:',error));

// PANEL DE BOMBA tridimensional: caja superior, tablero de inoxidable, manómetros,
// controlador electrónico, válvulas, puertos de aspiración/descarga y peldaño diamantado.
const pump = new THREE.Group();pump.name='Panel de bomba Legend Series';pump.position.x=.68;vehicle.add(pump);
roundedBox(pump,'Marco perimetral tablero de bomba',[1.50,1.72,.14],[.12,2.28,-1.42],steel,.045,4);
roundedBox(pump,'Fondo de acero inoxidable',[1.36,1.58,.055],[.12,2.28,-1.515],darkMetal,.025,3);
// Caja superior independiente con puerta diamantada y bisagras.
roundedBox(pump,'Puerta superior de bomba',[1.34,.64,.09],[.12,3.40,-1.50],diamondMaterial,.035,4);
roundedBox(pump,'Marco negro puerta superior',[1.40,.70,.045],[.12,3.40,-1.46],black,.025,3);
roundedBox(pump,'Tapa lisa superior Legend',[1.20,.56,.04],[.12,3.40,-1.555],diamondMaterial,.02,3);
for(const x of [-.47,.71]){
  for(const y of [3.13,3.67])cylinder(pump,'Perno bisagra puerta bomba',.025,.025,.045,[x,y,-1.59],aluminum,[Math.PI/2,0,0],12);
}
// Cortina de lona roja plegada a la izquierda del módulo superior, reproducida en geometría.
const curtainMat=mat('#84252b',.86,.02);
const curtainGeo=new THREE.PlaneGeometry(.43,.75,8,12);
const curtainPos=curtainGeo.attributes.position;
for(let i=0;i<curtainPos.count;i++){const x=curtainPos.getX(i),y=curtainPos.getY(i);curtainPos.setZ(i,.035*Math.sin((x+0.215)*Math.PI*10/.43)+.018*Math.sin(y*18));}
curtainGeo.computeVertexNormals();
const curtain=new THREE.Mesh(curtainGeo,new THREE.MeshStandardMaterial({color:'#84252b',roughness:.92,side:THREE.DoubleSide}));
curtain.name='Cortina plegada de lona roja del panel';curtain.position.set(-.83,3.39,-1.59);curtain.castShadow=true;pump.add(curtain);
rod(pump,'Barra superior sujeción cortina',[-1.06,3.79,-1.56],[-.60,3.79,-1.56],.025,steel,10);
roundedBox(pump,'Placa de identificación Legend',[.70,.12,.02],[.12,3.40,-1.585],black,.015,2);
// Controlador digital superior derecho.
roundedBox(pump,'Marco controlador bomba',[.49,.29,.055],[.44,2.90,-1.56],black,.025,3);
roundedBox(pump,'Pantalla controlador bomba',[.39,.18,.018],[.44,2.91,-1.595],mat('#263b43',.22,.18),.012,3);
for(let i=0;i<4;i++)cylinder(pump,'Botón controlador bomba',.018,.018,.025,[.30+i*.095,2.78,-1.60],i%2?lightAmber:lightWhite,[Math.PI/2,0,0],12);
// Six primary pressure/vacuum gauges, arranged in one clear horizontal row.
for(let i=0;i<6;i++){
  const x=-.47+i*.235,y=2.55;
  cylinder(pump,'Aro cromado manómetro',.105,.105,.055,[x,y,-1.57],steel,[Math.PI/2,0,0],36);
  cylinder(pump,'Bisel oscuro manómetro',.087,.087,.06,[x,y,-1.61],black,[Math.PI/2,0,0],36);
  cylinder(pump,'Cristal blanco manómetro',.072,.072,.064,[x,y,-1.65],white,[Math.PI/2,0,0],36);
  rod(pump,'Aguja 3D manómetro',[x,y,-1.692],[x+.028,y+.034,-1.692],.006,redDark,8);
  cylinder(pump,'Pivote de aguja manómetro',.012,.012,.018,[x,y,-1.70],darkMetal,[Math.PI/2,0,0],12);
}
// Colored functional labels/controls below the gauge row.
for(let i=0;i<6;i++){
  roundedBox(pump,'Etiqueta de válvula',[.17,.055,.025],[-.48+i*.24,2.34,-1.585],i===0?lightAmber:(i===1?lightRed:(i===2?lightWhite:(i===3?lightAmber:(i===4?lightWhite:lightRed)))),.012,2);
}
// Two large valve wheels and a third auxiliary handwheel.
for(let i=0;i<3;i++){
  const x=-.32+i*.44,y=2.02,r=i===1?.14:.115;
  cylinder(pump,'Cuerpo válvula de bomba',r,r,.11,[x,y,-1.59],steel,[Math.PI/2,0,0],32);
  const ring=new THREE.Mesh(new THREE.TorusGeometry(r*.82,.018,8,32),aluminum);ring.name='Volante circular de válvula';ring.position.set(x,y,-1.69);pump.add(ring);
  cylinder(pump,'Eje central volante',.042,.042,.14,[x,y,-1.70],darkMetal,[Math.PI/2,0,0],18);
  for(let a=0;a<4;a++){
    const theta=a*Math.PI/2;
    rod(pump,'Radio volante válvula',[x+Math.cos(theta)*r*.18,y+Math.sin(theta)*r*.18,-1.70],[x+Math.cos(theta)*r*.78,y+Math.sin(theta)*r*.78,-1.70],.012,aluminum,8);
  }
}
// Large suction port with protective fan cage at lower left.
cylinder(pump,'Base de boca principal de aspiración',.24,.24,.13,[-.43,1.72,-1.61],darkMetal,[Math.PI/2,0,0],40);
cylinder(pump,'Aro exterior boca principal',.195,.195,.15,[-.43,1.72,-1.69],steel,[Math.PI/2,0,0],40);
cylinder(pump,'Interior oscuro aspiración',.145,.145,.16,[-.43,1.72,-1.73],black,[Math.PI/2,0,0],36);
for(let a=0;a<8;a++){
  const t=a*Math.PI/4;
  rod(pump,'Reja boca de aspiración',[-.43+Math.cos(t)*.045,1.72+Math.sin(t)*.045,-1.755],[-.43+Math.cos(t)*.14,1.72+Math.sin(t)*.14,-1.755],.008,steel,8);
}
// Lever, selector and lower discharge controls.
rod(pump,'Palanca de selección de bomba',[.48,1.67,-1.59],[.62,2.05,-1.69],.032,steel,12);
roundedBox(pump,'Empuñadura palanca',[.12,.09,.10],[.62,2.05,-1.70],black,.035,3);
for(let i=0;i<4;i++){
  cylinder(pump,'Válvula inferior de drenaje',.065,.065,.10,[-.38+i*.31,1.48,-1.61],steel,[Math.PI/2,0,0],22);
  cylinder(pump,'Centro válvula inferior',.025,.025,.12,[-.38+i*.31,1.48,-1.68],darkMetal,[Math.PI/2,0,0],16);
  roundedBox(pump,'Etiqueta grabada válvula inferior',[.12,.045,.018],[-.38+i*.31,1.61,-1.62],black,.008,2);
}
// Two smaller discharge ports with threaded collars and removable caps.
for(const x of [.32,.72]){
  cylinder(pump,'Boca auxiliar de descarga',.085,.085,.12,[x,1.80,-1.64],darkMetal,[Math.PI/2,0,0],24);
  cylinder(pump,'Aro roscado descarga auxiliar',.067,.067,.14,[x,1.80,-1.71],steel,[Math.PI/2,0,0],24);
  cylinder(pump,'Tapón central descarga auxiliar',.044,.044,.15,[x,1.80,-1.74],black,[Math.PI/2,0,0],20);
}
// Teléfono/cable de micrófono and lower cable conduit.
roundedBox(pump,'Soporte micrófono bomba',[.13,.28,.12],[-.68,2.00,-1.52],steel,.025,3);
rod(pump,'Cable espiral micrófono',[ -.68,1.90,-1.58],[-.74,1.38,-1.60],.018,black,10);
// Wide diamond-plate work step immediately below the panel.
roundedBox(pump,'Escalón diamantado bajo panel bomba',[1.55,.18,.72],[.12,1.06,-1.55],diamondMaterial,.035,4);
for(const x of [-.54,.78])roundedBox(pump,'Soporte escalón bomba',[.12,.30,.16],[x,.89,-1.34],darkMetal,.025,3);
// Rear face with the actual yellow/red chevron treatment, access hatch and ladder.
roundedBox(vehicle,'Marco posterior de carrocería',[.16,2.12,2.76],[-5.47,2.25,0],darkMetal,.055);
// Panel trasero con señalización amarilla y roja construida con piezas 3D, no una imagen.
roundedBox(vehicle,'Fondo amarillo señalización posterior',[.035,1.93,2.56],[-5.565,2.29,0],safetyYellow,.012,2);
function rearStripe(name,a,b,width,material){
  const p1=new THREE.Vector3(-5.59,a[0],a[1]),p2=new THREE.Vector3(-5.59,b[0],b[1]);
  const d=p2.clone().sub(p1),mesh=new THREE.Mesh(new THREE.BoxGeometry(.045,d.length(),width),material);
  mesh.name=name;mesh.position.copy(p1.add(p2).multiplyScalar(.5));mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());mesh.castShadow=true;vehicle.add(mesh);return mesh;
}
// Repetición de chevrones diagonales en V sobre la cara posterior.
for(let z=-1.05;z<=.95;z+=.52){
  rearStripe('Franja roja diagonal posterior',[1.40,z],[2.28,z+.46],.21,redDark);
  rearStripe('Franja roja diagonal posterior',[2.28,z+.46],[3.13,z],.21,redDark);
}
// Travesaño reflectante de separación superior.
roundedBox(vehicle,'Cantonera reflectante posterior',[.06,.10,2.60],[-5.60,3.23,0],steel,.02,3);
// Aluminum access plates to either side of the hatch.
for(const z of [-1.02,1.02]){
  roundedBox(vehicle,'Caja lateral trasera diamantada',[.14,1.12,.62],[-5.58,2.24,z],diamondMaterial,.035,5);
  roundedBox(vehicle,'Marco panel lateral posterior',[.07,1.18,.68],[-5.665,2.24,z],steel,.035,4);
  roundedBox(vehicle,'Cierre caja posterior',[.075,.12,.15],[-5.71,2.24,z],darkMetal,.025);
  roundedBox(vehicle,'Manija abatible caja posterior',[.05,.26,.055],[-5.735,2.24,z+.18],aluminum,.02);
  for(const yy of [1.78,2.70]) for(const zz of [z-.24,z+.24]) cylinder(vehicle,'Remache panel posterior',.022,.022,.025,[-5.75,yy,zz],darkMetal,[0,Math.PI/2,0],12);
}
roundedBox(vehicle,'Marco portón central 202',[.12,1.24,1.60],[-5.62,1.93,0],darkMetal,.035);
// Rear shutter is a real selectable moving assembly; the chevrons remain visible behind it.
const rearPivot=new THREE.Group();rearPivot.position.set(-5.70,1.93,-.74);vehicle.add(rearPivot);
const rearDoor=roundedBox(rearPivot,'Portón persiana posterior',[.09,1.14,1.48],[0,0,.74],redDark,.025);
rearDoor.userData.compartmentId='B1';selectableDoors.push(rearDoor);
for(let y=-.50;y<=.51;y+=.13) roundedBox(rearPivot,'Lama portón posterior',[.035,.022,1.43],[-.055,y,.74],redLight,.008,2);
for(const y of [-.47,-.36,-.25])roundedBox(rearPivot,'Franja reflectante blanca portón',[.052,.035,1.40],[-.078,y,.74],white,.008,2);
// Número trasero 202: texto extruido 3D cargado junto con las demás letras.
// Rear registration plate is placed low, based on the rear three-quarter photograph.
roundedBox(vehicle,'Base roja de matrícula posterior',[.07,.25,.66],[-5.705,1.04,1.02],redDark,.025,3);
roundedBox(vehicle,'Marco claro de matrícula posterior',[.035,.22,.62],[-5.751,1.04,1.02],white,.018,3);
roundedBox(vehicle,'Placa oscura interior posterior',[.018,.185,.57],[-5.775,1.04,1.02],darkMetal,.012,2);
roundedBox(rearPivot,'Tirador portón posterior',[.065,.09,.36],[-.09,-.40,.74],steel,.025);
for(const z of [.16,1.32]) roundedBox(rearPivot,'Cierre portón posterior',[.07,.17,.08],[-.085,.0,z],darkMetal,.02);
roundedBox(vehicle,'Plataforma posterior antideslizante',[.62,.13,2.88],[-5.65,.91,0],diamondMaterial,.035);
roundedBox(vehicle,'Parachoques trasero',[.32,.20,2.96],[-5.84,.78,0],steel,.055);
// Rear step lights, upper work lamps and a vertical access ladder on driver side.
for(const z of [-1.12,1.12]){
  roundedBox(vehicle,'Piloto posterior rojo',[.095,.36,.28],[-5.68,1.34,z],lightRed,.035);
  roundedBox(vehicle,'Piloto posterior claro',[.095,.22,.28],[-5.68,1.05,z],lightWhite,.03);
  cylinder(vehicle,'Baliza roja posterior',.14,.14,.18,[-5.18,3.56,z],lightRed,[0,0,0],24);
  roundedBox(vehicle,'Foco trabajo posterior',[.18,.22,.32],[-5.52,3.43,z],lightWhite,.045);
}
for(const z of [-1.26,-.82]) rod(vehicle,'Larguero escalera posterior',[-5.68,1.05,z],[-5.68,3.43,z],.024,steel,12);
for(let y=1.20;y<3.35;y+=.31) rod(vehicle,'Peldaño escalera posterior',[-5.70,y,-1.26],[-5.70,y,-.82],.018,aluminum,10);
// Upper rear equipment shroud: rounded textile cover with raised seams, not a photo plane.
const rearFabric=mat('#64232a',.94,.01);
roundedBox(vehicle,'Cubierta superior trasera de lona',[.66,.43,2.40],[-5.36,3.49,0],rearFabric,.17,7);
for(let z=-.90;z<=.91;z+=.30)rod(vehicle,'Costura longitudinal lona trasera',[-5.59,3.50,z],[-5.13,3.50,z],.012,redDark,8);
for(const z of [-.96,.96])roundedBox(vehicle,'Correa lateral cubierta posterior',[.12,.39,.06],[-5.36,3.49,z],darkMetal,.025,3);
roundedBox(vehicle,'Borde metálico cubierta posterior',[.09,.09,2.47],[-5.71,3.31,0],aluminum,.035,4);
for(const z of [-1.05,1.05]){
  cylinder(vehicle,'Soporte lateral cubierta posterior',.075,.075,.24,[-5.47,3.56,z],darkMetal,[0,0,0],20);
  roundedBox(vehicle,'Tapa lateral cubierta posterior',[.14,.16,.16],[-5.48,3.58,z],steel,.04);
}

// Rear access hatch is selectable and animated from the hinge at the left edge.
doorRecords.set('B1',{pivot:rearPivot,door:rearDoor,side:1,open:false,target:0,label:makeLabel('B1',[-5.90,2.75,0])});

// Rear hose outlet and coupling: the photos show a dark projecting connection at the right side of the rear panel.
const rearOutletBase=new THREE.Mesh(new THREE.CylinderGeometry(.25,.25,.13,40),darkMetal);
rearOutletBase.name='Base de conexión posterior';rearOutletBase.rotation.z=Math.PI/2;rearOutletBase.position.set(-5.68,2.56,.73);rearOutletBase.castShadow=true;vehicle.add(rearOutletBase);
const rearOutletRim=new THREE.Mesh(new THREE.CylinderGeometry(.19,.19,.16,40),aluminum);rearOutletRim.name='Aro de conexión posterior';rearOutletRim.rotation.z=Math.PI/2;rearOutletRim.position.set(-5.78,2.56,.73);rearOutletRim.castShadow=true;vehicle.add(rearOutletRim);
const rearOutletInner=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.19,32),black);rearOutletInner.name='Boca de conexión posterior';rearOutletInner.rotation.z=Math.PI/2;rearOutletInner.position.set(-5.88,2.56,.73);vehicle.add(rearOutletInner);
rod(vehicle,'Cuello conexión posterior',[-5.80,2.56,.73],[-6.02,2.56,.73],.11,darkMetal,24);
// Rear light stacks: red, amber and clear modules in separated metal bezels.
for(const z of [-1.19,1.19]){
  roundedBox(vehicle,'Marco conjunto óptico posterior',[.13,.74,.36],[-5.70,1.43,z],steel,.055,4);
  roundedBox(vehicle,'Fondo óptico posterior',[.06,.66,.29],[-5.78,1.43,z],black,.035,4);
  roundedBox(vehicle,'Luz roja superior posterior',[.055,.20,.235],[-5.82,1.63,z],lightRed,.035);
  roundedBox(vehicle,'Luz ámbar central posterior',[.055,.16,.235],[-5.82,1.43,z],lightAmber,.03);
  roundedBox(vehicle,'Luz blanca inferior posterior',[.055,.16,.235],[-5.82,1.23,z],lightWhite,.03);
}
// A second lower tread step and side access plates, separated around the wheel openings.
for(const side of [-1,1]){
  roundedBox(vehicle,'Estribo diamantado lateral posterior',[1.10,.12,.38],[-4.55,.96,side*1.51],diamondMaterial,.035,4);
  roundedBox(vehicle,'Estribo diamantado lateral central',[1.52,.12,.38],[-.80,.96,side*1.51],diamondMaterial,.035,4);
  roundedBox(vehicle,'Perfil exterior de estribo',[5.10,.055,.06],[-1.75,.88,side*1.51],steel,.02,3);
  for(const x of [-5.0,-4.15,-1.55,-.25,.65]){
    cylinder(vehicle,'Perno de perfil lateral',.025,.025,.035,[x,1.10,side*1.46],aluminum,[Math.PI/2,0,0],12);
  }
  // Small service-door hinges and recessed catches add scale to the equipment body.
  for(const x of [-5.27,-2.80,-.92]){
    roundedBox(vehicle,'Bisagra de compartimento',[.13,.075,.055],[x,1.72,side*1.43],steel,.02,3);
    cylinder(vehicle,'Pivote bisagra compartimento',.035,.035,.075,[x,1.72,side*1.46],darkMetal,[Math.PI/2,0,0],12);
  }
}


// Paneles inferiores de acceso, cierres, bisagras y juntas reales de la caja de equipos.
for(const side of [-1,1]){
  for(const x of [-5.20,-2.87,-.43]){
    roundedBox(vehicle,'Placa de cierre vertical de carrocería',[.11,.18,.045],[x,1.82,side*1.40],steel,.018,3);
    cylinder(vehicle,'Perno de cierre de carrocería',.022,.022,.03,[x,1.82,side*1.43],darkMetal,[Math.PI/2,0,0],12);
  }
  for(const x of [-5.25,-2.82,-.40]){
    for(const y of [1.55,3.10])roundedBox(vehicle,'Bisagra reforzada de portón',[.16,.065,.05],[x,y,side*1.40],steel,.018,3);
  }
  // Tres reflectores ámbar de posición próximos al zócalo.
  for(const x of [-4.90,-2.25,.65])roundedBox(vehicle,'Reflector ámbar longitudinal',[.16,.075,.045],[x,1.70,side*1.405],lightAmber,.025,3);
}

// Additional practical fittings visible in the reference views.
for(const side of [-1,1]){
  // Thin corner edge profile, not a projecting tube.
  rod(vehicle,'Perfil delgado de esquina posterior',[-5.35,1.18,side*1.39],[-5.35,3.37,side*1.39],.014,aluminum,10);
  roundedBox(vehicle,'Reflector lateral posterior',[.16,.10,.045],[-5.2,1.66,side*1.39],lightRed,.02);
  roundedBox(vehicle,'Tapa lateral de servicio',[.48,.35,.045],[-5.0,1.94,side*1.40],diamondMaterial,.025);
}

// Subtle stainless fasteners along the body cap and reflective lower rail.
for(const side of [-1,1]){
  for(let x=-5.18;x<=1.12;x+=.42){
    cylinder(vehicle,'Remache borde superior carrocería',.018,.018,.025,[x,3.32,side*1.43],aluminum,[Math.PI/2,0,0],10);
  }
  for(let x=-5.05;x<=1.05;x+=.62){
    roundedBox(vehicle,'Reflector lateral rectangular',[.10,.045,.028],[x,1.48,side*1.39],lightWhite,.012,3);
  }
}
// No continuous exterior bars are fitted across the equipment body.
 // Only the short, photographed grab handles remain on the compartment frames.

// -----------------------------------------------------------------------------

// Selection, camera presets and editable compartment cards.
// -----------------------------------------------------------------------------
const raycaster=new THREE.Raycaster();
const pointer=new THREE.Vector2();
let pointerDown=null;
renderer.domElement.addEventListener('pointerdown',e=>{pointerDown={x:e.clientX,y:e.clientY};});
renderer.domElement.addEventListener('pointerup',e=>{
  if(!pointerDown)return;
  const moved=Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y); pointerDown=null;
  if(moved>5)return;
  const rect=renderer.domElement.getBoundingClientRect();
  pointer.x=((e.clientX-rect.left)/rect.width)*2-1; pointer.y=-((e.clientY-rect.top)/rect.height)*2+1;
  raycaster.setFromCamera(pointer,camera);
  const hits=raycaster.intersectObjects(selectableDoors,true);
  if(hits.length) {
    let object=hits[0].object; let id=object.userData.compartmentId;
    while(!id && object.parent) { object=object.parent; id=object.userData.compartmentId; }
    if(id) selectCompartment(id,true);
  }
});

function renderCompartmentButtons() {
  compartmentList.innerHTML='';
  compartmentMeta.forEach(c=>{
    const record=data.compartments[c.id]||{items:[]};
    const btn=document.createElement('button'); btn.className='compartment-button';
    if(selectedId===c.id)btn.classList.add('selected');
    if(record.items?.length)btn.classList.add('has-items');
    btn.innerHTML=`<strong>${c.id}</strong><small>${record.items?.length||0} EQ.</small><i class="mini-dot"></i>`;
    btn.title=`${c.id} · ${c.side}`; btn.addEventListener('click',()=>selectCompartment(c.id,true)); compartmentList.appendChild(btn);
  });
}
function renderDetails() {
  if(!selectedId){detailEmpty.hidden=false;detailContent.hidden=true;renderCompartmentButtons();return;}
  const c=data.compartments[selectedId]; if(!c)return;
  detailEmpty.hidden=true; detailContent.hidden=false;
  document.getElementById('detail-title').textContent=selectedId;
  document.getElementById('detail-side-label').textContent=`LADO ${c.side.toUpperCase()}`;
  const rec=doorRecords.get(selectedId); const isOpen=rec?.open??false;
  const state=document.getElementById('door-state'); state.classList.toggle('closed',!isOpen);
  state.innerHTML=`<span></span> ${selectedId==='B1'?'Acceso':'Puerta'} ${isOpen?'abierta':'cerrada'}`;
  document.getElementById('close-door-button').textContent=isOpen?'Cerrar puerta virtual':'Abrir puerta virtual';
  notesInput.value=c.notes||'';
  inventoryList.innerHTML='';
  (c.items||[]).forEach((item,index)=>{
    const li=document.createElement('li'); const name=document.createElement('span'); name.textContent=item.name;
    const del=document.createElement('button'); del.className='delete-item'; del.type='button'; del.textContent='×'; del.title='Eliminar equipo';
    del.addEventListener('click',()=>{c.items.splice(index,1);persist();renderDetails();}); li.append(name,del); inventoryList.appendChild(li);
  });
  noItems.style.display=c.items?.length?'none':'block';
  itemCount.textContent=`${c.items?.length||0} EQUIPOS`;
  renderCompartmentButtons();
}
let cameraTargetMotion=null;
function selectCompartment(id,open=true) {
  selectedId=id; const rec=doorRecords.get(id);
  if(open&&rec){rec.open=true;rec.target=rec.side===-1?1.05:-1.05;}
  if(rec) {
    const c=compartmentMeta.find(v=>v.id===id);
    const target=id==='B1'?new THREE.Vector3(-5.3,2.0,0):new THREE.Vector3(c.x,2.1,c.z<0?-1.65:1.65);
    const cameraPos=id==='B1'?new THREE.Vector3(-10.4,3.7,-3.8):new THREE.Vector3(c.x+1.5,3.2,c.z<0?-7.3:7.3);
    cameraTargetMotion={target,camera:cameraPos};
  }
  document.getElementById('selection-readout').textContent=`ELEMENTO SELECCIONADO · ${id}`;
  document.getElementById('viewport-view-label').textContent=`CASILLERO ${id} · ${compartmentMeta.find(v=>v.id===id)?.side.toUpperCase()}`;
  renderDetails();
}
function setView(view) {
  const presets={
    '3d':{pos:[10.8,5.5,-12.1],target:[-.30,1.90,0],label:'VISTA 3D · MODELO ESTRUCTURAL'},
    'driver':{pos:[-.6,4.5,-14.7],target:[-.7,1.95,0],label:'LATERAL · LADO CONDUCTOR'},
    'passenger':{pos:[-.6,4.5,14.7],target:[-.7,1.95,0],label:'LATERAL · LADO ACOMPAÑANTE'},
    'front':{pos:[14.7,4.6,0],target:[-.1,2,0],label:'VISTA FRONTAL'},
    'rear':{pos:[-15.0,4.5,0],target:[-1.0,1.9,0],label:'VISTA POSTERIOR'},
    'top':{pos:[-.5,16.5,.1],target:[-.3,1.3,0],label:'VISTA SUPERIOR'}
  };
  const p=presets[view]||presets['3d'];
  cameraTargetMotion={target:new THREE.Vector3(...p.target),camera:new THREE.Vector3(...p.pos)};
  document.getElementById('viewport-view-label').textContent=p.label;
  document.querySelectorAll('.view-button').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
}
document.querySelectorAll('.view-button').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.view)));
document.getElementById('reset-camera').addEventListener('click',()=>{
  selectedId=null;renderDetails();setView('3d');
  document.getElementById('selection-readout').textContent='Arrastra para girar · rueda para acercar';
});
document.getElementById('toggle-labels').addEventListener('click',()=>{
  labelsVisible=!labelsVisible;labels.visible=labelsVisible;
  document.getElementById('labels-text').textContent=labelsVisible?'Ocultar etiquetas':'Mostrar etiquetas';
});
document.getElementById('close-door-button').addEventListener('click',()=>{
  if(!selectedId)return; const rec=doorRecords.get(selectedId); if(!rec)return;
  rec.open=!rec.open; rec.target=rec.open?(rec.side===-1?1.05:-1.05):0; renderDetails();
});

// Inventory and local persistence.
itemInput.form.addEventListener('submit',e=>{
  e.preventDefault();if(!selectedId)return;
  const value=itemInput.value.trim();if(!value)return;
  data.compartments[selectedId].items.push({name:value});itemInput.value='';setSavePending();persist();renderDetails();
});
notesInput.addEventListener('input',()=>{if(!selectedId)return;data.compartments[selectedId].notes=notesInput.value;setSavePending();persist();});
document.getElementById('export-button').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});const url=URL.createObjectURL(blob);
  const a=document.createElement('a');a.href=url;a.download='B202_gemelo_digital_copia.json';a.click();URL.revokeObjectURL(url);notify('Copia JSON exportada. Guárdala en un lugar seguro.');
});
document.getElementById('import-button').addEventListener('click',()=>document.getElementById('import-file').click());
document.getElementById('import-file').addEventListener('change',async e=>{
  const file=e.target.files?.[0];if(!file)return;
  try {
    const parsed=JSON.parse(await file.text());if(!parsed?.compartments)throw new Error('Formato inválido');
    const base=freshData();data={...base,...parsed,compartments:{...base.compartments,...parsed.compartments}};persist();renderDetails();notify('Copia importada correctamente.');
  } catch(err) {notify('No se pudo importar: revisa que sea una copia JSON de B-202.');}
  e.target.value='';
});
document.getElementById('export-glb-button').addEventListener('click',()=>{
  const button=document.getElementById('export-glb-button');button.disabled=true;button.textContent='Preparando…';
  const exporter=new GLTFExporter();
  exporter.parse(vehicle,result=>{
    const blob=new Blob([result],{type:'model/gltf-binary'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='B202_modelado_3D_v3.0.glb';a.click();URL.revokeObjectURL(url);
    button.disabled=false;button.innerHTML='<span class="button-icon">⬡</span> Exportar 3D';notify('Geometría exterior GLB exportada.');
  },error=>{console.error(error);button.disabled=false;button.innerHTML='<span class="button-icon">⬡</span> Exportar 3D';notify('No se pudo exportar el modelo 3D.');},{binary:true,onlyVisible:true});
});

function resize() {
  const w=root.clientWidth,h=root.clientHeight;camera.aspect=w/Math.max(h,1);camera.updateProjectionMatrix();renderer.setSize(w,h,false);
}
const resizeObserver=new ResizeObserver(resize);resizeObserver.observe(root);resize();
function animate() {
  requestAnimationFrame(animate);
  for(const [id,rec] of doorRecords) {
    const desired=rec.target||0;
    rec.pivot.rotation.y=THREE.MathUtils.damp(rec.pivot.rotation.y,desired,4.2,1/60);
  }
  if(cameraTargetMotion) {
    controls.target.lerp(cameraTargetMotion.target,.075);camera.position.lerp(cameraTargetMotion.camera,.075);
    if(controls.target.distanceTo(cameraTargetMotion.target)<.025&&camera.position.distanceTo(cameraTargetMotion.camera)<.04)cameraTargetMotion=null;
  }
  controls.update();renderer.render(scene,camera);
}
animate();
setTimeout(()=>loadingCover.classList.add('hidden'),900);
renderCompartmentButtons();