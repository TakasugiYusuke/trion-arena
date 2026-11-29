import type { Vec3 } from '../types';

export const room = {
  halfWidth: 24,
  height: 10,
  gridSpacing: 1,
  coverHalfSize: { x: 2, y: 1.5, z: 3 },
  covers: [{ x: -6, y: 1.5, z: 0 }, { x: 6, y: 1.5, z: 0 }] satisfies Vec3[],
  spawn: { x: 0, y: 0, z: 12 },
  shoulder: { x: 0.78, y: 1.65, z: 3.2 },
} as const;
