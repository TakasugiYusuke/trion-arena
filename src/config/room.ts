import type { Vec3 } from '../types';

export interface Building {
  readonly center: Vec3;
  readonly halfSize: Vec3;
  readonly color: number;
}

export const room = {
  halfWidth: 32,
  height: 24,
  gridSpacing: 2,
  buildings: [
    // Low jumpable rooftops flanking the central avenue (3m high, easy rooftop hops)
    { center: { x: -6.5, y: 1.5, z: 2.5 }, halfSize: { x: 2.5, y: 1.5, z: 3.5 }, color: 0x6b7c8c },
    { center: { x: 6.5, y: 1.5, z: -2.5 }, halfSize: { x: 2.5, y: 1.5, z: 3.5 }, color: 0x6b7c8c },
    // Mid-rise city blocks within Grasshopper hop distance from low roofs (5.5m high)
    { center: { x: -13.5, y: 2.75, z: -6.5 }, halfSize: { x: 3.2, y: 2.75, z: 4.0 }, color: 0x5c6e80 },
    { center: { x: 13.5, y: 2.75, z: 6.5 }, halfSize: { x: 3.2, y: 2.75, z: 4.0 }, color: 0x5c6e80 },
    { center: { x: -13, y: 3.0, z: 11 }, halfSize: { x: 3.2, y: 3.0, z: 3.2 }, color: 0x526578 },
    { center: { x: 13, y: 3.0, z: -11 }, halfSize: { x: 3.2, y: 3.0, z: 3.2 }, color: 0x526578 },
    // Tall landmark towers at far corners (8.5m high)
    { center: { x: -20, y: 4.25, z: -20 }, halfSize: { x: 3.5, y: 4.25, z: 3.5 }, color: 0x47596b },
    { center: { x: 20, y: 4.25, z: -20 }, halfSize: { x: 3.5, y: 4.25, z: 3.5 }, color: 0x47596b },
  ] satisfies readonly Building[],
  spawn: { x: 0, y: 0, z: 14 },
  shoulder: { x: 0.78, y: 1.65, z: 3.2 },
} as const;
