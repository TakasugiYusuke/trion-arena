import type { TriggerCatalog, Loadout } from '../types';

export const catalog = {
  blades: {
    kogetsu: { cost: 5, damage: 55, rangeM: 3, cooldownTicks: 30 },
    senku: { cost: 18, damage: 70, rangeM: 14, cooldownTicks: 42 },
    scorpion: { cost: 3, damage: 24, rangeM: 1.8, cooldownTicks: 12 },
    extension: { cost: 8, damage: 32, rangeM: 4.2, cooldownTicks: 22 },
  },
  senkuSpeedMps: 48,
  shield: { startCost: 6, upkeepPerSecond: 6, damageFactor: 0.35, cooldownTicks: 12 },
  grasshopper: { cost: 14, cooldownTicks: 48, horizontalMps: 12, verticalMps: 9 },
} satisfies Pick<TriggerCatalog, 'blades' | 'senkuSpeedMps' | 'shield' | 'grasshopper'>;

export const rules = {
  maxTrion: 1000, hold: { kogetsu: 30, scorpion: 18 }, momentum: 12,
  bailout: 90, chest: 1.25, shieldOffset: 0.7, shieldRadius: 0.95,
  aimRange: 100, frontalCos: 0.5, kogetsuGuard: 0.8,
  dummy: { min: { x: -0.7, y: 0, z: 8.3 }, max: { x: 0.7, y: 2.4, z: 9 }, hp: 260 },
} as const;

export const defaultLoadout: Loadout = {
  main: [{kind:'blade', blade:'kogetsu'}, {kind:'shooter', ammo:'asteroid'}, {kind:'gunner', gun:'rifle', ammo:'asteroid'}, null],
  sub: [{kind:'shield'}, {kind:'grasshopper'}, null, null],
};
