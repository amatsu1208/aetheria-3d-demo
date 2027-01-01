import * as THREE from 'three';
import './style.css';

const canvas = document.querySelector('#world');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x75b9d8);
scene.fog = new THREE.FogExp2(0x91bdd1, 0.00055);

const skyGeo = new THREE.SphereGeometry(1400, 32, 16);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  uniforms: {
    topColor: { value: new THREE.Color(0x3a83bd) },
    horizonColor: { value: new THREE.Color(0xc9e5df) },
  },
  vertexShader: 'varying vec3 vWorldPosition; void main(){ vec4 worldPosition = modelMatrix * vec4(position,1.0); vWorldPosition=worldPosition.xyz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: 'uniform vec3 topColor; uniform vec3 horizonColor; varying vec3 vWorldPosition; void main(){ float h=normalize(vWorldPosition).y; float t=smoothstep(-0.12,0.72,h); gl_FragColor=vec4(mix(horizonColor,topColor,t),1.0); }'
});
scene.add(new THREE.Mesh(skyGeo, skyMat));

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 1800);
camera.position.set(0, 20, 42);

const hemi = new THREE.HemisphereLight(0xdaf3ff, 0x607b50, 2.2);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff1ca, 3.5);
sun.position.set(-180, 260, 120);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -180;
sun.shadow.camera.right = 180;
sun.shadow.camera.top = 180;
sun.shadow.camera.bottom = -180;
sun.shadow.camera.far = 700;
scene.add(sun);

const sunDisc = new THREE.Mesh(
  new THREE.SphereGeometry(24, 24, 12),
  new THREE.MeshBasicMaterial({ color: 0xfff1b0, fog: false })
);
sunDisc.position.set(-420, 320, -500);
scene.add(sunDisc);

// Procedural terrain
function terrainHeight(x, z) {
  const broad = Math.sin(x * 0.014) * 7 + Math.cos(z * 0.012) * 6;
  const detail = Math.sin((x + z) * 0.045) * 2.2 + Math.cos((x - z) * 0.062) * 1.5;
  const northern = Math.max(0, (z - 160) / 260) * 95;
  const western = Math.max(0, (-x - 250) / 230) * 70;
  const eastern = Math.max(0, (x - 260) / 230) * 65;
  const basin = -Math.exp(-(x * x + z * z) / 26000) * 8;
  return broad + detail + northern + western + eastern + basin;
}

const size = 900;
const segments = 180;
const geometry = new THREE.PlaneGeometry(size, size, segments, segments);
geometry.rotateX(-Math.PI / 2);
const pos = geometry.attributes.position;
const colors = [];
for (let i = 0; i < pos.count; i++) {
  const x = pos.getX(i);
  const z = pos.getZ(i);
  const y = terrainHeight(x, z);
  pos.setY(i, y);
  const slope = Math.abs(Math.sin(x * 0.018) * 5 - terrainHeight(x + 2, z)) / 2;
  const rock = y > 26 ? 1 : 0;
  const c = rock
    ? new THREE.Color().setHSL(0.10, 0.12, 0.45)
    : new THREE.Color().setHSL(0.23 + Math.sin(x * z * 0.0001) * 0.015, 0.38, 0.38 + y * 0.002);
  colors.push(c.r, c.g, c.b);
}
geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
geometry.computeVertexNormals();
const terrain = new THREE.Mesh(
  geometry,
  new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 })
);
terrain.receiveShadow = true;
scene.add(terrain);

// Water and distant islands
const waterGeometry = new THREE.PlaneGeometry(1100, 1100, 1, 1);
waterGeometry.rotateX(-Math.PI / 2);
const water = new THREE.Mesh(
  waterGeometry,
  new THREE.MeshPhysicalMaterial({
    color: 0x62b7cf,
    transparent: true,
    opacity: 0.78,
    roughness: 0.12,
    metalness: 0.05,
  })
);
water.position.y = -12;
scene.add(water);

const distantIslandMaterial = new THREE.MeshStandardMaterial({ color: 0x7e9869, roughness: 1 });
for (let i = 0; i < 16; i++) {
  const angle = (i / 16) * Math.PI * 2;
  const radius = 520 + (i % 3) * 35;
  const island = new THREE.Mesh(new THREE.CylinderGeometry(35 + (i % 4) * 12, 55, 150, 9), distantIslandMaterial);
  island.position.set(Math.cos(angle) * radius, -30 + (i % 3) * 20, Math.sin(angle) * radius);
  island.rotation.z = (i % 2 ? 1 : -1) * 0.08;
  scene.add(island);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(38 + (i % 4) * 12, 42, 4, 9), distantIslandMaterial);
  top.position.copy(island.position).add(new THREE.Vector3(0, 77, 0));
  scene.add(top);
}

