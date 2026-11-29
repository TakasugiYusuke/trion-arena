import * as THREE from 'three';
import { swordTiming } from '../config/melee';
import type { TrainingCombat } from '../triggers/trainingCombat';

interface Particle {
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>;
  vx: number; vy: number; vz: number;
  born: number;
}

export function sparkEffects(scene: THREE.Scene) {
  const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.34);
  const particles: Particle[] = [];
  const seen = new Set<number>();

  const senkuGroup = new THREE.Group();
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xb8ffff, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 1), beamMat);
  beam.position.z = 0.5;
  const fanMat = new THREE.MeshBasicMaterial({
    color: 0x36edff, side: THREE.DoubleSide, transparent: true, opacity: 0.7,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const fan = new THREE.Mesh(new THREE.RingGeometry(0.25, 1, 28, 1, -Math.PI / 3, (2 * Math.PI) / 3), fanMat);
  fan.rotation.x = -Math.PI / 2;
  senkuGroup.add(beam, fan);
  senkuGroup.visible = false;
  scene.add(senkuGroup);

  const scorpGroup = new THREE.Group();
  const scorpMat = new THREE.MeshBasicMaterial({
    color: 0x5effc4, side: THREE.DoubleSide, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const scorpBeam = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 1), scorpMat);
  const scorpArc = new THREE.Mesh(new THREE.RingGeometry(0.45, 1, 20, 1, -Math.PI / 4, Math.PI / 2), scorpMat);
  scorpArc.rotation.x = -Math.PI / 2;
  scorpGroup.add(scorpBeam, scorpArc);
  scorpGroup.visible = false;
  scene.add(scorpGroup);

  // Bailout light pillar when Border Agent is defeated
  const pillarMat = new THREE.MeshBasicMaterial({
    color: 0x9cf7ff, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 24, 16, 1, true), pillarMat);
  pillar.visible = false;
  scene.add(pillar);

  const dirVec = new THREE.Vector3();

  return {
    update(combat: TrainingCombat, visualTick: number) {
      for (const burst of combat.sparks) {
        if (seen.has(burst.id)) continue;
        seen.add(burst.id);
        for (let i = 0; i < burst.count; i++) {
          const angle = (i / burst.count) * Math.PI * 2 + (burst.id * 1.7);
          const elev = ((i * 7 + burst.id * 3) % 11) / 11 * 1.1 - 0.15;
          const speed = 5 + ((i * 13 + burst.id * 5) % 10) * 0.9;
          const mat = new THREE.MeshBasicMaterial({
            color: i % 3 === 0 ? 0xffffff : burst.color,
            transparent: true, opacity: 1,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          const mesh = new THREE.Mesh(sparkGeo, mat);
          mesh.position.set(burst.point.x, burst.point.y, burst.point.z);
          scene.add(mesh);
          particles.push({
            mesh,
            vx: Math.cos(angle) * Math.cos(elev) * speed,
            vy: Math.sin(elev) * speed + 2.2,
            vz: Math.sin(angle) * Math.cos(elev) * speed,
            born: burst.tick,
          });
        }
      }
      if (seen.size > 200) seen.clear();

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]!;
        const age = visualTick - p.born;
        if (age >= swordTiming.sparkTicks || age < 0) {
          scene.remove(p.mesh);
          p.mesh.material.dispose();
          particles.splice(i, 1);
          continue;
        }
        const t = age / 60;
        const life = 1 - age / swordTiming.sparkTicks;
        p.mesh.position.x += p.vx * (1 / 60);
        p.mesh.position.y += (p.vy - 12 * t) * (1 / 60);
        p.mesh.position.z += p.vz * (1 / 60);
        dirVec.set(p.vx, p.vy - 12 * t, p.vz).normalize();
        p.mesh.lookAt(p.mesh.position.clone().add(dirVec));
        p.mesh.scale.set(1, 1, 0.5 + life);
        p.mesh.material.opacity = life;
      }

      const arc = combat.senkuArc;
      const arcAge = arc ? visualTick - arc.tick : Infinity;
      senkuGroup.visible = !!arc && arcAge >= 0 && arcAge < swordTiming.senkuArcTicks;
      if (arc && senkuGroup.visible) {
        const progress = arcAge / swordTiming.senkuArcTicks;
        const sweepT = Math.min(1, arcAge / 4);
        const sweepYaw = THREE.MathUtils.lerp(-0.65, 0.72, sweepT);
        senkuGroup.position.set(arc.origin.x, arc.origin.y, arc.origin.z);
        const baseYaw = Math.atan2(arc.direction.x, arc.direction.z);
        senkuGroup.rotation.set(0, baseYaw, 0);
        beam.scale.set(1, 1, Math.max(1.5, arc.length));
        beam.rotation.y = sweepYaw;
        beam.position.set(Math.sin(sweepYaw) * arc.length * 0.5, 0, Math.cos(sweepYaw) * arc.length * 0.5);
        fan.scale.setScalar(Math.max(1.5, arc.length));
        fan.rotation.z = -Math.PI / 2;
        beamMat.opacity = Math.max(0, 1 - progress * 1.15);
        fanMat.opacity = Math.max(0, 0.75 * (1 - progress));
      }

      const sc = combat.scorpionSlash;
      const scAge = sc ? visualTick - sc.tick : Infinity;
      scorpGroup.visible = !!sc && scAge >= 0 && scAge < swordTiming.scorpionSlashTicks;
      if (sc && scorpGroup.visible) {
        const progress = scAge / swordTiming.scorpionSlashTicks;
        const len = Math.max(1.2, sc.length);
        scorpGroup.position.set(sc.origin.x, sc.origin.y, sc.origin.z);
        scorpGroup.rotation.set(0, Math.atan2(sc.direction.x, sc.direction.z), 0);
        const sweepYaw = THREE.MathUtils.lerp(-0.55, 0.55, Math.min(1, scAge / 3));
        scorpBeam.scale.set(sc.extended ? 1.4 : 1, 1, len);
        scorpBeam.rotation.y = sweepYaw;
        scorpBeam.position.set(Math.sin(sweepYaw) * len * 0.5, 0, Math.cos(sweepYaw) * len * 0.5);
        scorpArc.scale.setScalar(len);
        scorpArc.rotation.z = -Math.PI / 2;
        scorpMat.opacity = Math.max(0, 0.9 * (1 - progress));
      }

      const bp = combat.bailoutPillar;
      const bpAge = bp ? visualTick - bp.tick : Infinity;
      pillar.visible = !!bp && bpAge >= 0 && bpAge < 60;
      if (bp && pillar.visible) {
        const progress = bpAge / 60;
        pillar.position.set(bp.point.x, bp.point.y + 12, bp.point.z);
        const width = 1.1 - progress * 0.7;
        pillar.scale.set(width, 1, width);
        pillarMat.opacity = 0.85 * (1 - progress);
      }
    },
    dispose() {
      for (const p of particles) { scene.remove(p.mesh); p.mesh.material.dispose(); }
      particles.length = 0;
      sparkGeo.dispose();
      beam.geometry.dispose(); beamMat.dispose();
      fan.geometry.dispose(); fanMat.dispose();
      scorpBeam.geometry.dispose(); scorpArc.geometry.dispose(); scorpMat.dispose();
      pillar.geometry.dispose(); pillarMat.dispose();
    },
  };
}
