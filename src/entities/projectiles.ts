import { shooting, shotRules } from '../config/shooting';
import { obstacleDistance } from '../core/collision';
import { along, toward, dot, boxDistance } from '../core/rays';
import { TICK_HZ, type Aabb, type Ammo, type ProjectileState, type Ray, type Vec3, type RoundSpec } from '../types';

export interface Target { id: number; box: Aabb }
function center({min,max}: Aabb) { return {x:(min.x+max.x)/2,y:(min.y+max.y)/2,z:(min.z+max.z)/2}; }
function distance(a: Vec3,b: Vec3) { return Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z); }
function visible(a: Vec3,b: Vec3) {
  const length = distance(a,b);
  return !length || obstacleDistance({origin:a,direction:toward(a,b)},length) >= length;
}
function lock(aim: Ray, origin: Vec3, range: number, targets: readonly Target[]) {
  const candidates = targets.map(t => {
    const point = center(t.box);
    return {id:t.id,point,cos:dot(aim.direction,toward(aim.origin,point)),distance:distance(origin,point)};
  }).filter(t=>t.cos >= shotRules.lockCos && t.distance <= range && visible(origin,t.point) && visible(aim.origin,t.point));
  candidates.sort((a,b)=>b.cos-a.cos || a.distance-b.distance || a.id-b.id);
  return candidates[0]?.id ?? null;
}
function cross(a: Vec3,b: Vec3) { return {x:a.y*b.z-a.z*b.y,y:a.z*b.x-a.x*b.z,z:a.x*b.y-a.y*b.x}; }
const zero = {x:0,y:0,z:0};
function right(forward: Vec3) {
  return toward(zero,cross(forward,Math.abs(forward.y) < 0.999999 ? {x:0,y:1,z:0} : {x:0,y:0,z:1}));
}
function tilted(forward: Vec3, tangent: Vec3, angle: number) {
  const c = Math.cos(angle), s = Math.sin(angle);
  return {x:c*forward.x+s*tangent.x,y:c*forward.y+s*tangent.y,z:c*forward.z+s*tangent.z};
}
function steer(forward: Vec3, desired: Vec3, limit: number) {
  const cos = Math.max(-1,Math.min(1,dot(forward,desired)));
  if (Math.acos(cos) <= limit) return desired;
  const perpendicular = {x:desired.x-cos*forward.x,y:desired.y-cos*forward.y,z:desired.z-cos*forward.z};
  const tangent = distance(zero,perpendicular) < 1e-10 ? right(forward) : toward(zero,perpendicular);
  return tilted(forward,tangent,limit);
}
type Round = ProjectileState & { senku: boolean; delay: number };
export class Projectiles {
  active: Round[] = [];
  private nextId = 1;
  fire(owner: number, ray: Ray, aim: Ray, ammo: Ammo, spec: RoundSpec, count: number, targets: readonly Target[], senku = false) {
    const target = ammo === 'hound' ? lock(aim,ray.origin,spec.rangeM,targets) : null;
    const horizontal = right(ray.direction), up = cross(horizontal,ray.direction);
    const maxCone = ammo === 'hound' ? shotRules.houndSplitConeMax : shotRules.splitConeMax;
    const ratio = count <= 1 ? 0 : Math.min(1, Math.log2(count) / 4);
    const cone = shotRules.cone + (maxCone - shotRules.cone) * ratio;
    const perWave = count >= 8 ? 2 : 1;
    for (let i=0;i<count;i++) {
      const a = i*2*Math.PI/count;
      const tangent = {x:up.x*Math.cos(a)+horizontal.x*Math.sin(a),y:up.y*Math.cos(a)+horizontal.y*Math.sin(a),z:up.z*Math.cos(a)+horizontal.z*Math.sin(a)};
      const direction = count === 1 ? ray.direction : tilted(ray.direction,tangent,cone);
      const delay = count > 1 ? Math.floor(i / perWave) * shotRules.salvoStepTicks : 0;
      this.active.push({id:this.nextId++,senku,delay,owner,faction:'player',position:ray.origin,direction,
        remainingM:spec.rangeM,speedMps:spec.speedMps,damage:spec.damage,
        effect: ammo === 'hound' ? {kind:'homing',target,turnRadPerSec:shooting.houndTurnRadPerSec} :
          ammo === 'meteora' ? {kind:'explosive',radiusM:shooting.meteoraRadiusM} : {kind:'straight'}});
    }
  }
  advance(
    targets: readonly Target[],
    hit: (id: number, damage: number, senku: boolean, point: Vec3, direction: Vec3, piercing: boolean) => void,
    onBlast?: (point: Vec3, radiusM: number) => void,
  ) {
    this.active = this.active.filter(p=>{
      if (p.delay > 0) { p.delay--; return true; }
      const effect = p.effect;
      if (effect.kind === 'homing') {
        const tracking = targets.find(t=>t.id === effect.target);
        if (tracking && distance(p.position,center(tracking.box)) > 0)
          p.direction = steer(p.direction,toward(p.position,center(tracking.box)),effect.turnRadPerSec/TICK_HZ);
      }
      const ray = {origin:p.position,direction:p.direction};
      const travel = Math.min(p.speedMps/TICK_HZ,p.remainingM);
      let impact = obstacleDistance(ray,travel+1);
      let direct: Target | undefined;
      for (const target of targets) {
        const at = boxDistance(ray,target.box);
        if (at < impact || (at === impact && direct && target.id < direct.id)) { direct = target; impact = at; }
      }
      if (impact <= travel) {
        if (effect.kind === 'explosive') {
          const point = along(ray,impact), outside = along(ray,impact-shotRules.blastOffset);
          onBlast?.(point, effect.radiusM);
          for (const t of targets) {
            const nearest = (v: Vec3) => ({
              x:Math.max(t.box.min.x,Math.min(v.x,t.box.max.x)),
              y:Math.max(t.box.min.y,Math.min(v.y,t.box.max.y)),
              z:Math.max(t.box.min.z,Math.min(v.z,t.box.max.z)),
            });
            if (distance(point,nearest(point)) <= effect.radiusM && visible(outside,nearest(outside)))
              hit(t.id,p.damage,false,point,p.direction,true);
          }
        } else if (direct) hit(direct.id,p.damage,p.senku,along(ray,impact),p.direction,p.senku);
        return false;
      }
      p.position = along(ray,travel); p.remainingM -= travel;
      if (p.remainingM <= 0 && effect.kind === 'explosive') {
        onBlast?.(p.position, effect.radiusM);
      }
      return p.remainingM > 0;
    });
  }
}