const mountainMat = new THREE.MeshStandardMaterial({ color: 0x718b7c, roughness: 0.88, flatShading: true });
const snowMat = new THREE.MeshStandardMaterial({ color: 0xe8eee5, roughness: 0.75, flatShading: true });
for (let i = 0; i < 13; i++) {
  const angle = (i / 13) * Math.PI * 2;
  const radius = 430 + (i % 4) * 38;
  const height = 170 + (i % 5) * 28;
  const mountain = new THREE.Mesh(new THREE.ConeGeometry(85 + (i % 3) * 18, height, 7), mountainMat);
  mountain.position.set(Math.cos(angle) * radius, height * 0.32 - 38, Math.sin(angle) * radius);
  mountain.rotation.y = i * 0.73;
  mountain.castShadow = true;
  scene.add(mountain);
  const snow = new THREE.Mesh(new THREE.ConeGeometry(33 + (i % 3) * 7, height * 0.32, 7), snowMat);
  snow.position.set(mountain.position.x, height * 0.68 - 15, mountain.position.z);
  snow.rotation.y = i * 0.73;
  scene.add(snow);
}

// Clouds
function makeCloud(x, y, z, scale = 1) {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xf5f1dc, transparent: true, opacity: 0.93, roughness: 1 });
  for (let i = 0; i < 7; i++) {
    const puff = new THREE.Mesh(
      new THREE.SphereGeometry((7 + (i % 3) * 2) * scale, 10, 7),
      mat
    );
    puff.position.set((i - 3) * 8 * scale, Math.sin(i * 1.7) * 2 * scale, (i % 2) * 4 * scale);
    puff.scale.y = 0.55;
    puff.castShadow = true;
    group.add(puff);
  }
  group.position.set(x, y, z);
  scene.add(group);
  return group;
}

const clouds = [
  makeCloud(-260, 150, -260, 2),
  makeCloud(120, 180, -390, 2.6),
  makeCloud(330, 135, 80, 1.7),
  makeCloud(-430, 125, 170, 1.5),
];

// Trees
const trunkGeo = new THREE.CylinderGeometry(0.55, 1.05, 8, 8);
const leafGeo = new THREE.IcosahedronGeometry(5.2, 1);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x72513a, roughness: 1 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x527e49, roughness: 0.9 });
for (let i = 0; i < 150; i++) {
  const x = (Math.random() - 0.5) * 700;
  const z = (Math.random() - 0.5) * 700;
  if (Math.sqrt(x * x + z * z) < 40) continue;
  const y = terrainHeight(x, z);
  const tree = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 4;
  trunk.castShadow = true;
  const crown = new THREE.Mesh(leafGeo, leafMat);
  crown.position.y = 11.5;
  crown.scale.set(1.05, 0.72, 1.05);
  crown.castShadow = true;
  tree.add(trunk, crown);
  tree.position.set(x, y, z);
  const s = 0.75 + Math.random() * 0.75;
  tree.scale.set(s, s, s);
  tree.rotation.y = Math.random() * Math.PI;
  scene.add(tree);
}

// Grass clumps
const grassGeo = new THREE.ConeGeometry(0.16, 1.5, 3);
const grassMat = new THREE.MeshStandardMaterial({ color: 0x759b55, roughness: 1 });
const grassCount = 1800;
const grasses = new THREE.InstancedMesh(grassGeo, grassMat, grassCount);
const dummy = new THREE.Object3D();
for (let i = 0; i < grassCount; i++) {
  const x = (Math.random() - 0.5) * 760;
  const z = (Math.random() - 0.5) * 760;
  const y = terrainHeight(x, z);
  dummy.position.set(x, y + 0.55, z);
  dummy.rotation.y = Math.random() * Math.PI;
  const s = 0.7 + Math.random() * 1.2;
  dummy.scale.set(s, s, s);
  dummy.updateMatrix();
  grasses.setMatrixAt(i, dummy.matrix);
}
grasses.receiveShadow = true;
scene.add(grasses);

