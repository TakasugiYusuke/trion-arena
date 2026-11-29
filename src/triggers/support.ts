import { catalog, rules } from '../config/combat';
import { spend } from '../entities/trainee';
import { along, boxDistance, dot } from '../core/rays';
import { movement } from '../config/movement';
import type { PlayerState, InputFrame, Ray } from '../types';

export function releaseShield(p: PlayerState, tick: number) {
  if (p.triggers.sub.kind !== 'shield') return;
  p.triggers.sub = {kind:'idle'};
  p.triggers.subReadyAt = tick + catalog.shield.cooldownTicks;
}
export function support(p: PlayerState, tick: number) {
  if (tick < p.triggers.subReadyAt || p.triggers.sub.kind !== 'idle') return;
  const item = p.loadout.sub.find(slot=>slot?.kind === 'shield');
  if (item?.kind === 'shield' && p.triggers.main.kind === 'firing' && p.triggers.main.gun === 'rifle') return;
  if (item?.kind === 'shield' && spend(p,catalog.shield.startCost)) p.triggers.sub = {kind:'shield',mode:'normal'};
}
export function launchPanel(p: PlayerState, tick: number, input: InputFrame) {
  if (!p.loadout.sub.some(slot=>slot?.kind === 'grasshopper') || !spend(p,catalog.grasshopper.cost)) return false;
  const mode = p.grounded ? catalog.grasshopper : catalog.grasshopperAir;
  const x = input.moveX, f = input.moveForward || (x === 0 ? 1 : 0);
  const speed = mode.horizontalMps / Math.hypot(x,f);
  const c = Math.cos(p.yawRad), s = Math.sin(p.yawRad);
  p.velocity = { x: speed*(x*c+f*s), z: speed*(x*s-f*c), y: mode.verticalMps };
  p.grounded = false;
  p.panelMomentumUntil = tick + rules.momentum;
  return true;
}
export function chestRay(p: PlayerState): Ray {
  const cp = Math.cos(p.pitchRad);
  return { origin:{...p.position,y:p.position.y+rules.chest}, direction:{
    x:Math.sin(p.yawRad)*cp,y:Math.sin(p.pitchRad),z:-Math.cos(p.yawRad)*cp } };
}
export function receiveHit(p: PlayerState, ray: Ray, range: number, damage: number, melee: boolean, width = 0) {
  const chest = chestRay(p), center = along(chest,rules.shieldOffset);
  const h = movement.halfSize, pos = p.position;
  const body = boxDistance(ray,{min:{x:pos.x-h.x-width,y:pos.y,z:pos.z-h.z-width},max:{x:pos.x+h.x+width,y:pos.y+2*h.y,z:pos.z+h.z+width}});
  let factor = 1;
  let shielded = false;
  const incidence = dot(ray.direction,chest.direction);
  if (p.triggers.sub.kind === 'shield' && incidence < 0) {
    const t = (dot(center,chest.direction)-dot(ray.origin,chest.direction))/incidence;
    const hit = along(ray,t);
    shielded = t >= 0 && t <= Math.min(body,range) && Math.hypot(hit.x-center.x,hit.y-center.y,hit.z-center.z) <= rules.shieldRadius + width * 0.5;
  }
  if (shielded) factor = catalog.shield.damageFactor;
  else {
    if (body > range) return;
    const item = p.loadout.main[p.mainSlot];
    const horizontal = Math.hypot(ray.direction.x,ray.direction.z);
    const front = -ray.direction.x*Math.sin(p.yawRad)+ray.direction.z*Math.cos(p.yawRad);
    if (melee && horizontal > 0 && front/horizontal >= rules.frontalCos && item?.kind === 'blade' && item.blade === 'kogetsu') factor = rules.kogetsuGuard;
  }
  p.trion = Math.max(0,p.trion-damage*factor);
  return shielded;
}
