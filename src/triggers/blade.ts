import { catalog, rules } from '../config/combat';
import { spend } from '../entities/trainee';
import type { PlayerState } from '../types';

export type Strike = keyof typeof catalog.blades;
export function blade(p: PlayerState, tick: number, action: 'press'|'release'|'hold'|'senku'): Strike | undefined {
  const t = p.triggers, item = p.loadout.main[p.mainSlot];
  if (action === 'release') { t.main = {kind:'idle'}; return; }
  if (item?.kind !== 'blade' || tick < t.mainReadyAt) return;
  if (action === 'senku') {
    if (item.blade !== 'kogetsu' || !spend(p,catalog.blades.senku.cost)) return;
    t.mainReadyAt = tick+catalog.blades.senku.cooldownTicks;
    return 'senku';
  }
  let strike: Strike = item.blade;
  if (action === 'hold') {
    if (item.blade !== 'scorpion' || t.main.kind !== 'bladeHeld' || t.main.specialUsed || tick-t.main.since < rules.hold[item.blade]) return;
    t.main.specialUsed = true;
    strike = 'extension';
  } else if (t.main.kind !== 'idle') return;
  const spec = catalog.blades[strike];
  if (!spend(p,spec.cost)) return;
  if (action === 'press') t.main = {kind:'bladeHeld',blade:item.blade,since:tick,specialUsed:false};
  t.mainReadyAt = tick + spec.cooldownTicks;
  return strike;
}
