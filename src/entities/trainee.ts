import { defaultLoadout, rules } from '../config/combat';
import { initialMotion } from './motion';
import type { PlayerState, Loadout } from '../types';

export function trainee(loadout: Loadout = defaultLoadout): PlayerState {
  return { ...initialMotion(), id: 1, panelMomentumUntil: 0, trion: rules.maxTrion, maxTrion: rules.maxTrion,
    loadout, mainSlot: 0, subSlot: 0, triggers: { main: {kind:'idle'}, sub:{kind:'idle'}, mainReadyAt:0, subReadyAt:0 },
    statusEffects: [], limbFlags: { leftArm:true, rightArm:true, leftLeg:true, rightLeg:true } };
}
export function spend(p: PlayerState, cost: number) {
  if (p.trion < cost) return false;
  p.trion -= cost;
  return true;
}
