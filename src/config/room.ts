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
    // Low jumpable rooftops flanking the central avenue
    { center: { x: -7.5, y: 1.5, z: 2 }, halfSize: { x: 2.5, y: 1.5, z: 3.5 }, color: 0x6b7c8c },
    { center: { x: 7.5, y: 1.5, z: -2 }, halfSize: { x: 2.5, y: 1.5, z: 3.5 }, color: 0x6b7c8c },
    // Mid-rise city blocks creating alleys and high ground
    { center: { x: -15, y: 2.75, z: -8 }, halfSize: { x: 3.5, y: 2.75, z: 4.5 }, color: 0x5c6e80 },
    { center: { x: 15, y: 2.75, z: 8 }, halfSize: { x: 3.5, y: 2.75, z: 4.5 }, color: 0x5c6e80 },
    { center: { x: -14, y: 3.25, z: 12 }, halfSize: { x: 3.5, y: 3.25, z: 3.5 }, color: 0x526578 },
    { center: { x: 14, y: 3.25, z: -12 }, halfSize: { x: 3.5, y: 3.25, z: 3.5 }, color: 0x526578 },
    // Tall landmark towers at far corners
    { center: { x: -20, y: 4.5, z: -20 }, halfSize: { x: 3.5, y: 4.5, z: 3.5 }, color: 0x47596b },
    { center: { x: 20, y: 4.5, z: -20 }, halfSize: { x: 3.5, y: 4.5, z: 3.5 }, color: 0x47596b },
  ] satisfies readonly Building[],
  spawn: { x: 0, y: 0, z: 14 },
  shoulder: { x: 0.78, y: 1.65, z: 3.2 },
} as const;
