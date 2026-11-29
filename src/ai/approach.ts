import { room } from '../config/room';
import { enemies, cornerClearance } from '../config/enemies';
import type { EnemyKind, Vec3 } from '../types';

function navigation(species: EnemyKind) {
  const rectangles = room.buildings.map(({ center, halfSize }) => {
    const x = halfSize.x + enemies[species].halfSize.x + cornerClearance;
    const z = halfSize.z + enemies[species].halfSize.z + cornerClearance;
    return {min:{x:center.x-x,z:center.z-z},max:{x:center.x+x,z:center.z+z}};
  });
  const corners = rectangles.flatMap(r=>[r.min.x,r.max.x].flatMap(x=>[r.min.z,r.max.z].map(z=>({x,y:0,z}))))
    .sort((a,b)=>a.x-b.x || a.z-b.z);

  return {rectangles,corners};
}
const routes = {marmod:navigation('marmod'),bamster:navigation('bamster'),agent:navigation('agent')};
function clear(a: Vec3,b: Vec3,rectangles: ReturnType<typeof navigation>['rectangles']) {
  return rectangles.every(r=>{
    let enter = 0, exit = 1;
    for (const axis of ['x','z'] as const) {
      const delta = b[axis]-a[axis];
      if (!delta) {
        if (a[axis] <= r.min[axis] || a[axis] >= r.max[axis]) return true;
        continue;
      }
      const low = (r.min[axis]-a[axis])/delta, high = (r.max[axis]-a[axis])/delta;
      enter = Math.max(enter,Math.min(low,high));
      exit = Math.min(exit,Math.max(low,high));
    }
    return exit-enter <= 1e-9;
  });
}
export function waypoint(start: Vec3, goal: Vec3, species: EnemyKind): Vec3 {
  const {rectangles,corners} = routes[species];
  if (clear(start,goal,rectangles)) return goal;
  const points = [start,...corners.filter(c=>Math.hypot(c.x-start.x,c.z-start.z)>1e-8),goal];
  const cost = points.map(()=>Infinity), first = points.map(()=>0), visited = new Set<number>();
  cost[0] = 0;
  while (visited.size < points.length) {
    let i = -1;
    for (let k=0;k<points.length;k++)
      if (!visited.has(k) && Number.isFinite(cost[k]) && (i<0 || cost[k]! < cost[i]!)) i=k;
    if (i<0) break;
    if (i===points.length-1) return points[first[i]!]!;
    visited.add(i);
    for (let j=1;j<points.length;j++) {
      if (visited.has(j)) continue;
      const a = points[i]!, b = points[j]!;
      if (!clear(a,b,rectangles)) continue;
      const total = cost[i]!+Math.hypot(a.x-b.x,a.z-b.z), next = i===0 ? j : first[i]!;
      if (total < cost[j]!-1e-9 || (Math.abs(total-cost[j]!)<1e-9 && next<first[j]!)) {
        cost[j]=total; first[j]=next;
      }
    }
  }
  return goal;
}