const flowerColors = [0xf3d76a, 0xf3eee0, 0x87d1a7, 0xf08a88];
for (let i = 0; i < 260; i++) {
  const x = (Math.random() - 0.5) * 520;
  const z = (Math.random() - 0.5) * 520;
  if (Math.abs(x) < 18 && Math.abs(z - 20) < 25) continue;
  const y = terrainHeight(x, z);
  const flower = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 7, 5),
    new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length], roughness: 0.75 })
  );
  flower.position.set(x, y + 0.65, z);
  flower.scale.y = 0.75;
  scene.add(flower);
}

// Rocks
const rockMat = new THREE.MeshStandardMaterial({ color: 0x8b917d, roughness: 0.95 });
for (let i = 0; i < 45; i++) {
  const x = (Math.random() - 0.5) * 650;
  const z = (Math.random() - 0.5) * 650;
  if (Math.sqrt(x * x + z * z) < 45) continue;
  const y = terrainHeight(x, z);
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2 + Math.random() * 5, 0), rockMat);
  rock.position.set(x, y + 1.5, z);
  rock.scale.set(1, 0.6 + Math.random() * 0.8, 1);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
}

// Ancient shrine
const shrine = new THREE.Group();
shrine.position.set(0, terrainHeight(0, -125) - 0.5, -125);
const baseMat = new THREE.MeshStandardMaterial({ color: 0x61756d, roughness: 0.72 });
const goldMat = new THREE.MeshStandardMaterial({
  color: 0xd4bd74,
  emissive: 0x80682f,
  emissiveIntensity: 0.25,
  roughness: 0.45,
});
for (let i = 0; i < 5; i++) {
  const step = new THREE.Mesh(new THREE.BoxGeometry(16 - i * 1.7, 1.2, 10 - i * 1.2), baseMat);
  step.position.set(0, i * 1.15, 6 - i * 0.5);
  step.castShadow = true;
  step.receiveShadow = true;
  shrine.add(step);
}

const arch = new THREE.Group();
for (const sx of [-1, 1]) {
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 14, 3.2), baseMat);
  pillar.position.set(sx * 7.5, 7.5, 0);
  pillar.castShadow = true;
  arch.add(pillar);
  const inlay = new THREE.Mesh(new THREE.BoxGeometry(0.25, 9, 3.4), goldMat);
  inlay.position.set(sx * 5.8, 8, 0);
  arch.add(inlay);
}
const lintel = new THREE.Mesh(new THREE.BoxGeometry(18, 3.2, 3.2), baseMat);
lintel.position.y = 16;
lintel.castShadow = true;
arch.add(lintel);
shrine.add(arch);

const gateRing = new THREE.Mesh(
  new THREE.TorusGeometry(10.5, 0.42, 8, 32),
  goldMat
);
gateRing.position.set(0, 11.5, -1);
gateRing.scale.y = 1.25;
gateRing.castShadow = true;
shrine.add(gateRing);

for (let i = 0; i < 8; i++) {
  const rune = new THREE.Mesh(new THREE.BoxGeometry(0.35, 3.2, 0.35), goldMat);
  const angle = (i / 8) * Math.PI * 2;
  rune.position.set(Math.cos(angle) * 10.5, 11.5 + Math.sin(angle) * 13.1, -1);
  rune.rotation.z = angle;
  rune.castShadow = true;
  shrine.add(rune);
}

for (let i = 0; i < 12; i++) {
  const angle = (i / 12) * Math.PI * 2;
  const radius = 19 + (i % 3) * 2;
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.5, 2.2, 6), baseMat);
  plinth.position.set(Math.cos(angle) * radius, 1, Math.sin(angle) * radius);
  plinth.castShadow = true;
  shrine.add(plinth);
}

const crystal = new THREE.Mesh(
  new THREE.OctahedronGeometry(3.2, 1),
  new THREE.MeshStandardMaterial({
    color: 0x9cf4ff,
    emissive: 0x39c6d6,
    emissiveIntensity: 2,
    roughness: 0.12,
  })
);
crystal.position.set(0, 8.5, 0);
shrine.add(crystal);
const shrineLight = new THREE.PointLight(0x78e8ff, 50, 55);
shrineLight.position.set(0, 9, 0);
shrine.add(shrineLight);
scene.add(shrine);

