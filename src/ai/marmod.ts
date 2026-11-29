import { footwork as f } from '../config/melee';
import { marmod } from '../config/enemies';
import { movement } from '../config/movement';
import { slide } from '../core/collision';
import { toward } from '../core/rays';
import { TICK_HZ, type EnemyState, type Vec3 } from '../types';

interface Tactics {
  next: 'poke' | 'charge';
  watchingSince?: number;
  retreatUntil?: number;
  chargeStart?: Vec3;
  vy: number;
  grounded: boolean;
  leapReadyAt: number;
}
const states = new WeakMap<EnemyState,Tactics>();
export function tactics(enemy: EnemyState) {
  let state = states.get(enemy);
  if (!state) { state = {next:'poke', vy:0, grounded:true, leapReadyAt:0}; states.set(enemy,state); }
  return state;
}
export function moveMarmod(enemy: EnemyState, dx: number, dz: number) {
  const state = tactics(enemy);
  const p = enemy.position, h = marmod.halfSize;
  state.vy -= movement.gravity / TICK_HZ;
  const result = slide({...p,y:p.y+h.y},{x:dx,y:state.vy/TICK_HZ,z:dz},h);
  if (result.blocked.y) state.vy = 0;
  state.grounded = result.grounded;
  enemy.position = {x:result.position.x,y:result.position.y-h.y,z:result.position.z};
}

export function stepLeap(enemy: EnemyState, chest: Vec3, distance: number, tick: number) {
  const state = tactics(enemy);
  const dir = toward(enemy.position,{...chest,y:enemy.position.y});
  if (!state.grounded) {
    enemy.forward = dir;
    moveMarmod(enemy, dir.x * f.leapHorizMps / TICK_HZ, dir.z * f.leapHorizMps / TICK_HZ);
    return true;
  }
  if (chest.y - enemy.position.y > f.leapMinHeightDiff && distance < f.leapMaxDist && tick >= state.leapReadyAt) {
    state.vy = f.leapVy;
    state.grounded = false;
    state.leapReadyAt = tick + f.leapCooldown;
    enemy.forward = dir;
    moveMarmod(enemy, dir.x * f.leapHorizMps / TICK_HZ, dir.z * f.leapHorizMps / TICK_HZ);
    return true;
  }
  return false;
}

export function maneuver(enemy: EnemyState, chest: Vec3, distance: number, tick: number) {
  const state = tactics(enemy);
  const dir = toward(enemy.position,{...chest,y:enemy.position.y});
  enemy.forward = dir;
  if (state.retreatUntil !== undefined && tick < state.retreatUntil) {
    moveMarmod(enemy,-dir.x*f.backMps/TICK_HZ,-dir.z*f.backMps/TICK_HZ);
    return true;
  }
  if (distance > f.watchM) return false;
  state.watchingSince ??= tick;
  if (distance <= marmod.attackM || tick-state.watchingSince >= (enemy.hp <= marmod.hp/2 ? f.rageWatch : f.watchTicks)) return false;
  const side = enemy.id % 2 ? -1 : 1;
  moveMarmod(enemy,side*dir.z*f.strafeMps/TICK_HZ,-side*dir.x*f.strafeMps/TICK_HZ);
  return true;
}

export function chargeStep(enemy: EnemyState, aim: Vec3, elapsed: number) {
  const state = tactics(enemy);
  const start = state.chargeStart ??= enemy.position;
  const dx = aim.x-start.x, dz = aim.z-start.z, distance = Math.hypot(dx,dz);
  if (!distance) return;
  const travel = Math.min(f.chargeLungeM,Math.max(0,distance-f.chargeStopM));
  const fraction = 1-(1-elapsed/f.chargeTravel)**2;
  moveMarmod(enemy,start.x+dx/distance*travel*fraction-enemy.position.x,
    start.z+dz/distance*travel*fraction-enemy.position.z);
}
