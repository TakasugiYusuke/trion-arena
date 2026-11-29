import { chargeStep, maneuver, moveMarmod, stepLeap, tactics } from './marmod';
import { footwork } from '../config/melee';
import { enemies, flank } from '../config/enemies';
import { obstacleDistance, slide } from '../core/collision';
import { toward } from '../core/rays';
import { TICK_HZ, type EnemyState, type Ray, type Vec3 } from '../types';
import { room } from '../config/room';
import { waypoint } from './approach';

export function bounds(enemy: EnemyState) {
  const p = enemy.position, h = enemies[enemy.species].halfSize;
  return {min:{x:p.x-h.x,y:p.y,z:p.z-h.z},max:{x:p.x+h.x,y:p.y+2*h.y,z:p.z+h.z}};
}
export function advanceEnemy(enemy: EnemyState, chest: Vec3, tick: number, flankSide = 0): Ray | undefined {
  const spec = enemies[enemy.species];
  const action = enemy.action, p = enemy.position;
  const origin = {...p,y:p.y+spec.halfSize.y};
  const distance = Math.hypot(chest.x-p.x,chest.z-p.z);
  const state = enemy.species === 'marmod' ? tactics(enemy) : undefined;
  const rage = enemy.species === 'marmod' && enemy.hp <= spec.hp/2;
  const charge = state?.next === 'charge';
  if (action.kind === 'windup') {
    if (charge && action.endsAt-tick > footwork.chargeLockTicks) {
      action.aimPoint = chest;
      enemy.forward = toward(origin,chest);
    }
    if (charge && tick > action.endsAt-footwork.chargeTravel) {
      chargeStep(enemy,action.aimPoint,tick-action.endsAt+footwork.chargeTravel);
    } else if (state) {
      moveMarmod(enemy, 0, 0);
    }
    if (tick < action.endsAt) return;
    enemy.action = {kind:'recovery',endsAt:tick+(charge ? (rage ? footwork.rageRecovery : footwork.chargeRecovery) : (rage ? footwork.ragePokeRecovery : spec.recoveryTicks))};
    const contact = {...enemy.position,y:enemy.position.y+spec.halfSize.y};
    return {origin:contact,direction:toward(contact,action.aimPoint)};

  }
  if (action.kind === 'recovery') {
    if (state) moveMarmod(enemy, 0, 0);
    if (tick >= action.endsAt) {
      enemy.action = {kind:'approach'};
      if (state) {
        state.next = charge ? 'poke' : 'charge';
        state.retreatUntil = tick+1+footwork.backTicks;
        delete state.watchingSince;
        delete state.chargeStart;
      }
    }
    return;
  }
  if (distance > spec.detectM) { enemy.action = {kind:'search'}; return; }
  if (action.kind === 'search') { enemy.action = {kind:'approach'}; return; }
  if (state && stepLeap(enemy, chest, distance, tick)) return;
  const ray = {origin,direction:toward(origin,chest)};
  const length = Math.hypot(distance,chest.y-origin.y);
  const visible = obstacleDistance(ray,length) >= length;
  const sameLevel = !state || Math.abs(chest.y - origin.y) <= 2.4;
  if (state && sameLevel && visible && waypoint(p,chest,enemy.species) === chest && maneuver(enemy,chest,distance,tick)) return;
  if (distance <= (charge ? footwork.chargeM : spec.attackM) && visible && sameLevel) {
    enemy.forward = ray.direction;
    enemy.action = {kind:'windup',aimPoint:chest,endsAt:tick+(charge ? footwork.chargeWindup+footwork.chargeTravel : spec.windupTicks)};
    return;
  }
  let goal = chest;
  if (state && visible && distance > footwork.watchM) flankSide = Math.sin(tick/footwork.weaveTicks);
  if (flankSide && distance > flank.minDistance) {
    const limit = room.halfWidth;
    const lateral = flank.lateralRatio * flankSide;
    goal = {
      x: Math.max(-limit+spec.halfSize.x,Math.min(limit-spec.halfSize.x,chest.x+(chest.z-p.z)*lateral)),
      y: chest.y,
      z: Math.max(-limit+spec.halfSize.z,Math.min(limit-spec.halfSize.z,chest.z-(chest.x-p.x)*lateral)),
    };
  }
  let next = waypoint(p,goal,enemy.species);
  if (goal !== chest && next === goal && obstacleDistance(
    {origin,direction:toward(origin,{...goal,y:origin.y})},Math.hypot(goal.x-p.x,goal.z-p.z)
  ) < Math.hypot(goal.x-p.x,goal.z-p.z)) next = waypoint(p,chest,enemy.species);
  const dx = next.x-p.x, dz = next.z-p.z;
  const travel = Math.hypot(dx,dz);
  if (!travel) { if (state) moveMarmod(enemy, 0, 0); return; }
  enemy.forward = {x:dx/travel,y:0,z:dz/travel};
  const ratio = Math.min(1,spec.moveMps*(rage ? footwork.rageSpeed : 1)/TICK_HZ/travel);
  if (state) {
    moveMarmod(enemy, dx*ratio, dz*ratio);
  } else {
    const hit = slide(origin,{x:dx*ratio,y:0,z:dz*ratio},spec.halfSize);
    enemy.position = {x:hit.position.x,y:p.y,z:hit.position.z};
  }
}
