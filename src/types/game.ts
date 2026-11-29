/** 座標は m、速度は m/s、時刻は固定更新の tick 番号。 */
export interface Vec3 { readonly x: number; readonly y: number; readonly z: number }
export interface Ray { readonly origin: Vec3; readonly direction: Vec3 }
export interface Aabb { readonly min: Vec3; readonly max: Vec3 }
export interface Sphere { readonly center: Vec3; readonly radius: number }
export type EntityId = number;
export type Tick = number;
export const TICK_HZ = 60 as const;
export type MatchState =
  | { phase: 'ready' | 'victory' | 'defeat' }
  | { phase: 'countdown' | 'bailout'; endsAt: Tick }
  | { phase: 'combat' };
/** Pause is an overlay. Frozen ticks preserve all phase deadlines. */
export interface SessionState { readonly match: MatchState; readonly paused: boolean; readonly tick: Tick }
export type Hand = 'main' | 'sub';
export type MainIndex = 0 | 1 | 2;
export type SubIndex = 0 | 1;
export type InputEdge =
  | { action: 'press' | 'release'; hand: Hand }
  | { action: 'selectMain'; slot: MainIndex }
  | { action: 'selectSub'; slot: SubIndex }
  | { action: 'wheel'; steps: number; allocation: boolean }
  | { action: 'jump' | 'senku' | 'grasshopper' };
export interface InputFrame {
  readonly edges: readonly InputEdge[];
  readonly moveX: number;
  readonly moveForward: number;
  readonly dash: boolean;
  readonly lookDeltaX: number;
  readonly lookDeltaY: number;
}
export interface CameraPose { readonly eye: Vec3; readonly aim: Ray }
export interface CameraController {
  sample(focus: Vec3, yawRad: number, pitchRad: number, obstacleDistance: (ray: Ray, maxM: number) => number): CameraPose;
}
export interface GameEventMap {
  phaseChanged: MatchState;
  trionChanged: { before: number; after: number };
  hit: { source: EntityId; target: EntityId; point: Vec3; shielded: boolean };
  enemyDefeated: { enemy: EntityId };
  effect: { kind: 'cube' | 'volley' | 'slash' | 'explosion' | 'panel' | 'bailout'; at: Vec3; direction: Vec3 };
}
export interface EventBus {
  publish<K extends keyof GameEventMap>(key: K, event: GameEventMap[K]): void;
  subscribe<K extends keyof GameEventMap>(key: K, listener: (event: GameEventMap[K]) => void): () => void;
}
