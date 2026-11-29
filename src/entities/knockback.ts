import { enemies } from '../config/enemies';
import { feel } from '../config/feel';
import { slide } from '../core/collision';
import { TICK_HZ, type EnemyState, type Vec3 } from '../types';

interface FeelState {
  vx: number;
  vz: number;
  hitTick: number;
}

const map = new WeakMap<EnemyState, FeelState>();
function entry(enemy: EnemyState): FeelState {
  let st = map.get(enemy);
  if (!st) { st = { vx: 0, vz: 0, hitTick: -Infinity }; map.set(enemy, st); }
  return st;
}

export function applyKnockback(enemy: EnemyState, dir: Vec3, speed: number, tick: number) {
  const st = entry(enemy);
  const h = Math.hypot(dir.x, dir.z);
  if (h > 1e-6 && speed > 0) {
    st.vx += (dir.x / h) * speed;
    st.vz += (dir.z / h) * speed;
  }
  st.hitTick = tick;
}

export function stepKnockback(enemy: EnemyState) {
  const st = entry(enemy);
  if (Math.hypot(st.vx, st.vz) < feel.knockback.minSpeed) {
    st.vx = 0; st.vz = 0;
    return;
  }
  const h = enemies[enemy.species].halfSize;
  const p = enemy.position;
  const res = slide({ x: p.x, y: p.y + h.y, z: p.z }, { x: st.vx / TICK_HZ, y: 0, z: st.vz / TICK_HZ }, h);
  enemy.position = { x: res.position.x, y: p.y, z: res.position.z };
  if (res.blocked.x) st.vx = 0;
  if (res.blocked.z) st.vz = 0;
  st.vx *= feel.knockback.decayPerTick;
  st.vz *= feel.knockback.decayPerTick;
}

export function enemyHitAge(enemy: EnemyState, visualTick: number) {
  return visualTick - entry(enemy).hitTick;
}
