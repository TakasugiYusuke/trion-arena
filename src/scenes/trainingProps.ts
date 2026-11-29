import * as THREE from 'three';
import { footwork } from '../config/melee';
import { easeOutCubic, feel } from '../config/feel';
import { tactics } from '../ai/marmod';
import { agentState } from '../ai/agent';
import { enemyHitAge } from '../entities/knockback';
import { shotRules } from '../config/shooting';
import { marmod, bamster } from '../config/enemies';
import type { Vec3 } from '../types';
import { rules } from '../config/combat';
import { chestRay } from '../triggers/support';
import { along } from '../core/rays';
import type { TrainingCombat } from '../triggers/trainingCombat';

function applySquash(obj: THREE.Object3D, hitAge: number) {
  if (hitAge >= 0 && hitAge < feel.squash.hitDuration) {
    const t = easeOutCubic(hitAge / feel.squash.hitDuration);
    const xz = THREE.MathUtils.lerp(feel.squash.hitScaleXZ, 1, t);
    const y = THREE.MathUtils.lerp(feel.squash.hitScaleY, 1, t);
    obj.scale.set(xz, y, xz);
  } else {
    obj.scale.set(1, 1, 1);
  }
}

export function trainingProps(scene: THREE.Scene) {
  const h = marmod.halfSize;
  const targets = [marmod].map(()=>{
    const frame = new THREE.Group();
    const shell = new THREE.MeshStandardMaterial({color:0xb56839,roughness:0.65});
    const core = new THREE.MeshStandardMaterial({color:0xffcb80,emissive:0x582509});
    const hull = new THREE.Mesh(new THREE.DodecahedronGeometry(1),shell);
    hull.scale.set(h.x*0.78,h.y*0.65,h.z*0.85);
    frame.add(hull);
    for (const side of [-1,1]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(0.14,0.22,1.08),shell);
      prong.position.set(side*0.43,-0.22,0.23);
      prong.rotation.y = side*0.15;
      frame.add(prong);
    }
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.36,0.12,0.06),core);
    eye.position.set(0,0.1,0.64);
    frame.add(eye);
    scene.add(frame);
    return {frame,shell,core};
  });
  const agentSuit = new THREE.MeshStandardMaterial({color:0x2a2433,roughness:0.6});
  const agentTrim = new THREE.MeshStandardMaterial({color:0xe0485a,emissive:0x4a0f18});
  const agentHead = new THREE.MeshStandardMaterial({color:0xe2dde8});
  const agentSwordMat = new THREE.MeshBasicMaterial({color:0xffd880});
  const agentShieldMat = new THREE.MeshBasicMaterial({color:0xff6a45,transparent:true,opacity:0.48,side:THREE.DoubleSide,depthWrite:false});
  const agentGroup = new THREE.Group();
  for (const s of [-1,1]) {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.11,0.55),agentSuit);
    leg.position.set(s*0.13,0.39,0);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.08,0.42),agentSuit);
    arm.position.set(s*0.29,1.12,0);
    const shoulderPad = new THREE.Mesh(new THREE.BoxGeometry(0.17,0.14,0.24),agentTrim);
    shoulderPad.position.set(s*0.29,1.34,0);
    agentGroup.add(leg,arm,shoulderPad);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.22,0.38),agentSuit);
  torso.position.y = 1.12;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.3,0.09,0.16),agentTrim);
  visor.position.set(0,1.62,0.1);
  const aHead = new THREE.Mesh(new THREE.SphereGeometry(0.18),agentHead);
  aHead.position.y = 1.62;
  const aSword = new THREE.Mesh(new THREE.BoxGeometry(0.06,0.06,1.25),agentSwordMat);
  aSword.position.set(-0.34,1.15,0.65);
  const aShield = new THREE.Mesh(new THREE.CircleGeometry(0.95,32),agentShieldMat);
  aShield.position.set(0,1.2,0.75);
  agentGroup.add(torso,visor,aHead,aSword,aShield);
  agentGroup.visible = false;
  scene.add(agentGroup);

  const armor = new THREE.MeshStandardMaterial({color:0x67738e});
  const cannons = [bamster].map(()=>{
    const muzzle = new THREE.MeshStandardMaterial({color:0xffa048});
    const cannon = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1,12,8),armor);
    hull.scale.copy(bamster.halfSize);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.32,0.44,1.65,10),muzzle);
    barrel.rotation.x = Math.PI/2; barrel.position.z = 1.35;
    cannon.add(hull,barrel); scene.add(cannon);
    return {cannon,muzzle};
  });
  const shellShape = new THREE.SphereGeometry(0.22,10,8);
  const shellSurface = new THREE.MeshBasicMaterial({color:0xff6842});
  const shellMeshes: THREE.Mesh[] = [];
  const blastShape = new THREE.SphereGeometry(1,16,12);
  const blastMeshes: THREE.Mesh<THREE.SphereGeometry,THREE.MeshBasicMaterial>[] = [];
  const shield = new THREE.Mesh(new THREE.CircleGeometry(rules.shieldRadius,48),
    new THREE.MeshBasicMaterial({color:0x5dcfff,transparent:true,opacity:0.45,side:THREE.DoubleSide,depthWrite:false}));
  const asteroidGeo = new THREE.BoxGeometry(0.11,0.11,0.9);
  const asteroidMat = new THREE.MeshBasicMaterial({color:0x4ef2ff});
  const houndGeo = new THREE.BoxGeometry(0.12,0.12,1.0);
  const houndMat = new THREE.MeshBasicMaterial({color:0xffd95c});
  const meteoraGeo = new THREE.SphereGeometry(0.24,10,8);
  const meteoraMat = new THREE.MeshBasicMaterial({color:0xff6a2b});
  const shots: THREE.Mesh[] = [];
  const cube = new THREE.Group();
  const cubeShape = new THREE.BoxGeometry(0.14,0.14,0.14);
  const cubeSurface = new THREE.MeshStandardMaterial({color:0x95ffcd,emissive:0x174c3b});
  for (let i=0;i<16;i++) cube.add(new THREE.Mesh(cubeShape,cubeSurface));
  scene.add(cube);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.07,0.09,1),new THREE.MeshStandardMaterial({color:0x7effd4,emissive:0x115944}));
  const panel = new THREE.Mesh(new THREE.RingGeometry(0.25,0.65,6),new THREE.MeshBasicMaterial({color:0x63f2a0,side:THREE.DoubleSide}));
  panel.rotation.x = -Math.PI/2;
  scene.add(shield,blade,panel);
  const direction = new THREE.Vector3();
  return {
    update(combat: TrainingCombat, bodyPosition: Vec3, visualTick: number, stopped: boolean) {
      const visibleEnemies = stopped ? combat.enemies.concat(combat.defeatedAtImpact) : combat.enemies;
      const melee = visibleEnemies.filter(e=>e.species === 'marmod');
      targets.forEach(({frame,core,shell},i)=>{
        const enemy = melee[i];
        frame.visible = !!enemy;
        if (!enemy) return;
        frame.position.copy(enemy.position); frame.position.y += h.y;
        frame.rotation.y = Math.atan2(enemy.forward.x,enemy.forward.z);
        const charge = tactics(enemy).next === 'charge';
        const duration = charge ? footwork.chargeWindup : marmod.windupTicks;
        let lean = 0;
        if (enemy.action.kind === 'windup') {
          const left = enemy.action.endsAt-visualTick;
          const travel = charge ? footwork.chargeTravel : 1;
          lean = left > travel ? -(Math.max(0,1-(left-travel)/duration)**2) :
            1-2*(Math.max(0,left)/travel)**2;
        } else if (enemy.action.kind === 'recovery') {
          const length = charge ? footwork.chargeRecovery : marmod.recoveryTicks;
          lean = Math.min(1,Math.max(0,(enemy.action.endsAt-visualTick)/length))**3;
        }
        frame.rotation.order = 'YXZ';
        frame.rotation.x = lean*footwork.recoilRad;
        frame.position.y -= Math.abs(lean)*h.y/4;
        const hitAge = enemyHitAge(enemy, visualTick);
        applySquash(frame, hitAge);
        const flash = hitAge >= 0 && hitAge < feel.squash.flashTicks;
        shell.emissive.setHex(flash ? 0xd8f8ff : enemy.action.kind === 'windup' && charge ? 0xb7250b : enemy.hp <= marmod.hp/2 ? 0x6b0317 : 0);
        core.emissive.setHex(flash ? 0xffffff : enemy.action.kind === 'windup' ? 0xff491f : enemy.hp <= marmod.hp/2 ? 0xd10027 : 0x582509);
      });
      const agentEnemy = visibleEnemies.find(e=>e.species === 'agent');
      agentGroup.visible = !!agentEnemy;
      if (agentEnemy) {
        const st = agentState(agentEnemy);
        agentGroup.position.copy(agentEnemy.position);
        agentGroup.rotation.y = Math.atan2(agentEnemy.forward.x,agentEnemy.forward.z);
        aShield.visible = st.shieldActive;
        const hitAge = enemyHitAge(agentEnemy, visualTick);
        applySquash(agentGroup, hitAge);
        const flash = hitAge >= 0 && hitAge < feel.squash.flashTicks;
        agentSuit.emissive.setHex(flash ? 0x99d8ff : 0);
        agentTrim.emissive.setHex(flash ? 0xffffff : agentEnemy.action.kind === 'windup' ? 0xff3b2f : combat.tick < st.shieldBrokenUntil ? 0x224466 : 0x4a0f18);
      }
      const artillery = visibleEnemies.filter(e=>e.species === 'bamster');
      cannons.forEach(({cannon,muzzle},i)=>{
        const enemy = artillery[i];
        cannon.visible = !!enemy;
        if (!enemy) return;
        cannon.position.copy(enemy.position); cannon.position.y += bamster.halfSize.y;
        cannon.lookAt(direction.copy(cannon.position).add(enemy.forward));
        muzzle.emissive.setHex(enemy.action.kind === 'windup' ? 0xff5118 : 0);
      });
      while (shellMeshes.length < combat.shells.length) {
        const mesh = new THREE.Mesh(shellShape,shellSurface);
        shellMeshes.push(mesh); scene.add(mesh);
      }
      shellMeshes.forEach((mesh,i)=>{
        const shell = combat.shells[i]; mesh.visible = !!shell;
        if (shell) mesh.position.copy(shell.ray.origin);
      });
      while (blastMeshes.length < combat.blasts.length) {
        const mat = new THREE.MeshBasicMaterial({color:0xff7b29,transparent:true,opacity:0.7,blending:THREE.AdditiveBlending,depthWrite:false});
        const mesh = new THREE.Mesh(blastShape,mat);
        blastMeshes.push(mesh); scene.add(mesh);
      }
      blastMeshes.forEach((mesh,i)=>{
        const blast = combat.blasts[i];
        mesh.visible = !!blast;
        if (!blast) return;
        const progress = Math.min(1, Math.max(0, (visualTick - blast.tick) / shotRules.blastTicks));
        mesh.position.copy(blast.point);
        mesh.scale.setScalar(blast.radiusM * (0.25 + 0.75 * Math.sqrt(progress)));
        mesh.material.opacity = 0.72 * (1 - progress);
      });
      const ray = chestRay(combat.player);
      const player = combat.player, item = player.loadout.main[player.mainSlot];
      blade.visible = item?.kind === 'blade' && item.blade === 'scorpion' && combat.bailoutAt === null;
      if (item?.kind === 'blade') {
        const length = item.blade === 'kogetsu' ? 1.1 : 0.65;
        blade.scale.z = length;
        blade.position.copy(along(ray,length/2));
        blade.position.x += 0.32*Math.cos(player.yawRad);
        blade.position.z += 0.32*Math.sin(player.yawRad);
        blade.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),direction.copy(ray.direction));
      }
      panel.visible = combat.tick < player.panelMomentumUntil;
      if (combat.panelOrigin) {
        panel.position.copy(combat.panelOrigin);
        panel.position.y += 0.02;
      }
      shield.visible = combat.player.triggers.sub.kind === 'shield';
      shield.position.copy(along(ray,rules.shieldOffset));
      shield.lookAt(direction.copy(shield.position).add(ray.direction));
      const action = player.triggers.main;
      cube.visible = action.kind === 'cube';
      if (action.kind === 'cube') {
        cube.position.copy(bodyPosition);
        cube.position.y += rules.chest;
        cube.position.addScaledVector(direction.copy(ray.direction),shotRules.cubeOffset);
        cube.position.x -= shotRules.cubeLeft*Math.cos(player.yawRad);
        cube.position.z -= shotRules.cubeLeft*Math.sin(player.yawRad);
        const cols = 2 ** Math.ceil(Math.log2(action.split)/2), rows = Math.ceil(action.split/cols);
        cube.children.forEach((piece,i)=>{
          piece.visible = i < action.split;
          piece.position.set((i%cols-(cols-1)/2)*0.22,(Math.floor(i/cols)-(rows-1)/2)*0.22,0);
        });
        cube.rotation.y = -player.yawRad;
      }
      while (shots.length < combat.projectiles.active.length) {
        const mesh = new THREE.Mesh(asteroidGeo,asteroidMat); shots.push(mesh); scene.add(mesh);
      }
      shots.forEach((mesh,i)=>{
        const round = combat.projectiles.active[i];
        mesh.visible = !!round && round.delay === 0;
        if (!round || round.delay > 0) return;
        mesh.position.copy(round.position);
        const kind = round.effect.kind;
        mesh.geometry = kind === 'explosive' ? meteoraGeo : kind === 'homing' ? houndGeo : asteroidGeo;
        mesh.material = kind === 'explosive' ? meteoraMat : kind === 'homing' ? houndMat : asteroidMat;
        mesh.lookAt(direction.copy(round.position).add(round.direction));
      });
    },
    dispose() { armor.dispose(); cannons.forEach(({muzzle})=>muzzle.dispose()); shellShape.dispose(); shellSurface.dispose(); blastShape.dispose(); blastMeshes.forEach(m=>m.material.dispose()); cubeSurface.dispose(); asteroidGeo.dispose(); asteroidMat.dispose(); houndGeo.dispose(); houndMat.dispose(); meteoraGeo.dispose(); meteoraMat.dispose(); agentSuit.dispose(); agentTrim.dispose(); agentHead.dispose(); agentSwordMat.dispose(); agentShieldMat.dispose(); targets.forEach(({shell,core})=>{ shell.dispose(); core.dispose(); }); for (const mesh of [shield,blade,panel]) mesh.material.dispose(); },
  };
}