// Collectible light shards
const crystals = [];
const crystalPositions = [
  new THREE.Vector3(52, 0, 20),
  new THREE.Vector3(-70, 0, 42),
  new THREE.Vector3(95, 0, -85),
];
for (const p of crystalPositions) {
  p.y = terrainHeight(p.x, p.z) + 3;
  const shard = new THREE.Mesh(
    new THREE.OctahedronGeometry(2.2, 0),
    new THREE.MeshStandardMaterial({
      color: 0x98e8e4,
      emissive: 0x55c9c5,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    })
  );
  shard.position.copy(p);
  shard.castShadow = true;
  scene.add(shard);
  crystals.push(shard);
}

// Player
const player = new THREE.Group();
const playerMat = new THREE.MeshStandardMaterial({ color: 0x236c89, roughness: 0.62 });
const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5a3d2b, roughness: 0.82 });
const skinMat = new THREE.MeshStandardMaterial({ color: 0xdba47c, roughness: 0.78 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0xc99a3d, roughness: 0.68 });
const clothMat = new THREE.MeshStandardMaterial({ color: 0xe7d59b, roughness: 0.74 });

const torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.35, 2.8, 8, 12), playerMat);
torso.position.y = 3.55;
torso.scale.set(1, 1.08, 0.72);
torso.castShadow = true;
player.add(torso);

const belt = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.18, 6, 18), leatherMat);
belt.rotation.x = Math.PI / 2;
belt.position.y = 2.15;
belt.scale.z = 0.72;
player.add(belt);

const head = new THREE.Mesh(new THREE.SphereGeometry(1.08, 20, 14), skinMat);
head.position.y = 6.15;
head.castShadow = true;
player.add(head);
const hair = new THREE.Mesh(new THREE.SphereGeometry(1.16, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
hair.position.y = 6.48;
hair.scale.set(1, 1.05, 1);
hair.castShadow = true;
player.add(hair);

const braidMat = new THREE.MeshStandardMaterial({ color: 0xb47e35, roughness: 0.7 });
for (let i = 0; i < 5; i++) {
  const braid = new THREE.Mesh(new THREE.SphereGeometry(0.22 - i * 0.018, 8, 6), braidMat);
  braid.position.set(-0.65 - i * 0.12, 5.65 - i * 0.22, -0.48);
  braid.castShadow = true;
  player.add(braid);
}

const nose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 6), skinMat);
nose.position.set(0, 6.05, 1.02);
nose.rotation.x = Math.PI / 2;
player.add(nose);

for (const side of [-1, 1]) {
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 2.1, 5, 8), skinMat);
  arm.position.set(side * 1.55, 3.45, 0);
  arm.rotation.z = side * 0.13;
  arm.castShadow = true;
  player.add(arm);
  const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.25, 5, 8), clothMat);
  sleeve.position.set(side * 1.48, 4.45, 0);
  sleeve.rotation.z = side * 0.13;
  sleeve.castShadow = true;
  player.add(sleeve);

  const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 2.15, 5, 8), leatherMat);
  leg.position.set(side * 0.72, 0.65, 0);
  leg.castShadow = true;
  player.add(leg);
  const boot = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.55, 1.25), hairMat);
  boot.position.set(side * 0.72, -0.45, 0.28);
  boot.castShadow = true;
  player.add(boot);
}

const cape = new THREE.Mesh(new THREE.ConeGeometry(1.55, 3.7, 7, 1, true), clothMat);
cape.position.set(0, 3.05, -0.92);
cape.rotation.x = -0.08;
cape.scale.set(1.15, 1, 0.22);
cape.castShadow = true;
player.add(cape);

const sword = new THREE.Group();
const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 3.1, 0.32), new THREE.MeshStandardMaterial({ color: 0xc9e5e7, metalness: 0.75, roughness: 0.18 }));
blade.position.y = 1.25;
blade.castShadow = true;
sword.add(blade);
const guard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.16, 0.28), new THREE.MeshStandardMaterial({ color: 0xd6ad50, metalness: 0.65, roughness: 0.25 }));
sword.add(guard);
sword.position.set(-1.55, 1.8, -0.15);
sword.rotation.z = 0.18;
sword.rotation.x = -0.12;
player.add(sword);
scene.add(player);
player.position.set(0, terrainHeight(0, 20) + 0.5, 20);

