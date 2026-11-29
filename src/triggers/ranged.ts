import { shooting, shotRules } from '../config/shooting';
import { spend } from '../entities/trainee';
import { SPLITS, type Ammo, type PlayerState, type RoundSpec, type InputEdge } from '../types';

export interface Volley { ammo: Ammo; spec: RoundSpec; count: number }
export function adjustCube(p: PlayerState, wheel: Extract<InputEdge,{action:'wheel'}>) {
  const cube = p.triggers.main;
  if (cube.kind !== 'cube') return;
  const allocations = ['power','balanced','speed'] as const;
  function shift<T>(options: readonly T[], value: T) {
    return options[Math.max(0,Math.min(options.length-1,options.indexOf(value)+wheel.steps))]!;
  }
  if (wheel.allocation) cube.allocation = shift(allocations,cube.allocation);
  else cube.split = shift(SPLITS,cube.split);
}
export function ranged(p: PlayerState, tick: number, action: 'press'|'release'|'hold'): Volley | undefined {
  const item = p.loadout.main[p.mainSlot], t = p.triggers;
  if (item?.kind === 'shooter') {
    if (action !== 'press' || tick < t.mainReadyAt) return;
    const spec = shooting.shooter[item.ammo];
    if (t.main.kind === 'idle') {
      if (spend(p,spec.cost)) t.main = {kind:'cube',ammo:item.ammo,split:1,allocation:'balanced'};
    } else if (t.main.kind === 'cube') {
      const {split,allocation} = t.main;
      const ratio = shotRules.allocations[allocation];
      t.main = {kind:'idle'}; t.mainReadyAt = tick+spec.cooldownTicks;
      return {ammo:item.ammo,count:split,spec:{...spec,damage:spec.damage*ratio.damage/split,speedMps:spec.speedMps*ratio.speed}};
    }
    return;
  }
  if (item?.kind !== 'gunner') return;
  if (action === 'release') { t.main = {kind:'idle'}; return; }
  if (tick < t.mainReadyAt || (action === 'hold' && t.main.kind !== 'firing')) return;
  if (item.gun === 'rifle' && t.sub.kind === 'shield') return;
  const spec = shooting.guns[item.gun][item.ammo];
  if (!spend(p,spec.cost)) { t.main = {kind:'idle'}; return; }
  t.mainReadyAt = tick+spec.cooldownTicks;
  t.main = {kind:'firing',gun:item.gun,ammo:item.ammo,nextShot:t.mainReadyAt};
  return {ammo:item.ammo,spec,count:1};
}
