import { feel } from '../config/feel';
import { swordTiming } from '../config/melee';
import { shotRules } from '../config/shooting';
import type { Vec3 } from '../types';

export interface BlastEvent { point: Vec3; radiusM: number; tick: number }
export interface SparkBurst { id: number; point: Vec3; tick: number; count: number; color: number }
export interface DamagePopup { id: number; point: Vec3; text: string; color: string; heavy: boolean; tick: number }
export interface SenkuArc { origin: Vec3; direction: Vec3; length: number; tick: number }
export interface ScorpionSlash { origin: Vec3; direction: Vec3; length: number; extended: boolean; tick: number }
export interface ImpactInfo { tick: number; heavy: boolean; stop: boolean; stopTicks: number; point: Vec3; damage: number; label: string }

export class CombatEffects {
  blasts: BlastEvent[] = [];
  sparks: SparkBurst[] = [];
  popups: DamagePopup[] = [];
  senkuArc: SenkuArc | null = null;
  scorpionSlash: ScorpionSlash | null = null;
  bailoutPillar: { point: Vec3; tick: number } | null = null;
  shakeEvent: { strength: number; tick: number } | null = null;
  private nextId = 1;

  prune(tick: number) {
    this.blasts = this.blasts.filter(b => tick - b.tick < shotRules.blastTicks);
    this.sparks = this.sparks.filter(s => tick - s.tick < swordTiming.sparkTicks);
    this.popups = this.popups.filter(d => tick - d.tick < feel.popup.durationTicks);
    if (this.senkuArc && tick - this.senkuArc.tick >= swordTiming.senkuArcTicks) this.senkuArc = null;
    if (this.scorpionSlash && tick - this.scorpionSlash.tick >= swordTiming.scorpionSlashTicks) this.scorpionSlash = null;
  }
  emitSparks(point: Vec3, count: number, color: number, tick: number) {
    this.sparks.push({ id: this.nextId++, point, tick, count, color });
  }
  emitPopup(point: Vec3, text: string, color: string, tick: number, heavy = false) {
    this.popups.push({ id: this.nextId++, point, text, color, heavy, tick });
  }
  triggerShake(strength: number, tick: number) {
    if (!this.shakeEvent || tick - this.shakeEvent.tick >= feel.shake.durationTicks || strength >= this.shakeEvent.strength) {
      this.shakeEvent = { strength, tick };
    }
  }
}