// Glider
const glider = new THREE.Group();
const sailMat = new THREE.MeshStandardMaterial({
  color: 0x56b3d3,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.9,
  roughness: 0.6,
});
const sailShape = new THREE.Shape();
sailShape.moveTo(0, 2.8);
sailShape.lineTo(-7, 0.5);
sailShape.lineTo(-5.8, -2);
sailShape.lineTo(0, -0.8);
sailShape.lineTo(5.8, -2);
sailShape.lineTo(7, 0.5);
sailShape.closePath();
const sailGeo = new THREE.ShapeGeometry(sailShape);
const leftSail = new THREE.Mesh(sailGeo, sailMat);
leftSail.position.set(-3.5, 7, -1);
leftSail.rotation.y = -0.12;
glider.add(leftSail);
const rightSail = leftSail.clone();
rightSail.position.x = 3.5;
rightSail.rotation.y = 0.12;
rightSail.scale.x = -1;
glider.add(rightSail);
glider.visible = false;
player.add(glider);

const keys = {};
let yaw = 0;
let pitch = -0.18;
let velocityY = 0;
let grounded = true;
let gliding = false;
let stamina = 100;
let collected = 0;
let shrineActivated = false;
let playing = false;
let pointerLocked = false;

document.querySelector('#hearts').innerHTML = Array.from({ length: 6 }, () => '<span class="heart">♥</span>').join('');

document.querySelector('#startButton').addEventListener('click', () => {
  canvas.requestPointerLock?.();
});

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === canvas;
  if (pointerLocked) {
    playing = true;
    document.querySelector('#startScreen').classList.remove('visible');
    document.querySelector('#hud').classList.add('visible');
  } else if (playing) {
    document.querySelector('#startScreen').classList.add('visible');
  }
});

document.addEventListener('mousemove', (event) => {
  if (!pointerLocked) return;
  yaw -= event.movementX * 0.0022;
  pitch -= event.movementY * 0.0018;
  pitch = THREE.MathUtils.clamp(pitch, -0.7, 0.55);
});

window.addEventListener('keydown', (event) => {
  keys[event.code] = true;
  if (event.code === 'Space') {
    event.preventDefault();
  }
});
window.addEventListener('keyup', (event) => {
  keys[event.code] = false;
});

document.addEventListener('contextmenu', (event) => event.preventDefault());

const actionPrompt = document.querySelector('#actionPrompt');
const toast = document.getElementById('toast');
let toastTimer;
function showToast(text) {
  toast.textContent = text;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2200);
}

function onJump() {
  if (grounded && stamina > 8) {
    velocityY = 13.5;
    grounded = false;
    stamina -= 8;
  }
}

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && playing) onJump();
  if (event.code === 'KeyX' && playing) gliding = !gliding;
  if (event.code === 'KeyE' && playing) interact();
});

function interact() {
  const distToShrine = player.position.distanceTo(shrine.position);
  if (distToShrine < 16) {
    if (collected >= 3) {
      shrineActivated = true;
      shrineLight.intensity = 130;
      crystal.scale.setScalar(1.55);
      showToast('祭壇が目覚めた');
      document.querySelector('#objectiveText').textContent = '天空の道が開かれた';
    } else {
      showToast(`光の石が不足しています（${collected}/3）`);
    }
  }
}

const clock = document.querySelector('#clock');
const clockIcon = document.querySelector('#clockIcon');
const compassHeading = document.querySelector('#compassHeading');
const compassMarkers = [...document.querySelectorAll('.compass-marker')];
const staminaRing = document.querySelector('#staminaRing');
const staminaValue = document.querySelector('#staminaValue');

