import { kogetsu } from './kogetsu';
import { sparkEffects } from './sparks';
import { damagePopups } from './damagePopups';
import { swordTiming } from '../config/melee';
import { easeOutCubic, feel } from '../config/feel';
import { trainingProps } from './trainingProps';
import { trainingSession } from './trainingSession';
import * as THREE from 'three';
import { room } from '../config/room';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ec5e6);
scene.fog = new THREE.Fog(0xaecce6, 30, 82);
const canvas = document.querySelector('canvas')!;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const camera = new THREE.PerspectiveCamera(65, 1, 0.05, 140);
const span = room.halfWidth * 2;
const groundMat = new THREE.MeshStandardMaterial({ color: 0x515c68, roughness: 0.9 });
const gridMat = new THREE.LineBasicMaterial({ color: 0x6c7a88 });
const boundaryMat = new THREE.MeshBasicMaterial({ color: 0x4fd5f0, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false });
const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x9eb2c4, roughness: 0.6 });
const windowMat = new THREE.MeshBasicMaterial({ color: 0x8be4ff });

const ground = new THREE.Mesh(new THREE.PlaneGeometry(span, span), groundMat);
ground.rotation.x = -Math.PI / 2;
const gridPoints: THREE.Vector3[] = [];
for (let i = -room.halfWidth; i <= room.halfWidth; i += room.gridSpacing) {
  gridPoints.push(new THREE.Vector3(i, 0.01, -room.halfWidth), new THREE.Vector3(i, 0.01, room.halfWidth));
  gridPoints.push(new THREE.Vector3(-room.halfWidth, 0.01, i), new THREE.Vector3(room.halfWidth, 0.01, i));
}
scene.add(ground, new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gridPoints), gridMat));

for (let side = 0; side < 4; side++) {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(span, 6), boundaryMat);
  wall.rotation.y = side * Math.PI / 2;
  wall.position.set(-Math.sin(wall.rotation.y) * room.halfWidth, 3, -Math.cos(wall.rotation.y) * room.halfWidth);
  scene.add(wall);
}

const buildingMats: THREE.Material[] = [];
for (const { center, halfSize, color } of room.buildings) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.78 });
  buildingMats.push(mat);
  const w = halfSize.x * 2, h = halfSize.y * 2, d = halfSize.z * 2;
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  box.position.set(center.x, center.y, center.z);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), roofTrimMat);
  roof.position.y = halfSize.y - 0.05;
  box.add(roof);
  const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.14, d + 0.04), windowMat);
  band.position.y = halfSize.y * 0.35;
  box.add(band);
  scene.add(box);
}

const body = new THREE.Group();
const suit = new THREE.MeshStandardMaterial({ color: 0x2f435a });
const plating = new THREE.MeshStandardMaterial({color:0x1b2b3d,metalness:0.35,roughness:0.52});
const signal = new THREE.MeshBasicMaterial({color:0x5ce8ff});
const head = new THREE.MeshStandardMaterial({ color: 0xd8e2ec });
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
scene.add(body, new THREE.HemisphereLight(0xf2f8ff, 0x556473, 1.7));
const sun = new THREE.DirectionalLight(0xfff5e0, 2.2);
sun.position.set(18, 28, 14);
scene.add(sun);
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
  new THREE.MeshBasicMaterial({color:0x00d9ff,depthWrite:false}));
lockMarker.visible = false;
scene.add(lockMarker);
const props = trainingProps(scene);
const sparks = sparkEffects(scene);
const popups = damagePopups();
const stop = trainingSession(canvas, (position, yaw, pose, combat, visualTick, stopAge, focused) => {
  const item = combat.player.loadout.main[combat.player.mainSlot];
  const equipped = item?.kind === 'blade' && item.blade === 'kogetsu' && combat.bailoutAt === null;
  restingArm.visible = !equipped;
  const bladeAge = combat.senkuCharging ? 2 : visualTick - combat.swingAt;
  sword.update(equipped,bladeAge,Math.asin(pose.aim.direction.y));
  props.update(combat,position,visualTick,stopAge !== null);
  sparks.update(combat,visualTick);
  body.position.copy(position);
  body.rotation.y = -yaw;
  const be = combat.bodyEvent;
  const beAge = be ? visualTick - be.tick : Infinity;
  if (be && beAge >= 0 && beAge < feel.squash.bodyDuration) {
    const t = easeOutCubic(beAge / feel.squash.bodyDuration);
    const sy = THREE.MathUtils.lerp(be.kind === 'jump' ? feel.squash.jumpStretchY : feel.squash.landSquashY, 1, t);
    const sxz = THREE.MathUtils.lerp(be.kind === 'jump' ? feel.squash.jumpSquashXZ : feel.squash.landStretchXZ, 1, t);
    body.scale.set(sxz, sy, sxz);
  } else {
    body.scale.set(1, 1, 1);
  }
  camera.position.copy(pose.eye);
  target.copy(pose.eye).add(pose.aim.direction);
  camera.lookAt(target);
  document.body.classList.toggle('impact-frame',stopAge !== null && stopAge < swordTiming.impact && combat.impact?.heavy === true);
  const sh = combat.shakeEvent;
  const shAge = sh ? visualTick - sh.tick : Infinity;
  if (sh && shAge >= 0 && shAge < feel.shake.durationTicks) {
    const decay = (1 - shAge / feel.shake.durationTicks) ** 2;
    const amp = sh.strength * decay;
    camera.translateX(amp * Math.cos(shAge * 2.7));
    camera.translateY(amp * Math.sin(shAge * 3.9) * 0.7);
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
  popups.update(combat, camera, visualTick);
  renderer.render(scene, camera);
});

if (import.meta.hot) import.meta.hot.dispose(() => {
  stop(); props.dispose(); sparks.dispose(); popups.dispose(); sword.dispose(); contact.material.dispose(); lockMarker.material.dispose(); document.body.classList.remove('impact-frame');
  window.removeEventListener('resize', resize);
  scene.traverse(object => {
    if (object instanceof THREE.Mesh || object instanceof THREE.LineSegments) object.geometry.dispose();
  });
  for (const material of [groundMat, gridMat, boundaryMat, roofTrimMat, windowMat, ...buildingMats, suit, head, plating, signal]) material.dispose();
  renderer.dispose();
});
