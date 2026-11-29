import { kogetsu } from './kogetsu';
import { swordTiming } from '../config/melee';
import { trainingProps } from './trainingProps';
import { trainingSession } from './trainingSession';
import * as THREE from 'three';
import { room } from '../config/room';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0d1824);
const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 120);
const span = room.halfWidth * 2;
const surface = new THREE.MeshStandardMaterial({ color: 0x243444, side: THREE.DoubleSide });
const grid = new THREE.LineBasicMaterial({ color: 0x354757 });

function panel(width: number, height: number, showGrid = true) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), surface);
  scene.add(mesh);
  if (!showGrid) return mesh;
  const points: THREE.Vector3[] = [];
  for (let x = -width / 2; x <= width / 2; x += room.gridSpacing) {
    points.push(new THREE.Vector3(x, -height / 2, 0.003), new THREE.Vector3(x, height / 2, 0.003));
  }
  for (let y = -height / 2; y <= height / 2; y += room.gridSpacing) {
    points.push(new THREE.Vector3(-width / 2, y, 0.003), new THREE.Vector3(width / 2, y, 0.003));
  }
  mesh.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(points), grid));
  return mesh;
}

panel(span, span).rotation.x = -Math.PI / 2;
const ceiling = panel(span, span, false);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = room.height;
for (let side = 0; side < 4; side++) {
  const wall = panel(span, room.height);
  wall.rotation.y = side * Math.PI / 2;
  wall.position.set(-Math.sin(wall.rotation.y) * room.halfWidth, room.height / 2,
    -Math.cos(wall.rotation.y) * room.halfWidth);
}

const half = room.coverHalfSize;
const coverShape = new THREE.BoxGeometry(2 * half.x, 2 * half.y, 2 * half.z);
const coverSurface = new THREE.MeshStandardMaterial({ color: 0x238899, transparent: true, opacity: 0.38, depthWrite: false });
const outline = new THREE.EdgesGeometry(coverShape);
const rim = new THREE.LineBasicMaterial({ color: 0x82fbef });
for (const position of room.covers) {
  const box = new THREE.Mesh(coverShape, coverSurface);
  box.add(new THREE.LineSegments(outline, rim));
  box.position.copy(position);
  scene.add(box);
}

const body = new THREE.Group();
const suit = new THREE.MeshStandardMaterial({ color: 0x647c99 });
const plating = new THREE.MeshStandardMaterial({color:0x293e54,metalness:0.35,roughness:0.52});
const signal = new THREE.MeshBasicMaterial({color:0x72dbdb});
const head = new THREE.MeshStandardMaterial({ color: 0xc1d1de });
function limb(x: number, y: number, radius: number, length: number) {
  const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(radius, length), suit);
  mesh.position.set(x, y, 0);
  body.add(mesh);
  return mesh;
}
for (const sign of [-1, 1]) {
  limb(sign * 0.13, 0.39, 0.11, 0.55);
  if (sign < 0) limb(sign * 0.29, 1.12, 0.08, 0.42);
}
const restingArm = limb(0.29,1.12,0.08,0.42);
const sword = kogetsu(body,suit);
limb(0, 1.12, 0.22, 0.38);
const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.18), head);
helmet.position.y = 1.62;
body.add(helmet);
function plate(size: [number,number,number], position: [number,number,number], material: THREE.Material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),material);
  mesh.position.set(...position);
  body.add(mesh);
  return mesh;
}
plate([0.32,0.38,0.13],[0,1.19,0.19],plating);
plate([0.065,0.24,0.025],[0,1.19,0.268],signal);
plate([0.29,0.075,0.14],[0,1.64,-0.132],plating);
for (const side of [-1,1]) {
  plate([0.16,0.15,0.23],[side*0.29,1.34,0],plating);
  plate([0.15,0.25,0.13],[side*0.13,0.34,0.075],plating);
}
body.position.copy(room.spawn);
scene.add(body, new THREE.HemisphereLight(0xe0ffff, 0x5d7487, 2));
const light = new THREE.DirectionalLight(0xc0efff, 2);
light.position.set(8, 10, 6);
scene.add(light);
camera.position.copy(room.spawn).add(room.shoulder);
function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
window.addEventListener('resize', resize);
resize();

const target = new THREE.Vector3();
const contact = new THREE.Mesh(new THREE.RingGeometry(swordTiming.contactSize/2,swordTiming.contactSize,8),
  new THREE.MeshBasicMaterial({color:swordTiming.contactColor,transparent:true,depthTest:false,depthWrite:false}));
contact.renderOrder = 10;
contact.visible = false;
scene.add(contact);
const lockMarker = new THREE.Mesh(new THREE.RingGeometry(0.16,0.22,4),
  new THREE.MeshBasicMaterial({color:0x7dfaff,depthWrite:false}));
lockMarker.visible = false;
scene.add(lockMarker);
const props = trainingProps(scene);
const stop = trainingSession(canvas, (position, yaw, pose, combat, visualTick, stopAge, focused) => {
  const item = combat.player.loadout.main[combat.player.mainSlot];
  const equipped = item?.kind === 'blade' && item.blade === 'kogetsu' && combat.bailoutAt === null;
  restingArm.visible = !equipped;
  sword.update(equipped,visualTick-combat.swingAt,Math.asin(pose.aim.direction.y));
  props.update(combat,position,visualTick,stopAge !== null);
  body.position.copy(position);
  body.rotation.y = -yaw;
  camera.position.copy(pose.eye);
  target.copy(pose.eye).add(pose.aim.direction);
  camera.lookAt(target);
  document.body.classList.toggle('impact-frame',stopAge !== null && stopAge < swordTiming.impact && combat.impact?.heavy === true);
  if (stopAge !== null) {
    const strength = swordTiming.shakeM*(1-stopAge/swordTiming.stop);
    camera.translateX(strength*Math.cos(Math.PI*stopAge));
    camera.translateY(strength*Math.sin(Math.PI*stopAge)/2);
  }
  lockMarker.visible = focused !== null;
  if (focused) {
    lockMarker.position.copy(focused);
    lockMarker.position.y += 0.85;
    lockMarker.quaternion.copy(camera.quaternion);
  }
  const hit = combat.impact;
  const age = visualTick-(hit?.tick ?? -Infinity);
  contact.visible = !!hit && age < swordTiming.feedbackTicks;
  if (hit && contact.visible) {
    contact.position.copy(hit.point);
    contact.quaternion.copy(camera.quaternion);
    contact.scale.setScalar(1+age/swordTiming.feedbackTicks);
    contact.material.opacity = 1-age/swordTiming.feedbackTicks;
  }
  renderer.render(scene, camera);
});

if (import.meta.hot) import.meta.hot.dispose(() => {
  stop(); props.dispose(); sword.dispose(); contact.material.dispose(); lockMarker.material.dispose(); document.body.classList.remove('impact-frame');
  window.removeEventListener('resize', resize);
  scene.traverse(object => {
    if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) object.geometry.dispose();
  });
  for (const material of [surface, grid, coverSurface, rim, suit, head, plating, signal]) material.dispose();
  renderer.dispose();
});
