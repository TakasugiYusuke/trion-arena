import { footwork as f } from '../config/melee';
import { marmod } from '../config/enemies';
import { slide } from '../core/collision';
import { toward } from '../core/rays';
import { TICK_HZ, type EnemyState, type Vec3 } from '../types';

interface Tactics {
  next: 'poke' | 'charge';
  watchingSince?: number;
  retreatUntil?: number;
  chargeStart?: Vec3;
}
const states = new WeakMap<EnemyState,Tactics>();
export function tactics(enemy: EnemyState) {
  let state = states.get(enemy);
  if (!state) { state = {next:'poke'}; states.set(enemy,state); }
  return state;
}
function move(enemy: EnemyState, dx: number, dz: number) {
  const p = enemy.position, h = marmod.halfSize;
  const result = slide({...p,y:p.y+h.y},{x:dx,y:0,z:dz},h);
  enemy.position = {...result.position,y:p.y};
}

export function maneuver(enemy: EnemyState, chest: Vec3, distance: number, tick: number) {
  const state = tactics(enemy);
  const dir = toward(enemy.position,{...chest,y:enemy.position.y});
  enemy.forward = dir;
  if (state.retreatUntil !== undefined && tick < state.retreatUntil) {
    move(enemy,-dir.x*f.backMps/TICK_HZ,-dir.z*f.backMps/TICK_HZ);
    return true;
  }
  if (distance > f.watchM) return false;
  state.watchingSince ??= tick;
  if (distance <= marmod.attackM || tick-state.watchingSince >= (enemy.hp <= marmod.hp/2 ? f.rageWatch : f.watchTicks)) return false;
  const side = enemy.id % 2 ? -1 : 1;
  move(enemy,side*dir.z*f.strafeMps/TICK_HZ,-side*dir.x*f.strafeMps/TICK_HZ);
  return true;
}

export function chargeStep(enemy: EnemyState, aim: Vec3, elapsed: number) {
  const state = tactics(enemy);
  const start = state.chargeStart ??= enemy.position;
  const dx = aim.x-start.x, dz = aim.z-start.z, distance = Math.hypot(dx,dz);
  if (!distance) return;
  const travel = Math.min(f.chargeLungeM,Math.max(0,distance-f.chargeStopM));
  const fraction = 1-(1-elapsed/f.chargeTravel)**2;
  move(enemy,start.x+dx/distance*travel*fraction-enemy.position.x,
    start.z+dz/distance*travel*fraction-enemy.position.z);
}
