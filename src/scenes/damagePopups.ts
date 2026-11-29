import * as THREE from 'three';
import { easeOutBack, easeOutCubic, feel } from '../config/feel';
import type { TrainingCombat } from '../triggers/trainingCombat';

export function damagePopups() {
  const layer = document.createElement('div');
  layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:5';
  document.body.append(layer);
  const nodes = new Map<number, HTMLSpanElement>();
  const proj = new THREE.Vector3();

  return {
    update(combat: TrainingCombat, camera: THREE.PerspectiveCamera, visualTick: number) {
      const alive = new Set<number>();
      for (const p of combat.popups) {
        const age = visualTick - p.tick;
        if (age < 0 || age >= feel.popup.durationTicks) continue;
        alive.add(p.id);
        let el = nodes.get(p.id);
        if (!el) {
          el = document.createElement('span');
          el.textContent = p.text;
          el.style.cssText = `position:absolute;left:0;top:0;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap;text-shadow:0 2px 5px #000c,0 0 8px #0009;color:${p.color};font-size:${p.heavy ? '1.55rem' : '1.05rem'}`;
          layer.append(el);
          nodes.set(p.id, el);
        }
        proj.set(p.point.x, p.point.y + 0.4, p.point.z).project(camera);
        if (proj.z > 1) { el.style.display = 'none'; continue; }
        el.style.display = '';
        const t = age / feel.popup.durationTicks;
        const x = (proj.x * 0.5 + 0.5) * window.innerWidth;
        const y = (-proj.y * 0.5 + 0.5) * window.innerHeight - easeOutCubic(t) * feel.popup.risePx;
        const scale = t < 0.25 ? 0.5 + 0.7 * easeOutBack(t / 0.25) : 1.2 - 0.25 * ((t - 0.25) / 0.75);
        el.style.opacity = String(t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1);
        el.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${scale.toFixed(3)})`;
      }
      for (const [id, el] of nodes) {
        if (!alive.has(id)) { el.remove(); nodes.delete(id); }
      }
    },
    dispose() {
      layer.remove();
      nodes.clear();
    },
  };
}
