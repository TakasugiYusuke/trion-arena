import { swordTiming, footwork } from '../config/melee';
import { feel } from '../config/feel';
import { tactics } from '../ai/marmod';
import { absorbAgentShield, advanceAgent } from '../ai/agent';
import { applyKnockback, stepKnockback } from '../entities/knockback';
import { catalog, rules } from '../config/combat';
import { obstacleDistance } from '../core/collision';
import { along, toward, boxDistance } from '../core/rays';
import { step, look } from '../entities/motion';
import { trainee } from '../entities/trainee';
import { blade, type Strike } from './blade';
import { chestRay, support, launchPanel, releaseShield, receiveHit } from './support';
import { CombatEffects, type ImpactInfo } from './combatEffects';
import { TICK_HZ, type InputFrame, type Loadout, type Vec3, type Ray, type GameEventMap, type EnemyKind, type EnemyState, type CameraController } from '../types';
import { Projectiles } from '../entities/projectiles';
import { ranged, adjustCube, type Volley } from './ranged';
import { shotRules } from '../config/shooting';
import { agent, agentSlashRange, bossSpawn, enemies, bamster, marmod, slashRange, hitNoticeTicks, frontArmor } from '../config/enemies';
import { advanceEnemy, bounds } from '../ai/enemy';

export type { BlastEvent, SparkBurst, DamagePopup, SenkuArc, ScorpionSlash, ImpactInfo } from './combatEffects';

