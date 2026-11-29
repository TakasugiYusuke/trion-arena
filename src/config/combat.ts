import type { TriggerCatalog, Loadout } from '../types';

export const catalog = {
  blades: {
    kogetsu: { cost: 5, damage: 55, rangeM: 3, cooldownTicks: 30 },
    senku: { cost: 18, damage: 85, rangeM: 14, cooldownTicks: 60 },
    scorpion: { cost: 3, damage: 24, rangeM: 1.8, cooldownTicks: 12 },
    extension: { cost: 8, damage: 32, rangeM: 4.2, cooldownTicks: 22 },
  },
  senkuSpeedMps: 48,
  shield: { startCost: 6, upkeepPerSecond: 6, damageFactor: 0, cooldownTicks: 12 },
  grasshopper: { cost: 14, cooldownTicks: 36, horizontalMps: 22, verticalMps: 3.8 },
  grasshopperAir: { horizontalMps: 13, verticalMps: 13.5 },
} satisfies Pick<TriggerCatalog, 'blades' | 'senkuSpeedMps' | 'shield' | 'grasshopper'> & {
  grasshopperAir: { horizontalMps: number; verticalMps: number };
};

export const rules = {
  maxTrion: 1000, hold: { kogetsu: 30, scorpion: 18 }, momentum: 18,
  bailout: 90, chest: 1.25, shieldOffset: 0.7, shieldRadius: 0.95,
  aimRange: 100, frontalCos: 0.5, kogetsuGuard: 0.8,
  dummy: { min: { x: -0.7, y: 0, z: 8.3 }, max: { x: 0.7, y: 2.4, z: 9 }, hp: 260 },
} as const;

export const defaultLoadout: Loadout = {
  main: [{kind:'blade', blade:'kogetsu'}, {kind:'shooter', ammo:'hound'}, {kind:'blade', blade:'scorpion'}, null],
  sub: [{kind:'shield'}, {kind:'grasshopper'}, null, null],
};
