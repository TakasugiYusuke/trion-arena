import { movement as m } from '../config/movement';
import { room } from '../config/room';
import { slide } from '../core/collision';
import { TICK_HZ, type InputFrame, type PlayerState } from '../types';

type Motion = Pick<PlayerState, 'position' | 'velocity' | 'yawRad' | 'pitchRad' | 'grounded'>;

export function initialMotion(): Motion {
  return { position: room.spawn, velocity: { x: 0, y: 0, z: 0 }, yawRad: 0, pitchRad: 0, grounded: true };
}

export function look(state: Motion, input: InputFrame) {
  const yawRad = state.yawRad + input.lookDeltaX * m.sensitivity;
  const pitchRad = Math.max(-m.pitchLimit, Math.min(m.pitchLimit, state.pitchRad - input.lookDeltaY * m.sensitivity));
  return {yawRad,pitchRad};
}

export function step(state: Motion, input: InputFrame, momentum = false, speedFactor = 1): Motion {
  const {yawRad,pitchRad} = look(state,input);
  const speed = speedFactor * (input.dash ? m.dash : m.walk) / Math.max(1, Math.hypot(input.moveX, input.moveForward));
  const cos = Math.cos(yawRad), sin = Math.sin(yawRad);
  const jump = state.grounded && input.edges.some(edge => edge.action === 'jump');
  const velocity = {
    x: momentum ? state.velocity.x : speed * (cos * input.moveX + sin * input.moveForward),
    z: momentum ? state.velocity.z : speed * (sin * input.moveX - cos * input.moveForward),
    y: (jump ? m.jump : state.velocity.y) - m.gravity / TICK_HZ,
  };
  const center = { ...state.position, y: state.position.y + m.halfSize.y };
  const hit = slide(center, { x: velocity.x / TICK_HZ, y: velocity.y / TICK_HZ, z: velocity.z / TICK_HZ }, m.halfSize);
  for (const axis of ['x', 'y', 'z'] as const) if (hit.blocked[axis]) velocity[axis] = 0;
  return { position: { ...hit.position, y: hit.position.y - m.halfSize.y }, velocity, grounded: hit.grounded, yawRad, pitchRad };
}