export class TrainingCombat {
  player;
  tick = 0;
  senkuChargeAt = -Infinity;
  senkuAt = -Infinity;
  swingAt = -Infinity;
  shotAt = -Infinity;
  rangedHitAt = -Infinity;
  armoredAt = -Infinity;
  enemyShieldAt = -Infinity;
  guardBreakAt = -Infinity;
  impact: ImpactInfo | null = null;
  bodyEvent: { kind: 'jump' | 'land'; tick: number } | null = null;
  defeatedAtImpact: EnemyState[] = [];
  readonly fx = new CombatEffects();
  private senkuReleaseAt: number | null = null;
  private pendingBlade: 'kogetsu' = 'kogetsu';
  private panelReadyAt = 0;
  private cutAt: number | null = null;
  panelOrigin: Vec3 | null = null;
  enemies: EnemyState[];
  blockedAt = -Infinity;
  shells: {ray: Ray; remaining: number; speedMps?: number; damage?: number}[] = [];
  outcome: 'victory' | 'defeat' | null = null;
  hitNoticeUntil = 0;
  readonly projectiles = new Projectiles();
  bailoutAt: number | null = null;
  readonly species: EnemyKind;
  constructor(loadout?: Loadout, species: EnemyKind = 'marmod',
    private readonly onDefeat?: (event: GameEventMap['enemyDefeated']) => void) {
    this.species = species;
    this.player = trainee(loadout);
    this.enemies = [{id:2,species,hp:enemies[species].hp,position:bossSpawn,
      forward:{x:0,y:0,z:1},action:{kind:'search'}}];
  }
  get senkuCharging() { return this.senkuReleaseAt !== null; }
  get blasts() { return this.fx.blasts; }
  get sparks() { return this.fx.sparks; }
  get popups() { return this.fx.popups; }
  get senkuArc() { return this.fx.senkuArc; }
  get scorpionSlash() { return this.fx.scorpionSlash; }
  get bailoutPillar() { return this.fx.bailoutPillar; }
  get shakeEvent() { return this.fx.shakeEvent; }
  private applyDamage(enemy: EnemyState, baseDamage: number, incomingDir: Vec3, piercing: boolean, hitPoint: Vec3, kbSpeed: number) {
    if (enemy.species === 'agent') {
      const shield = absorbAgentShield(enemy, baseDamage, incomingDir, piercing, this.tick);
      if (shield.blocked) {
        this.enemyShieldAt = this.tick;
        this.fx.emitSparks(hitPoint, shield.broken ? 26 : 12, shield.broken ? 0xff4b6e : 0xff9b54, this.tick);
        applyKnockback(enemy, incomingDir, shield.broken ? feel.knockback.guardBreak : kbSpeed * 0.4, this.tick);
        if (shield.broken) {
          this.guardBreakAt = this.tick;
          this.fx.triggerShake(feel.shake.guardBreak, this.tick);
          this.fx.emitPopup(hitPoint, 'BREAK!', '#ff5c7a', this.tick, true);
        } else {
          this.fx.emitPopup(hitPoint, 'GUARD', '#ffb36b', this.tick);
        }
        return { dealt: 0, broken: shield.broken };
      }
    }
    let damage = baseDamage, armored = false;
    if (enemy.species === 'marmod' && !piercing && enemy.action.kind !== 'recovery') {
      const horiz = Math.hypot(incomingDir.x, incomingDir.z);
      if (horiz > 1e-6 && -(incomingDir.x * enemy.forward.x + incomingDir.z * enemy.forward.z) / horiz >= frontArmor.cos) {
        damage = Math.max(1, Math.round(baseDamage * frontArmor.factor));
        this.armoredAt = this.tick;
        armored = true;
      }
    }
    enemy.hp = Math.max(0, enemy.hp - damage);
    applyKnockback(enemy, incomingDir, armored ? kbSpeed * 0.35 : kbSpeed, this.tick);
    const rounded = Math.max(1, Math.round(damage));
    this.fx.emitPopup(hitPoint, armored ? `${rounded} 装甲` : piercing && rounded >= 50 ? `${rounded}!` : String(rounded),
      armored ? '#b8c8d8' : piercing ? '#6bf7ff' : '#ffe680', this.tick, piercing && rounded >= 50);
    return { dealt: damage, broken: false };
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
    this.fx.prune(this.tick);
    if (this.bailoutAt !== null) {
      if (this.tick-this.bailoutAt >= rules.bailout) this.outcome = 'defeat';
      return;
    }
    const p = this.player, tick = this.tick;
    const wasGrounded = p.grounded;
    Object.assign(p,look(p,input));
    const strikes: Strike[] = [], volleys: Volley[] = [];
    for (const edge of input.edges) {
      if (edge.action === 'selectMain' && p.loadout.main[edge.slot] && p.mainSlot !== edge.slot) {
        p.triggers.main = {kind:'idle'}; this.cutAt = null; this.senkuReleaseAt = null; p.mainSlot = edge.slot;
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
        this.bodyEvent = { kind: 'jump', tick };
      }
      if (edge.action === 'release' && edge.hand === 'sub') releaseShield(p,tick);
    }
    for (const edge of input.edges) {
      if (!p.trion) break;
      if (edge.action === 'senku' && this.senkuReleaseAt === null && blade(p,tick,'senku')) {
        this.senkuChargeAt = tick; this.senkuReleaseAt = tick + swordTiming.senkuWindup;
        this.fx.emitSparks(along(chestRay(p), 0.7), 16, 0xffe27a, tick);
      }
      if (edge.action === 'wheel') adjustCube(p,edge);
      if ((edge.action === 'press' || edge.action === 'release') && edge.hand === 'main') {
        if (this.senkuReleaseAt !== null) continue;
        if (p.loadout.main[p.mainSlot]?.kind === 'blade') {
          const attack = blade(p,tick,edge.action);
          if (attack === 'kogetsu') { this.swingAt = tick; this.pendingBlade = 'kogetsu'; this.cutAt = tick+swordTiming.contact; }
          else if (attack) { this.swingAt = tick; strikes.push(attack); }
        } else { const volley = ranged(p,tick,edge.action); if (volley) volleys.push(volley); }
      }
    }
    if (this.senkuReleaseAt !== null && this.senkuReleaseAt > tick && (tick - this.senkuChargeAt) % 4 === 0) {
      this.fx.emitSparks(along(chestRay(p), 0.7), 6, 0x6bf7ff, tick);
    }
    const special = p.trion > 0 && this.senkuReleaseAt === null && blade(p,tick,'hold');
    const burst = p.trion > 0 && ranged(p,tick,'hold');
    if (burst) volleys.push(burst);
    if (this.cutAt === tick) { strikes.push(this.pendingBlade); this.cutAt = null; }
    if (special) { this.swingAt = tick; strikes.push(special); }
    let releaseSenku = false;
    if (this.senkuReleaseAt === tick) {
      this.senkuReleaseAt = null; releaseSenku = true;
      p.velocity = { x: Math.sin(p.yawRad) * swordTiming.senkuLungeMps, y: p.velocity.y, z: -Math.cos(p.yawRad) * swordTiming.senkuLungeMps };
      p.panelMomentumUntil = Math.max(p.panelMomentumUntil, tick + swordTiming.senkuLungeTicks);
    }
    if (p.triggers.sub.kind === 'shield') p.trion = Math.max(0,Number((p.trion-catalog.shield.upkeepPerSecond/TICK_HZ).toFixed(10)));
    if (!p.trion) { this.bailoutAt = tick; this.cancel(); this.projectiles.active = []; this.shells = []; return; }
    if (p.panelMomentumUntil === tick + rules.momentum) this.panelOrigin = p.position;
    const chest = chestRay(p).origin;
    const slashes: {ray:Ray; damage:number; width:number; range:number}[] = [];
    const melee = this.enemies.filter(enemy=>enemy.species === 'marmod');
    for (const enemy of this.enemies) {
      stepKnockback(enemy);
      if (enemy.species === 'agent') {
        const act = advanceAgent(enemy, chest, tick);
        if (!act) continue;
        if (act.kind === 'shot') this.shells.push({ray:act.ray,remaining:agent.shotRangeM,speedMps:agent.shotSpeedMps,damage:agent.shotDamage});
        else slashes.push({ray:act.ray,damage:agent.damage,width:0.35,range:agentSlashRange});
        continue;
      }
      const index = melee.indexOf(enemy);
      const side = index <= 0 ? 0 : index === 1 ? 1 : -1;
      const attack = advanceEnemy(enemy,chest,tick,side);
      if (!attack) continue;
      if (enemy.species === 'bamster') this.shells.push({ray:attack,remaining:bamster.shotRangeM,speedMps:bamster.shotSpeedMps,damage:bamster.damage});
      else {
        const isCharge = tactics(enemy).next === 'charge';
        slashes.push({ray:attack,damage:isCharge ? footwork.chargeDamage : marmod.damage,width:isCharge ? footwork.chargeWidthM : 0,range:slashRange});
      }
    }
    const moveFactor = this.senkuReleaseAt !== null ? swordTiming.senkuSlowFactor :
      p.triggers.main.kind === 'firing' && p.triggers.main.gun === 'rifle' ? shotRules.rifleMove : 1;
    Object.assign(p,step(p,{...input,lookDeltaX:0,lookDeltaY:0},tick < p.panelMomentumUntil,moveFactor));
    if (wasGrounded && !p.grounded) this.bodyEvent = { kind: 'jump', tick };
    else if (!wasGrounded && p.grounded) this.bodyEvent = { kind: 'land', tick };
    const aim = camera.sample(p.position,p.yawRad,p.pitchRad,obstacleDistance).aim;
    const targets = this.enemies.map(e=>({id:e.id,box:bounds(e)}));
    const aimDistances = targets.map(t=>boxDistance(aim,t.box));
    const target = along(aim,Math.min(obstacleDistance(aim,rules.aimRange),...aimDistances));
    const origin = chestRay(p).origin;
    const ray = { origin,direction:toward(origin,target) };
    if (releaseSenku) {
      const spec = catalog.blades.senku;
      this.senkuAt = tick; this.swingAt = tick - swordTiming.contact;
      const wall = obstacleDistance(ray, spec.rangeM);
      this.fx.senkuArc = { origin, direction: ray.direction, length: wall, tick };
      this.fx.emitSparks(along(ray, 1.0), 20, 0x6bf7ff, tick);
      this.fx.triggerShake(feel.shake.light, tick);
      const w = swordTiming.senkuWidthM;
      for (const enemy of this.enemies) {
        const b = bounds(enemy);
        const at = boxDistance(ray, { min: { x: b.min.x - w, y: b.min.y - 0.3, z: b.min.z - w }, max: { x: b.max.x + w, y: b.max.y + 0.3, z: b.max.z + w } });
        if (at <= wall) {
          const point = along(ray, at);
          const { dealt, broken } = this.applyDamage(enemy, spec.damage, ray.direction, true, point, feel.knockback.senku);
          this.fx.triggerShake(broken ? feel.shake.guardBreak : feel.shake.heavy, tick);
          this.impact = { tick, heavy: true, stop: true, stopTicks: broken ? feel.hitStop.guardBreak : feel.hitStop.heavy, point, damage: dealt, label: dealt ? '旋空弧月' : broken ? 'ガードブレイク' : 'シールド防御' };
          if (dealt) this.fx.emitSparks(point, 28, 0xffe27a, tick);
        }
      }
    }
    for (const strike of strikes) {
      const spec = catalog.blades[strike];
      const wall = obstacleDistance(ray,spec.rangeM+1);
      if (strike === 'scorpion' || strike === 'extension') {
        this.fx.scorpionSlash = { origin, direction: ray.direction, length: Math.min(wall, spec.rangeM), extended: strike === 'extension', tick };
      }
      const nearest = this.enemies.map(enemy=>({enemy,at:boxDistance(ray,bounds(enemy))}))
        .sort((a,b)=>a.at-b.at || a.enemy.id-b.enemy.id)[0];
      if (nearest && nearest.at <= spec.rangeM && nearest.at < wall) {
        const point = along(ray,nearest.at);
        const kb = strike === 'kogetsu' ? feel.knockback.kogetsu : strike === 'extension' ? feel.knockback.extension : feel.knockback.scorpion;
        const { dealt, broken } = this.applyDamage(nearest.enemy, spec.damage, ray.direction, strike === 'extension', point, kb);
        if (dealt) this.fx.emitSparks(point, strike === 'extension' ? 20 : 14, strike === 'kogetsu' ? 0xffcf68 : 0x5effc4, tick);
        this.fx.triggerShake(broken ? feel.shake.guardBreak : strike === 'extension' ? feel.shake.heavy : feel.shake.light, tick);
        const label = broken ? 'ガードブレイク' : !dealt ? 'シールド防御' : strike === 'kogetsu' ? '弧月' : strike === 'extension' ? '延長変形' : 'スコーピオン';
        this.impact = {tick, heavy: strike === 'extension' || broken, stop: true, stopTicks: broken ? feel.hitStop.guardBreak : strike === 'extension' ? feel.hitStop.heavy : feel.hitStop.light, point, damage: dealt, label};
      }
    }
    if (volleys.length) this.shotAt = tick;
    for (const volley of volleys) this.projectiles.fire(p.id,ray,aim,volley.ammo,volley.spec,volley.count,targets);
    this.projectiles.advance(targets,(id,damage,senku,point,direction,piercing)=>{
      const enemy = this.enemies.find(e=>e.id===id);
      if (enemy) {
        const kb = piercing ? feel.knockback.meteora : feel.knockback.asteroid;
        const { dealt, broken } = this.applyDamage(enemy, damage, direction, piercing, point, kb);
        this.rangedHitAt = tick;
        if (dealt) this.fx.emitSparks(point, piercing ? 14 : 9, piercing ? 0xff8c3a : 0x6bf7ff, tick);
        const label = broken ? 'ガードブレイク' : !dealt ? 'シールド防御' : senku ? '旋空弧月' : piercing ? 'メテオラ' : '射撃';
        this.impact = {tick, heavy: senku || broken, stop: senku || broken, stopTicks: broken ? feel.hitStop.guardBreak : feel.hitStop.heavy, point, damage: Math.round(dealt), label};
      }
    },(point,radiusM)=>{ this.fx.blasts.push({point,radiusM,tick}); this.fx.emitSparks(point, 20, 0xff8c3a, tick); this.fx.triggerShake(feel.shake.blast, tick); });
    this.enemies = this.enemies.filter(enemy=>{
      if (enemy.hp > 0) return true;
      if (enemy.species === 'agent') {
        this.fx.bailoutPillar = { point: { ...enemy.position }, tick };
        this.fx.emitSparks({ ...enemy.position, y: enemy.position.y + 1.0 }, 30, 0x8ef7ff, tick);
      }
      if (this.impact?.tick === tick && this.impact.stop) this.defeatedAtImpact.push(enemy);
      this.onDefeat?.({enemy:enemy.id});
      return false;
    });
    for (const {ray:slash,damage,width,range} of slashes) {
      const before = p.trion;
      if (receiveHit(p,slash,obstacleDistance(slash,range),damage,true,width)) {
        this.blockedAt = tick; this.fx.emitSparks(along(chestRay(p), rules.shieldOffset), 18, 0x7eeeff, tick);
        this.fx.triggerShake(feel.shake.block, tick);
      }
      if (p.trion < before) { this.hitNoticeUntil = tick+hitNoticeTicks; this.fx.triggerShake(feel.shake.hurt, tick); }
      if (!p.trion) { this.bailoutAt = tick; break; }
    }
    this.shells = this.shells.filter(shell=>{
      if (!p.trion) return false;
      const travel = Math.min(shell.remaining,(shell.speedMps ?? bamster.shotSpeedMps)/TICK_HZ);
      const wall = obstacleDistance(shell.ray,travel+1);
      const before = p.trion;
      if (receiveHit(p,shell.ray,Math.min(travel,wall-1e-9),shell.damage ?? bamster.damage,false)) {
        this.blockedAt = tick; this.fx.emitSparks(along(chestRay(p), rules.shieldOffset), 12, 0x7eeeff, tick);
        this.fx.triggerShake(feel.shake.block, tick);
        return false;
      }
      if (p.trion < before) {
        this.hitNoticeUntil = tick+hitNoticeTicks; this.fx.triggerShake(feel.shake.hurt, tick);
        if (!p.trion) this.bailoutAt = tick;
        return false;
      }
      if (wall <= travel) return false;
      shell.ray = {...shell.ray,origin:along(shell.ray,travel)};
      shell.remaining -= travel;
      return shell.remaining > 0;
    });
    if (this.bailoutAt === null && !this.enemies.length) this.outcome = 'victory';
    if (this.bailoutAt !== null || this.outcome) { this.cutAt = null; this.cancel(); this.projectiles.active = []; this.shells = []; }
  }
}
