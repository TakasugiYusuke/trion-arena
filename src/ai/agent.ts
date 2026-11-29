import { agent } from '../config/enemies';
import { footwork } from '../config/melee';
import { movement } from '../config/movement';
import { obstacleDistance, slide } from '../core/collision';
import { toward } from '../core/rays';
import { TICK_HZ, type EnemyState, type Ray, type Vec3 } from '../types';
import { waypoint } from './approach';

export interface AgentTactics {
  vy: number;
  grounded: boolean;
  leapReadyAt: number;
  shotReadyAt: number;
  shieldActive: boolean;
  shieldHp: number;
  shieldBrokenUntil: number;
  shieldReadyAt: number;
  strafeSign: 1 | -1;
  strafeFlipAt: number;
  attackKind: 'slash' | 'shot';
}

const states = new WeakMap<EnemyState, AgentTactics>();
export function agentState(enemy: EnemyState): AgentTactics {
  let state = states.get(enemy);
  if (!state) {
    state = {
      vy: 0, grounded: true, leapReadyAt: 0, shotReadyAt: 40,
      shieldActive: false, shieldHp: agent.shieldHp,
      shieldBrokenUntil: 0, shieldReadyAt: 0,
      strafeSign: 1, strafeFlipAt: 60, attackKind: 'slash',
    };
    states.set(enemy, state);
  }
  return state;
}

function moveAgent(enemy: EnemyState, dx: number, dz: number) {
  const state = agentState(enemy);
  const p = enemy.position, h = agent.halfSize;
  state.vy -= movement.gravity / TICK_HZ;
  const result = slide({ ...p, y: p.y + h.y }, { x: dx, y: state.vy / TICK_HZ, z: dz }, h);
  if (result.blocked.y) state.vy = 0;
  state.grounded = result.grounded;
  enemy.position = { x: result.position.x, y: result.position.y - h.y, z: result.position.z };
}

export function absorbAgentShield(
  enemy: EnemyState, damage: number, incomingDir: Vec3, piercing: boolean, tick: number,
): { blocked: boolean; broken: boolean } {
  const state = agentState(enemy);
  if (!state.shieldActive || tick < state.shieldBrokenUntil) return { blocked: false, broken: false };
  const horiz = Math.hypot(incomingDir.x, incomingDir.z);
  if (horiz <= 1e-6) return { blocked: false, broken: false };
  const frontDot = -(incomingDir.x * enemy.forward.x + incomingDir.z * enemy.forward.z) / horiz;
  if (frontDot < 0.35) return { blocked: false, broken: false };
  state.shieldHp -= piercing ? damage * 1.4 : damage;
  if (state.shieldHp <= 0) {
    state.shieldHp = 0;
    state.shieldActive = false;
    state.shieldBrokenUntil = tick + agent.shieldBreakTicks;
    state.shieldReadyAt = tick + agent.shieldCooldown;
    enemy.action = { kind: 'recovery', endsAt: tick + agent.shieldBreakTicks };
    return { blocked: true, broken: true };
  }
  return { blocked: true, broken: false };
}

export function advanceAgent(enemy: EnemyState, chest: Vec3, tick: number): { kind: 'slash' | 'shot'; ray: Ray } | undefined {
  const state = agentState(enemy);
  const p = enemy.position, h = agent.halfSize;
  const origin = { x: p.x, y: p.y + h.y * 1.2, z: p.z };
  const distance = Math.hypot(chest.x - p.x, chest.z - p.z);

  if (tick >= state.shieldReadyAt && state.shieldHp < agent.shieldHp && tick >= state.shieldBrokenUntil) {
    state.shieldHp = agent.shieldHp;
  }
  if (tick >= state.strafeFlipAt) {
    state.strafeSign = state.strafeSign === 1 ? -1 : 1;
    state.strafeFlipAt = tick + 45 + (tick % 35);
  }

  if (enemy.action.kind === 'windup') {
    state.shieldActive = false;
    enemy.forward = toward(origin, chest);
    moveAgent(enemy, 0, 0);
    if (tick < enemy.action.endsAt) return;
    enemy.action = { kind: 'recovery', endsAt: tick + (state.attackKind === 'slash' ? agent.recoveryTicks : 20) };
    const contact = { x: enemy.position.x, y: enemy.position.y + h.y * 1.2, z: enemy.position.z };
    return { kind: state.attackKind, ray: { origin: contact, direction: toward(contact, chest) } };
  }

  if (enemy.action.kind === 'recovery') {
    state.shieldActive = false;
    moveAgent(enemy, 0, 0);
    if (tick >= enemy.action.endsAt) enemy.action = { kind: 'approach' };
    return;
  }

  if (distance > agent.detectM) { enemy.action = { kind: 'search' }; state.shieldActive = false; return; }
  if (enemy.action.kind === 'search') { enemy.action = { kind: 'approach' }; return; }

  const ray = { origin, direction: toward(origin, chest) };
  const length = Math.hypot(distance, chest.y - origin.y);
  const visible = obstacleDistance(ray, length) >= length;
  const dir = toward(p, { ...chest, y: p.y });
  enemy.forward = dir;

  // Raise frontal shield when approaching in line of sight and shield is available
  state.shieldActive = visible && distance < 24 && tick >= state.shieldBrokenUntil && state.shieldHp > 0;

  // Grasshopper vertical leap to pursue rooftop player
  if (!state.grounded) {
    moveAgent(enemy, dir.x * footwork.leapHorizMps / TICK_HZ, dir.z * footwork.leapHorizMps / TICK_HZ);
    return;
  }
  if (chest.y - p.y > footwork.leapMinHeightDiff && distance < footwork.leapMaxDist && tick >= state.leapReadyAt) {
    state.vy = footwork.leapVy;
    state.grounded = false;
    state.leapReadyAt = tick + footwork.leapCooldown;
    moveAgent(enemy, dir.x * footwork.leapHorizMps / TICK_HZ, dir.z * footwork.leapHorizMps / TICK_HZ);
    return;
  }

  const sameLevel = Math.abs(chest.y - origin.y) <= 2.4;
  if (distance <= agent.attackM && visible && sameLevel) {
    state.attackKind = 'slash';
    state.shieldActive = false;
    enemy.action = { kind: 'windup', aimPoint: chest, endsAt: tick + agent.windupTicks };
    return;
  }
  if (distance >= 6.5 && distance <= 22 && visible && tick >= state.shotReadyAt) {
    state.attackKind = 'shot';
    state.shotReadyAt = tick + 68;
    state.shieldActive = false;
    enemy.action = { kind: 'windup', aimPoint: chest, endsAt: tick + 14 };
    return;
  }

  // Approach with slight strafing when visible, or navigate around buildings
  const next = waypoint(p, chest, 'agent');
  const dx = next.x - p.x, dz = next.z - p.z;
  const travel = Math.hypot(dx, dz);
  if (!travel) { moveAgent(enemy, 0, 0); return; }
  const stepDist = agent.moveMps / TICK_HZ;
  let mx = (dx / travel) * Math.min(stepDist, travel);
  let mz = (dz / travel) * Math.min(stepDist, travel);
  if (visible && distance < 14 && distance > agent.attackM) {
    const strafe = (agent.moveMps * 0.42) / TICK_HZ * state.strafeSign;
    mx += dir.z * strafe;
    mz -= dir.x * strafe;
  }
  moveAgent(enemy, mx, mz);
}
