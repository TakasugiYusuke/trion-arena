export const movement = {
  walk: 5, dash: 8, jump: 7, gravity: 20,
  halfSize: { x: 0.35, y: 0.9, z: 0.35 },
  sensitivity: 0.002, verticalLookFactor: 0.65, pitchLimit: 80 * Math.PI / 180,
  focusRange: 18, focusConeCos: 0.8, focusTurnPerTick: 0.08,
  cameraClearance: 0.1, maxFrameSeconds: 0.1, countdownSeconds: 3,
} as const;
