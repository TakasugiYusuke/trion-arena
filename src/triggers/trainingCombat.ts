import { swordTiming, footwork } from '../config/melee';
import { tactics } from '../ai/marmod';
import { catalog, rules } from '../config/combat';
import { obstacleDistance } from '../core/collision';
import { along, toward, boxDistance } from '../core/rays';
import { step, look } from '../entities/motion';
import { trainee } from '../entities/trainee';
import { blade, type Strike } from './blade';
import { chestRay, support, launchPanel, releaseShield, receiveHit } from './support';
import { TICK_HZ, type InputFrame, type Loadout, type Vec3, type Ray, type GameEventMap, type EnemyKind, type EnemyState, type CameraController } from '../types';

import { Projectiles } from '../entities/projectiles';
import { ranged, adjustCube, type Volley } from './ranged';
import { shotRules } from '../config/shooting';
import { bossSpawn, enemies, bamster, marmod, slashRange, hitNoticeTicks, frontArmor } from '../config/enemies';
import { advanceEnemy, bounds } from '../ai/enemy';

export interface BlastEvent { point: Vec3; radiusM: number; tick: number }
export interface SparkBurst { id: number; point: Vec3; tick: number; count: number; color: number }
export interface SenkuArc { origin: Vec3; direction: Vec3; length: number; tick: number }
export interface ScorpionSlash { origin: Vec3; direction: Vec3; length: number; extended: boolean; tick: number }
export interface ImpactInfo { tick: number; heavy: boolean; stop: boolean; point: Vec3; damage: number; label: string }

export class TrainingCombat {
  player;
  tick = 0;
  senkuChargeAt = -Infinity;
  senkuAt = -Infinity;
  swingAt = -Infinity;
  shotAt = -Infinity;
  rangedHitAt = -Infinity;
  armoredAt = -Infinity;
  impact: ImpactInfo | null = null;
  defeatedAtImpact: EnemyState[] = [];
  blasts: BlastEvent[] = [];
  sparks: SparkBurst[] = [];
  senkuArc: SenkuArc | null = null;
  scorpionSlash: ScorpionSlash | null = null;
  private nextSparkId = 1;
  private senkuReleaseAt: number | null = null;
  private pendingBlade: 'kogetsu' = 'kogetsu';
  private panelReadyAt = 0;
  private cutAt: number | null = null;
  panelOrigin: Vec3 | null = null;
  enemies: EnemyState[];
  blockedAt = -Infinity;
  shells: {ray: Ray; remaining: number}[] = [];

