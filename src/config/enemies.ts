import type { EnemySpec, EnemyCatalog } from '../types';

export const marmod = {
  hp:660, halfSize:{x:0.55,y:0.65,z:0.8}, moveMps:9.0, detectM:70, attackM:2.2,
  damage:32, windupTicks:15, recoveryTicks:36,
} satisfies EnemySpec;
export const bamster = {
  hp:260, halfSize:{x:1.4,y:1.6,z:1.6}, moveMps:1.8, detectM:70, attackM:18,
  damage:48, windupTicks:48, recoveryTicks:96, shotSpeedMps:15, shotRangeM:32,
} satisfies EnemyCatalog['bamster'];
export const agent = {
  hp:420, halfSize:{x:0.38,y:0.9,z:0.38}, moveMps:8.6, detectM:70, attackM:3.1,
  damage:55, windupTicks:16, recoveryTicks:34,
  shotSpeedMps:30, shotRangeM:28, shotDamage:22,
  shieldHp:90, shieldCooldown:150, shieldBreakTicks:90,
} satisfies EnemyCatalog['agent'];
export const enemies = {marmod,bamster,agent} satisfies EnemyCatalog;
export const bossSpawn = {x:0,y:0,z:-20};
export const slashRange = 2.6;
export const agentSlashRange = 3.2;
export const cornerClearance = 0.05;
export const hitNoticeTicks = 18;
export const frontArmor = { cos: 0.45, factor: 0.35 } as const;

export const flank = { minDistance: 5, lateralRatio: 0.45 } as const;
