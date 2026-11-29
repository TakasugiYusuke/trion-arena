export const swordTiming = {
  windup: 4, sweep: 3, contact: 6, recovery: 12, trailFade: 5,
  stop: 4, impact: 2, shakeM: 0.032, feedbackTicks: 36, contactColor: 0xffcf68, contactSize: 0.35,
  samples: 14, trailColor: 0x36edff, trailOpacity: 0.85,
  senkuWindup: 16, senkuLungeTicks: 6, senkuLungeMps: 14, senkuSlowFactor: 0.35,
  senkuWidthM: 1.15, senkuArcTicks: 14, sparkTicks: 22, scorpionSlashTicks: 10,
  // Local yaw and elevation, radians. The blade points down local -Z.
  rest: [-0.52, 0.48], raised: [-1.68, 1.06], contactPose: [0.18, 0.03], finish: [1.36, -0.38],
} as const;

export const footwork = {
  watchM: 6, watchTicks: 10, strafeMps: 3.1, backTicks: 12, backMps: 7.2,
  chargeM: 5.2, chargeLungeM: 9.5, rageSpeed: 1.15, rageWatch: 5, rageRecovery: 84, ragePokeRecovery: 18, weaveTicks: 22,
  chargeWindup: 42, chargeTravel: 3, chargeLockTicks: 6, chargeStopM: 1.15, chargeWidthM: 0.55,
  chargeRecovery: 60, chargeDamage: 48, recoilRad: 0.38,
  leapVy: 14.5, leapHorizMps: 10.5, leapCooldown: 90, leapMinHeightDiff: 2.2, leapMaxDist: 16,
} as const;
