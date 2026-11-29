import { movement } from '../config/movement';
import { enemies } from '../config/enemies';
import { obstacleDistance } from '../core/collision';
import { dot, toward } from '../core/rays';
import type { EnemyState, Vec3 } from '../types';
import type { TrainingCombat } from '../triggers/trainingCombat';
import { shoulder } from './shoulder';

const center = (enemy: EnemyState) => ({...enemy.position,y:enemy.position.y+enemies[enemy.species].halfSize.y});
const distance = (a: Vec3,b: Vec3) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const wrap = (angle: number) => Math.atan2(Math.sin(angle),Math.cos(angle));

export function enemyFocus() {
  let id: number | null = null;
  function point(combat: TrainingCombat) {
    const enemy = combat.enemies.find(e=>e.id === id);
    if (!enemy || combat.bailoutAt !== null) return null;
    const at = center(enemy), player = combat.player;
    const eye = shoulder.sample(player.position,player.yawRad,player.pitchRad,obstacleDistance).eye;
    const length = distance(eye,at);
    if (length > movement.focusRange || obstacleDistance({origin:eye,direction:toward(eye,at)},length) < length) return null;
    return at;
  }
  return {
    point,
    clear() { id = null; },
    toggle(combat: TrainingCombat) {
      if (id !== null) { id = null; return; }
      const p = combat.player;
      const {aim} = shoulder.sample(p.position,p.yawRad,p.pitchRad,obstacleDistance);
      let best: number = movement.focusConeCos;
      for (const enemy of combat.enemies) {
        const at = center(enemy), direction = toward(aim.origin,at), length = distance(aim.origin,at);
        const score = dot(direction,aim.direction);
        if (score <= best || length > movement.focusRange ||
            obstacleDistance({origin:aim.origin,direction},length) < length) continue;
        best = score; id = enemy.id;
      }
    },
    look(combat: TrainingCombat) {
      const at = point(combat);
      if (!at) { id = null; return null; }
      const p = combat.player;
      const eye = shoulder.sample(p.position,p.yawRad,p.pitchRad,obstacleDistance).eye;
      const aim = toward(eye,at);
      const yaw = wrap(Math.atan2(aim.x,-aim.z)-p.yawRad);
      const pitch = Math.asin(aim.y)-p.pitchRad;
      const limit = movement.focusTurnPerTick;
      const delta = (angle: number) => Math.max(-limit,Math.min(limit,angle))/movement.sensitivity;
      return {x:delta(yaw),y:-delta(pitch)};
    },
  };
}

