export const feel = {
  hitStop: { light: 3, heavy: 6, guardBreak: 8 },
  shake: {
    light: 0.045, heavy: 0.12, blast: 0.13, guardBreak: 0.15,
    hurt: 0.1, block: 0.055, durationTicks: 14,
  },
  knockback: {
    kogetsu: 9.5, senku: 19, scorpion: 5.5, extension: 12,
    asteroid: 3.5, hound: 3.0, meteora: 16, guardBreak: 15,
    decayPerTick: 0.82, minSpeed: 0.15,
  },
  squash: {
    hitDuration: 12, hitScaleXZ: 1.28, hitScaleY: 0.7, flashTicks: 5,
    jumpStretchY: 1.18, jumpSquashXZ: 0.88,
    landSquashY: 0.8, landStretchXZ: 1.14,
    bodyDuration: 10,
  },
  popup: { durationTicks: 38, risePx: 54 },
} as const;

export const easeOutCubic = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
export const easeOutBack = (t: number) => {
  const c1 = 1.70158, c3 = c1 + 1;
  const x = Math.min(1, Math.max(0, t)) - 1;
  return 1 + c3 * x ** 3 + c1 * x ** 2;
};
