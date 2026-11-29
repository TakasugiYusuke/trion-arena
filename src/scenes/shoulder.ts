import { room } from '../config/room';
import { movement } from '../config/movement';
import type { CameraController } from '../types';

export const shoulder: CameraController = {
  sample(focus, yaw, pitch, obstacleDistance) {
    const sin = Math.sin(yaw), cos = Math.cos(yaw);
    const direction = { x: sin * Math.cos(pitch), y: Math.sin(pitch), z: -cos * Math.cos(pitch) };
    const origin = { ...focus, y: focus.y + room.shoulder.y };
    const dx = cos * room.shoulder.x - sin * room.shoulder.z;
    const dz = sin * room.shoulder.x + cos * room.shoulder.z;
    const length = Math.hypot(dx, dz);
    const hit = obstacleDistance({ origin, direction: { x: dx / length, y: 0, z: dz / length } }, length);
    const scale = hit < length ? Math.max(0, hit - movement.cameraClearance) / length : 1;
    const eye = { x: origin.x + dx * scale, y: origin.y, z: origin.z + dz * scale };
    return { eye, aim: { origin: eye, direction } };
  },
};
