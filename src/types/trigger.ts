import type { EntityId, Tick, Vec3 } from './game';

export const AMMO = ['asteroid', 'hound', 'meteora'] as const;
export type Ammo = typeof AMMO[number];
export const SPLITS = [1, 2, 4, 8, 16] as const;
export type Split = typeof SPLITS[number];
export type Allocation = 'power' | 'balanced' | 'speed';
export type Blade = 'kogetsu' | 'scorpion';
export type Gun = 'rifle' | 'handgun';
export type MainTrigger =
  | { kind: 'blade'; blade: Blade }
  | { kind: 'shooter'; ammo: Ammo }
  | { kind: 'gunner'; gun: Gun; ammo: Ammo };
export type SubTrigger = { kind: 'shield' } | { kind: 'grasshopper' };
export type Rack<T> = readonly [T | null, T | null, T | null, T | null];
export interface Loadout { readonly main: Rack<MainTrigger>; readonly sub: Rack<SubTrigger> }
export type MainAction =
  | { kind: 'idle' }
  | { kind: 'bladeHeld'; blade: Blade; since: Tick; specialUsed: boolean }
  | { kind: 'cube'; ammo: Ammo; split: Split; allocation: Allocation }
  | { kind: 'firing'; gun: Gun; ammo: Ammo; nextShot: Tick };
export type ShieldMode = 'normal' | 'focused';
export type SubAction = { kind: 'idle' } | { kind: 'shield'; mode: 'normal' };
/** 期限は手単位。装備変更で短縮しない。 */
export interface TriggerState {
  main: MainAction;
  sub: SubAction;
  mainReadyAt: Tick;
  subReadyAt: Tick;
}
export interface AttackSpec {
  readonly cost: number;
  readonly damage: number;
  readonly cooldownTicks: number;
  readonly rangeM: number;
}
export interface RoundSpec extends AttackSpec { readonly speedMps: number }
export interface TriggerCatalog {
  blades: Readonly<Record<Blade | 'senku' | 'extension', AttackSpec>>;
  senkuSpeedMps: number;
  shooter: Readonly<Record<Ammo, RoundSpec>>;
  guns: Readonly<Record<Gun, Readonly<Record<Ammo, RoundSpec>>>>;
  houndTurnRadPerSec: number;
  meteoraRadiusM: number;
  shield: { startCost: number; upkeepPerSecond: number; damageFactor: number; cooldownTicks: number };
  grasshopper: { cost: number; cooldownTicks: number; horizontalMps: number; verticalMps: number };
}
export type ProjectileEffect =
  | { kind: 'straight' }
  | { kind: 'homing'; target: EntityId | null; turnRadPerSec: number }
  | { kind: 'explosive'; radiusM: number };
export interface ProjectileState {
  id: EntityId;
  owner: EntityId;
  faction: 'player' | 'enemy';
  position: Vec3;
  direction: Vec3;
  remainingM: number;
  speedMps: number;
  damage: number;
  effect: ProjectileEffect;
}
