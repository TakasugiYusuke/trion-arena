import type { Ammo, RoundSpec, TriggerCatalog } from '../types';

function round(cost: number, cooldownTicks: number, damage: number, speedMps: number, rangeM: number): RoundSpec {
  return { cost, cooldownTicks, damage, speedMps, rangeM };
}
const shooter = {
  asteroid: round(16,24,64,30,30),
  hound: round(20,30,52,24,25),
  meteora: round(24,42,72,20,20),
};
function gun(ammo: Ammo, cost: number, cd: number, damage: number, speed: number) {
  return round(cost,cd,damage,speed,shooter[ammo].rangeM * 1.2);
}
export const shooting = {
  shooter, guns: {
    rifle: { asteroid: gun('asteroid',4,6,16,42), hound: gun('hound',5,8,14,34), meteora: gun('meteora',7,12,20,28) },
    handgun: { asteroid: gun('asteroid',3,10,15,36), hound: gun('hound',4,12,13,30), meteora: gun('meteora',6,16,18,25) },
  },
  houndTurnRadPerSec: Math.PI * 0.85, meteoraRadiusM: 2.8,
} satisfies Pick<TriggerCatalog,'guns'|'shooter'|'houndTurnRadPerSec'|'meteoraRadiusM'>;

export const shotRules = {
  cone: 2*Math.PI/180, splitConeMax: 10*Math.PI/180, houndSplitConeMax: 24*Math.PI/180,
  salvoStepTicks: 2, blastTicks: 24,
  lockCos: Math.cos(8*Math.PI/180), blastOffset: 0.001,
  cubeLeft: 0.85, cubeOffset: 0.6, rifleMove: 0.7,
  allocations: { power:{damage:1.25,speed:0.75}, balanced:{damage:1,speed:1}, speed:{damage:0.75,speed:1.25} },
};