  outcome: 'victory' | 'defeat' | null = null;
  hitNoticeUntil = 0;
  readonly projectiles = new Projectiles();
  bailoutAt: number | null = null;
  constructor(loadout?: Loadout, species: EnemyKind = 'marmod',
    private readonly onDefeat?: (event: GameEventMap['enemyDefeated']) => void) {
    this.player = trainee(loadout);
    this.enemies = [{id:2,species,hp:enemies[species].hp,position:bossSpawn,
      forward:{x:0,y:0,z:1},action:{kind:'search'}}];
  }
  get senkuCharging() { return this.senkuReleaseAt !== null; }
  private emitSparks(point: Vec3, count: number, color: number) {
    this.sparks.push({ id: this.nextSparkId++, point, tick: this.tick, count, color });
  }
  private applyDamage(enemy: EnemyState, baseDamage: number, incomingDir: Vec3, piercing: boolean) {
    let damage = baseDamage;
    if (enemy.species === 'marmod' && !piercing && enemy.action.kind !== 'recovery') {
      const horiz = Math.hypot(incomingDir.x, incomingDir.z);
      if (horiz > 1e-6) {
        const frontDot = -(incomingDir.x * enemy.forward.x + incomingDir.z * enemy.forward.z) / horiz;
        if (frontDot >= frontArmor.cos) {
          damage = Math.max(1, Math.round(baseDamage * frontArmor.factor));
          this.armoredAt = this.tick;
        }
      }
    }
    enemy.hp = Math.max(0, enemy.hp - damage);
    return damage;
  }
  cancel() {
    this.player.triggers.main = {kind:'idle'};
    this.senkuReleaseAt = null;
    this.cutAt = null;
    releaseShield(this.player,this.tick);
  }
  update(input: InputFrame, camera: CameraController) {
    if (this.outcome) return;
    this.tick++;
    this.defeatedAtImpact = [];
    this.blasts = this.blasts.filter(b => this.tick - b.tick < shotRules.blastTicks);
    this.sparks = this.sparks.filter(s => this.tick - s.tick < swordTiming.sparkTicks);
    if (this.senkuArc && this.tick - this.senkuArc.tick >= swordTiming.senkuArcTicks) this.senkuArc = null;
    if (this.scorpionSlash && this.tick - this.scorpionSlash.tick >= swordTiming.scorpionSlashTicks) this.scorpionSlash = null;
    if (this.bailoutAt !== null) {
      if (this.tick-this.bailoutAt >= rules.bailout) this.outcome = 'defeat';
      return;
    }
    const p = this.player, tick = this.tick;
    Object.assign(p,look(p,input));
    const strikes: Strike[] = [];
    const volleys: Volley[] = [];
    for (const edge of input.edges) {
      if (edge.action === 'selectMain' && p.loadout.main[edge.slot] && p.mainSlot !== edge.slot) {
        p.triggers.main = {kind:'idle'};
        this.cutAt = null;
        this.senkuReleaseAt = null;
        p.mainSlot = edge.slot;
      }
      if (edge.action === 'selectSub' && p.loadout.sub[edge.slot] && p.subSlot !== edge.slot) {
        releaseShield(p,tick); p.subSlot = edge.slot;
      }
    }
    for (const edge of input.edges) {
      if (!p.trion) break;
      if (edge.action === 'press' && edge.hand === 'sub') support(p,tick);
      if (edge.action === 'grasshopper' && tick >= this.panelReadyAt && launchPanel(p,tick,input)) {
        this.panelReadyAt = tick+catalog.grasshopper.cooldownTicks;
      }
      if (edge.action === 'release' && edge.hand === 'sub') releaseShield(p,tick);
    }
    for (const edge of input.edges) {
      if (!p.trion) break;
      if (edge.action === 'senku' && this.senkuReleaseAt === null && blade(p,tick,'senku')) {
        this.senkuChargeAt = tick;
        this.senkuReleaseAt = tick + swordTiming.senkuWindup;
        this.emitSparks(along(chestRay(p), 0.7), 16, 0xffe27a);
      }
      if (edge.action === 'wheel') adjustCube(p,edge);
      if ((edge.action === 'press' || edge.action === 'release') && edge.hand === 'main') {
        if (this.senkuReleaseAt !== null) continue;
        if (p.loadout.main[p.mainSlot]?.kind === 'blade') {
          const attack = blade(p,tick,edge.action);
          if (attack === 'kogetsu') {
            this.swingAt = tick;
            this.pendingBlade = 'kogetsu';
            this.cutAt = tick+swordTiming.contact;
          } else if (attack) {
            this.swingAt = tick;
            strikes.push(attack);
          }
        } else {
          const volley = ranged(p,tick,edge.action);
          if (volley) volleys.push(volley);
        }
      }
    }
    if (this.senkuReleaseAt !== null && this.senkuReleaseAt > tick && (tick - this.senkuChargeAt) % 4 === 0) {
      this.emitSparks(along(chestRay(p), 0.7), 6, 0x6bf7ff);
    }
    const special = p.trion > 0 && this.senkuReleaseAt === null && blade(p,tick,'hold');
    const burst = p.trion > 0 && ranged(p,tick,'hold');
    if (burst) volleys.push(burst);
    if (this.cutAt === tick) { strikes.push(this.pendingBlade); this.cutAt = null; }
    if (special) { this.swingAt = tick; strikes.push(special); }
    let releaseSenku = false;
    if (this.senkuReleaseAt === tick) {
      this.senkuReleaseAt = null;
      releaseSenku = true;
      p.velocity = {
        x: Math.sin(p.yawRad) * swordTiming.senkuLungeMps,
        y: p.velocity.y,
        z: -Math.cos(p.yawRad) * swordTiming.senkuLungeMps,
      };
      p.panelMomentumUntil = Math.max(p.panelMomentumUntil, tick + swordTiming.senkuLungeTicks);
    }
    if (p.triggers.sub.kind === 'shield') {
      p.trion = Math.max(0,Number((p.trion-catalog.shield.upkeepPerSecond/TICK_HZ).toFixed(10)));
    }
    if (!p.trion) { this.bailoutAt = tick; this.cancel(); this.projectiles.active = []; this.shells = []; return; }
    if (p.panelMomentumUntil === tick + rules.momentum) this.panelOrigin = p.position;
    const chest = chestRay(p).origin;
    const slashes: {ray:Ray; damage:number; width:number}[] = [];
    const melee = this.enemies.filter(enemy=>enemy.species === 'marmod');
    for (const enemy of this.enemies) {
      const index = melee.indexOf(enemy);
      const side = index <= 0 ? 0 : index === 1 ? 1 : -1;
      const attack = advanceEnemy(enemy,chest,tick,side);
      if (!attack) continue;
      if (enemy.species === 'bamster') this.shells.push({ray:attack,remaining:bamster.shotRangeM});
      else {
        const isCharge = tactics(enemy).next === 'charge';
        slashes.push({ray:attack,damage:isCharge ? footwork.chargeDamage : marmod.damage,width:isCharge ? footwork.chargeWidthM : 0});
      }
    }
    const moveFactor = this.senkuReleaseAt !== null ? swordTiming.senkuSlowFactor :
      p.triggers.main.kind === 'firing' && p.triggers.main.gun === 'rifle' ? shotRules.rifleMove : 1;
    Object.assign(p,step(p,{...input,lookDeltaX:0,lookDeltaY:0},tick < p.panelMomentumUntil,moveFactor));
    const aim = camera.sample(p.position,p.yawRad,p.pitchRad,obstacleDistance).aim;
    const targets = this.enemies.map(e=>({id:e.id,box:bounds(e)}));
    const aimDistances = targets.map(t=>boxDistance(aim,t.box));
    const target = along(aim,Math.min(obstacleDistance(aim,rules.aimRange),...aimDistances));
    const origin = chestRay(p).origin;
    const ray = { origin,direction:toward(origin,target) };
    if (releaseSenku) {
      const spec = catalog.blades.senku;
      this.senkuAt = tick;
      this.swingAt = tick - swordTiming.contact;
      const wall = obstacleDistance(ray, spec.rangeM);
      this.senkuArc = { origin, direction: ray.direction, length: wall, tick };
      this.emitSparks(along(ray, 1.0), 20, 0x6bf7ff);
      const w = swordTiming.senkuWidthM;
      for (const enemy of this.enemies) {
        const b = bounds(enemy);
        const expanded = {
          min: { x: b.min.x - w, y: b.min.y - 0.3, z: b.min.z - w },
          max: { x: b.max.x + w, y: b.max.y + 0.3, z: b.max.z + w },
        };
        const at = boxDistance(ray, expanded);
        if (at <= wall) {
          const dealt = this.applyDamage(enemy, spec.damage, ray.direction, true);
          const point = along(ray, at);
          this.impact = { tick, heavy: true, stop: true, point, damage: dealt, label: '旋空弧月' };
          this.emitSparks(point, 28, 0xffe27a);
        }
      }
    }
    for (const strike of strikes) {
      const spec = catalog.blades[strike];
      const wall = obstacleDistance(ray,spec.rangeM+1);
      if (strike === 'scorpion' || strike === 'extension') {
        this.scorpionSlash = { origin, direction: ray.direction, length: Math.min(wall, spec.rangeM), extended: strike === 'extension', tick };
      }
      const nearest = this.enemies.map(enemy=>({enemy,at:boxDistance(ray,bounds(enemy))}))
        .sort((a,b)=>a.at-b.at || a.enemy.id-b.enemy.id)[0];
      if (nearest && nearest.at <= spec.rangeM && nearest.at < wall) {
        const dealt = this.applyDamage(nearest.enemy, spec.damage, ray.direction, strike === 'extension');
        const point = along(ray,nearest.at);
        this.emitSparks(point, strike === 'extension' ? 20 : 14, strike === 'kogetsu' ? 0xffcf68 : 0x5effc4);
        const label = strike === 'kogetsu' ? '弧月' : strike === 'extension' ? '延長変形' : 'スコーピオン';
        this.impact = {tick, heavy: strike === 'extension', stop: true, point, damage: dealt, label};
      }
    }
    if (volleys.length) this.shotAt = tick;
    for (const volley of volleys) this.projectiles.fire(p.id,ray,aim,volley.ammo,volley.spec,volley.count,targets);
    this.projectiles.advance(targets,(id,damage,senku,point,direction,piercing)=>{
      const enemy = this.enemies.find(e=>e.id===id);
      if (enemy) {
        const dealt = this.applyDamage(enemy, damage, direction, piercing);
        this.rangedHitAt = tick;
        const color = piercing ? 0xff8c3a : 0x6bf7ff;
        this.emitSparks(point, piercing ? 14 : 9, color);
        const label = senku ? '旋空弧月' : piercing ? 'メテオラ' : '射撃';
        this.impact = {tick, heavy: senku, stop: senku, point, damage: Math.round(dealt), label};
      }
    },(point,radiusM)=>{
      this.blasts.push({point,radiusM,tick});
      this.emitSparks(point, 20, 0xff8c3a);
    });
    this.enemies = this.enemies.filter(enemy=>{
      if (enemy.hp > 0) return true;
      if (this.impact?.tick === tick && this.impact.stop) this.defeatedAtImpact.push(enemy);
      this.onDefeat?.({enemy:enemy.id});
      return false;
    });
    for (const {ray:slash,damage,width} of slashes) {
      const before = p.trion;
      if (receiveHit(p,slash,obstacleDistance(slash,slashRange),damage,true,width)) {
        this.blockedAt = tick;
        this.emitSparks(along(chestRay(p), rules.shieldOffset), 18, 0x7eeeff);
      }
      if (p.trion < before) this.hitNoticeUntil = tick+hitNoticeTicks;
      if (!p.trion) { this.bailoutAt = tick; break; }
    }
    this.shells = this.shells.filter(shell=>{
      if (!p.trion) return false;
      const travel = Math.min(shell.remaining,bamster.shotSpeedMps/TICK_HZ);
      const wall = obstacleDistance(shell.ray,travel+1);
      const before = p.trion;
      receiveHit(p,shell.ray,Math.min(travel,wall-1e-9),bamster.damage,false);
      if (p.trion < before) {
        this.hitNoticeUntil = tick+hitNoticeTicks;
        if (!p.trion) this.bailoutAt = tick;
        return false;
      }
      if (wall <= travel) return false;
      shell.ray = {...shell.ray,origin:along(shell.ray,travel)};
      shell.remaining -= travel;
      return shell.remaining > 0;
    });
    if (this.bailoutAt === null && !this.enemies.length) {
      this.outcome = 'victory';
    }
    if (this.bailoutAt !== null || this.outcome) { this.cutAt = null; this.cancel(); this.projectiles.active = []; this.shells = []; }
  }
}
