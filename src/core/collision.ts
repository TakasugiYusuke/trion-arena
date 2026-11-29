import { room } from '../config/room';
import type { Vec3, Ray } from '../types';

const axes = ['x', 'y', 'z'] as const;
type Axis = typeof axes[number];
const zero = { x: 0, y: 0, z: 0 };

function firstHit(origin: Vec3, delta: Vec3, half: Vec3) {
  let result: { time: number; axis: Axis; normal: number } | undefined;
  function consider(time: number, axis: Axis) {
    if (time >= -1e-10 && time <= 1 && (!result || time < result.time)) {
      result = { time: Math.max(0, time), axis, normal: -Math.sign(delta[axis]) };
    }
  }
  for (const axis of axes) {
    if (!delta[axis]) continue;
    const lower = axis === 'y' ? 0 : -room.halfWidth;
    const upper = axis === 'y' ? room.height : room.halfWidth;
    const limit = delta[axis] > 0 ? upper - half[axis] : lower + half[axis];
    consider((limit - origin[axis]) / delta[axis], axis);
  }
  for (const { center, halfSize } of room.buildings) {
    let entry = -Infinity, exit = Infinity;
    let face: Axis = 'x';
    for (const axis of axes) {
      const extent = halfSize[axis] + half[axis];
      const offset = origin[axis] - center[axis];
      if (!delta[axis]) {
        if (Math.abs(offset) >= extent - 1e-10) exit = -Infinity;
        continue;
      }
      const t1 = (-extent - offset) / delta[axis];
      const t2 = (extent - offset) / delta[axis];
      const near = Math.min(t1, t2);
      if (near > entry) { entry = near; face = axis; }
      exit = Math.min(exit, Math.max(t1, t2));
    }
    if (entry < exit) consider(entry, face);
  }
  return result;
}

export function obstacleDistance(ray: Ray, maxM: number) {
  const d = ray.direction;
  const hit = firstHit(ray.origin, { x: d.x * maxM, y: d.y * maxM, z: d.z * maxM }, zero);
  return (hit?.time ?? 1) * maxM;
}

export function slide(center: Vec3, offset: Vec3, half: Vec3) {
  const position = { ...center }, delta = { ...offset };
  const blocked = { x: false, y: false, z: false };
  let grounded = false;
  for (let face = 0; face < axes.length; face++) {
    const hit = firstHit(position, delta, half);
    const t = hit?.time ?? 1;
    for (const axis of axes) {
      position[axis] += delta[axis] * t;
      delta[axis] *= 1 - t;
    }
    if (!hit) break;
    delta[hit.axis] = 0;
    blocked[hit.axis] = true;
    if (hit.axis === 'y' && hit.normal > 0) grounded = true;
  }
  return { position, blocked, grounded };
}
