import type { EntityId, MainIndex, SubIndex, Tick, Vec3 } from './game';
import type { Loadout, TriggerState } from './trigger';

export type Limb = 'leftArm' | 'rightArm' | 'leftLeg' | 'rightLeg';
export interface StatusEffect { kind: 'trionLeak'; drainPerSecond: number }
export interface PlayerState {
  id: EntityId;
  position: Vec3;
  velocity: Vec3;
  grounded: boolean;
  /** このtickまで（終端を含まない）パネルの水平速度を保持する。 */
  panelMomentumUntil: Tick;
  yawRad: number;
  pitchRad: number;
  trion: number;
  readonly maxTrion: number;
  loadout: Loadout;
  mainSlot: MainIndex;
  subSlot: SubIndex;
  triggers: TriggerState;
  statusEffects: readonly StatusEffect[];
  /** true = 健在 */
  limbFlags: Readonly<Record<Limb, boolean>>;
}
