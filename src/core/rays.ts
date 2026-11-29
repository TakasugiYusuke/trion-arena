import type { Aabb, Ray, Vec3 } from '../types';

export function along(ray: Ray, distance: number): Vec3 {
  return { x: ray.origin.x + distance * ray.direction.x, y: ray.origin.y + distance * ray.direction.y, z: ray.origin.z + distance * ray.direction.z };
}
export function toward(from: Vec3, to: Vec3): Vec3 {
  const x = to.x-from.x, y = to.y-from.y, z = to.z-from.z;
  const length = Math.hypot(x,y,z) || 1;
  return { x:x/length, y:y/length, z:z/length };
}
export function dot(a: Vec3, b: Vec3) { return a.x*b.x + a.y*b.y + a.z*b.z; }
export function boxDistance(ray: Ray, box: Aabb) {
  let near = 0, far = Infinity;
  for (const axis of ['x','y','z'] as const) {
    const origin = ray.origin[axis], speed = ray.direction[axis];
    if (speed === 0) {
      if (origin < box.min[axis] || origin > box.max[axis]) return Infinity;
      continue;
    }
    const a = (box.min[axis]-origin)/speed, b = (box.max[axis]-origin)/speed;
    near = Math.max(near,Math.min(a,b)); far = Math.min(far,Math.max(a,b));
    if (near > far) return Infinity;
  }
  return near;
}
