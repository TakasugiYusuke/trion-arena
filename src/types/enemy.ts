import type { EntityId, Tick, Vec3 } from './game';
export const ENEMIES = ['marmod', 'bamster', 'agent'] as const;
export type EnemyKind = typeof ENEMIES[number];
export type EnemyAction =
  | { kind: 'search' | 'approach' }
  | { kind: 'windup'; aimPoint: Vec3; endsAt: Tick }
  | { kind: 'attack'; aimPoint: Vec3 }
  | { kind: 'recovery'; endsAt: Tick };
export interface EnemyState {
  id: EntityId;
  species: EnemyKind;
  hp: number;
  position: Vec3;
  forward: Vec3;
  action: EnemyAction;
}
export interface EnemySpec {
  hp: number;
  halfSize: Vec3;
  moveMps: number;
  detectM: number;
  attackM: number;
  damage: number;
  windupTicks: number;
  recoveryTicks: number;
}
export interface AgentSpec extends EnemySpec {
  shotSpeedMps: number;
  shotRangeM: number;
  shotDamage: number;
  shieldHp: number;
  shieldCooldown: number;
  shieldBreakTicks: number;
}
export type EnemyCatalog = {
  marmod: EnemySpec;
  bamster: EnemySpec & { shotSpeedMps: number; shotRangeM: number };
  agent: AgentSpec;
};