let last = performance.now();
let elapsed = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  // World motion
  crystal.rotation.y += dt * 0.7;
  crystal.position.y = 8.5 + Math.sin(elapsed * 1.5) * 0.35;
  clouds.forEach((cloud, i) => {
    cloud.position.x += dt * (1.2 + i * 0.15);
    if (cloud.position.x > 500) cloud.position.x = -500;
  });
  crystals.forEach((shard, i) => {
    if (!shard.visible) return;
    shard.rotation.y += dt * 1.3;
    shard.position.y = crystalPositions[i].y + Math.sin(elapsed * 2 + i) * 0.45;
  });

  if (playing) {
    const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
    const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    const move = new THREE.Vector3();
    if (keys.KeyW) move.add(forward);
    if (keys.KeyS) move.sub(forward);
    if (keys.KeyD) move.add(right);
    if (keys.KeyA) move.sub(right);
    if (move.lengthSq() > 0) move.normalize();

    const sprinting = keys.ShiftLeft || keys.ShiftRight;
    let speed = sprinting && stamina > 3 ? 17 : 10;
    if (gliding) speed = 13;
    if (move.lengthSq() > 0) {
      player.position.addScaledVector(move, speed * dt);
      player.rotation.y = Math.atan2(move.x, move.z);
      if (sprinting) stamina -= dt * 18;
    } else {
      if (!grounded) stamina -= 0;
    }

    if (!move.lengthSq() && grounded) stamina += dt * 12;
    else if (!sprinting && grounded) stamina += dt * 7;
    stamina = THREE.MathUtils.clamp(stamina, 0, 100);

    const groundY = terrainHeight(player.position.x, player.position.z) + 0.5;
    if (gliding && velocityY < 1.5 && player.position.y > groundY + 2) {
      velocityY -= 2.2 * dt;
    } else {
      velocityY -= 24 * dt;
    }

    player.position.y += velocityY * dt;
    if (player.position.y <= groundY) {
      player.position.y = groundY;
      velocityY = 0;
      grounded = true;
      if (gliding) gliding = false;
    } else {
      grounded = false;
    }
    glider.visible = gliding;

    // Keep player in world
    player.position.x = THREE.MathUtils.clamp(player.position.x, -420, 420);
    player.position.z = THREE.MathUtils.clamp(player.position.z, -420, 420);

    // Collect crystals
    crystals.forEach((shard) => {
      if (shard.visible && player.position.distanceTo(shard.position) < 5) {
        shard.visible = false;
        collected++;
        stamina = 100;
        showToast(`光の石を発見 ${collected}/3`);
        if (collected === 3) document.querySelector('#objectiveText').textContent = '祭壇へ光を届ける';
      }
    });

    // Interaction prompt
    if (player.position.distanceTo(shrine.position) < 16) {
      actionPrompt.textContent = shrineActivated ? '祭壇：覚醒済み' : 'E 祭壇に触れる';
      actionPrompt.classList.add('visible');
    } else {
      actionPrompt.classList.remove('visible');
    }

    // Camera
    const target = player.position.clone().add(new THREE.Vector3(0, 5.2, 0));
    const cameraOffset = new THREE.Vector3(
      Math.sin(yaw) * 18,
      8 + pitch * 12,
      Math.cos(yaw) * 18
    );
    const desired = target.clone().add(cameraOffset);
    camera.position.lerp(desired, 1 - Math.pow(0.001, dt));
    camera.lookAt(target.clone().add(new THREE.Vector3(-Math.sin(yaw) * 7, 0, -Math.cos(yaw) * 7)));

    // Compass
    const degrees = ((-yaw * 180 / Math.PI) % 360 + 360) % 360;
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    compassHeading.textContent = directions[Math.round(degrees / 45) % 8];
    compassMarkers.forEach((marker, i) => {
      const targetPos = i === 0 ? shrine.position : crystals.find((c) => c.visible)?.position;
      if (!targetPos) {
        marker.style.opacity = '0';
        return;
      }
      const dir = targetPos.clone().sub(player.position);
      const angle = Math.atan2(dir.x, dir.z) - yaw;
      const normalized = Math.max(-1, Math.min(1, Math.sin(angle)));
      marker.style.left = `${50 + normalized * 46}%`;
      marker.style.opacity = dir.length() < 250 ? '1' : '.35';
    });
  } else {
    // Attractive idle camera
    const t = elapsed * 0.08;
    camera.position.set(Math.sin(t) * 48, 24 + Math.sin(t * 1.3) * 3, 20 + Math.cos(t) * 48);
    camera.lookAt(0, 8, -35);
  }

  // HUD and clock
  staminaRing.style.setProperty('--pct', `${stamina}%`);
  staminaValue.textContent = Math.ceil(stamina);
  const gameMinutes = 380 + (elapsed * 2) % 1440;
  const hh = Math.floor(gameMinutes / 60) % 24;
  const mm = Math.floor(gameMinutes % 60);
  clock.textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  clockIcon.textContent = hh >= 6 && hh < 18 ? '☀' : '☾';

  renderer.render(scene, camera);
}

setTimeout(() => {
  document.querySelector('#loading').classList.add('done');
  document.querySelector('#startScreen').classList.add('visible');
}, 1600);

window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

requestAnimationFrame(animate);
