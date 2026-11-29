import { duelSounds } from './duelSounds';
import { agent, enemies, marmod } from '../config/enemies';
import { agentState } from '../ai/agent';
import { enemyFocus } from './enemyFocus';
import { catalog } from '../config/combat';
import { swordTiming } from '../config/melee';
import { tactics } from '../ai/marmod';
import { TICK_HZ, type Vec3, type CameraPose } from '../types';
import { movement } from '../config/movement';
import { controls } from '../core/controls';
import { obstacleDistance } from '../core/collision';
import { TrainingCombat } from '../triggers/trainingCombat';
import { trainingGear, gearName } from '../ui/trainingGear';
const resultHeading = () => document.querySelector<HTMLElement>('#result')!;
import { shoulder } from './shoulder';

export function trainingSession(canvas: HTMLCanvasElement, render: (position: Vec3, yaw: number, pose: CameraPose, combat: TrainingCombat, visualTick: number, stopAge: number | null, focused: Vec3 | null) => void) {
  const events = new AbortController();
  const { signal } = events;
  const menu = document.querySelector<HTMLElement>('#menu')!;
  const button = menu.querySelector('button')!;
  const sensitivity = menu.querySelector<HTMLInputElement>('#mouse-sensitivity')!;
  const sensitivityValue = menu.querySelector<HTMLElement>('#sensitivity-value')!;
  const sensitivityKey = 'trion-arena.mouse-sensitivity';
  try {
    const saved = localStorage.getItem(sensitivityKey);
    if (saved !== null && Number.isFinite(Number(saved))) sensitivity.value = saved;
  } catch { /* Storage may be disabled. */ }
  sensitivityValue.textContent = sensitivity.value+'%';
  sensitivity.addEventListener('input',()=>{
    sensitivityValue.textContent = sensitivity.value+'%';
    try { localStorage.setItem(sensitivityKey,sensitivity.value); } catch { /* Keep the in-memory setting. */ }
  },{signal});
  const changeGear = menu.querySelector<HTMLButtonElement>('#change-gear')!;
  const status = document.querySelector<HTMLOutputElement>('output')!;
  const gear = document.querySelector<HTMLElement>('#gear')!;
  const selection = trainingGear(gear);
  const hud = document.querySelector<HTMLElement>('#combat-summary')!;
  const trionText = document.querySelector<HTMLElement>('#trion-text')!;
  const trionMeter = document.querySelector<HTMLProgressElement>('#trion-meter')!;
  const guide = document.querySelector<HTMLElement>('#shooter-guide')!;
  const sounds = duelSounds();
  const newMatch = () => { const { loadout, species } = selection(); return new TrainingCombat(loadout, species); };
  let combat = newMatch(), previous = combat.player.position;
  let previousYaw = combat.player.yawRad, previousPitch = combat.player.pitchRad;
  let stopAge: number | null = null, stopLimit: number = swordTiming.stop, victoryFrames = 0;
  let started = false, finished = false;
  let countdown = movement.countdownSeconds * TICK_HZ;
  let running = false, tickFraction = 0, last = performance.now();
  const input = controls(() => running && !countdown && combat.bailoutAt === null, signal);
  const focus = enemyFocus();
  window.addEventListener('mousedown',event => {
    if (event.button !== 1 || !running || countdown || finished) return;
    event.preventDefault();
    focus.toggle(combat);
  },{signal});
  function readInput() {
    const frame = input.read();
    const factor = sensitivity.valueAsNumber / 100;
    const tracking = focus.look(combat);
    return {...frame,lookDeltaX:tracking?.x ?? frame.lookDeltaX*factor,
      lookDeltaY:tracking?.y ?? frame.lookDeltaY*factor*movement.verticalLookFactor};
  }
  function pause() {
    running = false;
    focus.clear();
    combat.cancel();
    previous = combat.player.position;
    input.clear();
    menu.hidden = false;
    changeGear.hidden = !started || finished;
    status.textContent = '';
  }
  function prepare() {
    resultHeading().textContent = '';
    stopAge = null; victoryFrames = 0;
    finished = started = running = false;
    combat = newMatch(); previous = combat.player.position;
    countdown = movement.countdownSeconds * TICK_HZ;
    tickFraction = 0;
    input.clear();
    gear.style.display = '';
    changeGear.hidden = true;
    button.textContent = '訓練開始'; status.textContent = '';
  }
  changeGear.addEventListener('click',prepare,{signal});
  button.addEventListener('click', async () => {
    sounds.unlock();
    if (finished) prepare();
    try { await canvas.requestPointerLock(); }
    catch { status.textContent = '視点を固定できませんでした。もう一度クリックしてください。'; }
  }, { signal });
  document.addEventListener('pointerlockerror', () => {
    status.textContent = '視点を固定できませんでした。もう一度クリックしてください。';
  }, { signal });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas) { pause(); return; }
    if (!started) { combat = newMatch(); previous = combat.player.position; started = true; gear.style.display = 'none'; }
    running = true;
    previousYaw = combat.player.yawRad; previousPitch = combat.player.pitchRad;
    tickFraction = 0; last = performance.now();
    menu.hidden = true;
    button.textContent = '再開';
    status.textContent = countdown ? String(Math.ceil(countdown / TICK_HZ)) : '';
  }, { signal });
  function release() {
    if (document.pointerLockElement === canvas) { pause(); document.exitPointerLock(); }
  }
  window.addEventListener('keydown', event => { if (event.key === 'Escape') release(); }, { signal });
  window.addEventListener('blur', release, { signal });
  document.addEventListener('visibilitychange', () => { if (document.hidden) release(); }, { signal });

  function frame(now: number) {
    if (running) {
      let elapsed = Math.min(movement.maxFrameSeconds, Math.max(0, now - last) / 1000) * TICK_HZ;
      if (stopAge !== null) {
        const held = Math.min(elapsed,stopLimit-stopAge);
        stopAge += held;
        elapsed -= held;
        if (stopAge >= stopLimit) stopAge = null;
      }
      tickFraction += elapsed;
      while (tickFraction >= 1) {
        tickFraction--;
        previous = combat.player.position;
        previousYaw = combat.player.yawRad;
        previousPitch = combat.player.pitchRad;
        if (countdown) {
          countdown--;
          status.textContent = countdown ? String(Math.ceil(countdown / TICK_HZ)) : '';
        } else if (finished) {
          victoryFrames++;
          if (combat.bailoutPillar && victoryFrames < 55) continue;
          release(); break;
        } else {
          const priorAction = combat.enemies[0]?.action;
          combat.update(readInput(),shoulder);
          const boss = combat.enemies[0];
          if (boss && boss.action !== priorAction && boss.action.kind === 'windup' && boss.species === 'marmod' && tactics(boss).next === 'charge') sounds.play('charge');
          if (combat.senkuChargeAt === combat.tick) sounds.play('iai');
          if (combat.senkuAt === combat.tick) sounds.play('senku');
          if (combat.swingAt === combat.tick) sounds.play('swing');
          if (combat.shotAt === combat.tick) sounds.play('shot');
          if (combat.guardBreakAt === combat.tick) sounds.play('guardBreak');
          if (combat.bailoutPillar?.tick === combat.tick) sounds.play('bailout');
          if ((combat.impact?.tick === combat.tick && combat.impact.stop) || combat.blockedAt === combat.tick) sounds.play('hit');
          else if (combat.rangedHitAt === combat.tick) sounds.play('rangedHit');
          if (combat.blasts.some(b => b.tick === combat.tick)) sounds.play('blast');
          status.textContent = combat.bailoutAt !== null ? 'ベイルアウト' :
            combat.tick < combat.hitNoticeUntil ? '被弾' :
            combat.tick - combat.guardBreakAt < 45 ? 'ガードブレイク！反撃チャンス' :
            combat.senkuCharging ? '居合・旋空 構え' :
            combat.enemies.some(e=>e.species === 'bamster' && e.action.kind === 'windup') ? '砲撃予告' :
            combat.enemies.some(e=>e.species === 'marmod' && e.action.kind === 'windup' && tactics(e).next === 'charge') ? '突進予告' :
            combat.enemies.some(e=>e.species === 'agent' && e.action.kind === 'windup') ? '隊員AI 攻撃構え' :
            combat.enemies.some(e=>e.action.kind === 'windup') ? '牽制斬り' :
            combat.tick - combat.enemyShieldAt < 24 ? '相手シールド防御（連射・大技・側面回り込みで崩せ）' :
            combat.tick - combat.armoredAt < 24 ? '正面装甲（側面・硬直・大技が有効）' : '';
          if (combat.outcome) {
            finished = true;
            resultHeading().textContent = combat.outcome === 'victory' ? '勝利' : '敗北';
            button.textContent = '再挑戦';
            if (combat.outcome === 'defeat') { release(); break; }
            status.textContent = combat.species === 'agent' ? '相手ベイルアウト・勝利！' : '討伐達成';
          }
          if (combat.impact?.tick === combat.tick && combat.impact.stop) {
            stopAge = 0; stopLimit = combat.impact.stopTicks;
            previous = combat.player.position;
            previousYaw = combat.player.yawRad; previousPitch = combat.player.pitchRad;
            tickFraction = 0;
            break;
          }
        }
      }
    }
    last = now;
    const state = combat.player;
    const cube = state.triggers.main;
    const cubeText = cube.kind === 'cube' ? '　'+cube.split+'分割 / '+({balanced:'標準',power:'威力',speed:'速度'}[cube.allocation]) : '';
    const item = state.loadout.main[state.mainSlot];
    const impact = combat.impact;
    const hitLine = impact && combat.tick - impact.tick < swordTiming.feedbackTicks
      ? (impact.damage > 0 ? `${impact.label} 命中　${impact.damage}` : impact.label) : '';
    let hint = '';
    if (running && !countdown && combat.bailoutAt === null && combat.outcome === null) {
      if (item?.kind === 'blade' && item.blade === 'kogetsu') {
        const action = combat.senkuCharging ? '居合・旋空 溜め中…' :
          combat.tick-combat.senkuAt < swordTiming.feedbackTicks ? '旋空弧月！' :
          state.trion < catalog.blades.senku.cost ? '旋空にはトリオン18が必要' :
          combat.tick < state.triggers.mainReadyAt ? '弧月・旋空 準備中' :
          '左クリック 斬撃 ｜ Q 居合・旋空弧月';
        hint = [action, hitLine].filter(Boolean).join('\n');
      } else if (item?.kind === 'blade' && item.blade === 'scorpion') {
        hint = ['左クリック 高速斬撃 ｜ 長押し 延長変形', hitLine].filter(Boolean).join('\n');
      } else if (item?.kind === 'shooter') {
        const base = cube.kind === 'cube'
          ? cube.split+'発　｜　左クリックで発射\nホイール上 / R で増やす　下 / F で減らす'
          : combat.tick < state.triggers.mainReadyAt ? '次のキューブを準備中'
          : gearName(item)+'　｜　左クリックでキューブ生成';
        hint = [base, hitLine].filter(Boolean).join('\n');
      } else if (item?.kind === 'gunner') {
        hint = [gearName(item)+'　｜　左クリック長押しで連射', hitLine].filter(Boolean).join('\n');
      }
    }
    if (guide.textContent !== hint) guide.textContent = hint;
    const trionLabel = 'トリオン ' + Math.ceil(state.trion) + ' / ' + state.maxTrion;
    if (trionText.textContent !== trionLabel) trionText.textContent = trionLabel;
    trionMeter.max = state.maxTrion;
    trionMeter.value = state.trion;
    trionMeter.dataset.low = String(state.trion <= state.maxTrion / 4);
    const rack = [0,1,2].map(i => {
      const name = gearName(state.loadout.main[i] ?? null);
      return i === state.mainSlot ? `▶[${i+1}] ${name}` : `[${i+1}] ${name}`;
    }).join('  ');
    const foe = combat.enemies[0];
    const foeMax = enemies[combat.species].hp;
    const foeLabel = combat.species === 'agent'
      ? `模擬隊員AI（アタッカー）　${Math.ceil(foe?.hp ?? 0)} / ${agent.hp}` + (foe ? (combat.tick < agentState(foe).shieldBrokenUntil ? '　ブレイク中' : agentState(foe).shieldActive ? `　シールド ${Math.ceil(agentState(foe).shieldHp)}` : '') : '　ベイルアウト')
      : `強化型モールモッド　${Math.ceil(foe?.hp ?? 0)} / ${foeMax}` + (foe && foe.hp <= marmod.hp/2 ? '　怒り' : '');
    const summary = rack + cubeText + '\n右クリック シールド ｜ 地上E ステップ / 空中E 屋上跳躍\n' + foeLabel;
    if (hud.textContent !== summary) hud.textContent = summary;
    const position = {
      x: previous.x + tickFraction * (state.position.x - previous.x),
      y: previous.y + tickFraction * (state.position.y - previous.y),
      z: previous.z + tickFraction * (state.position.z - previous.z),
    };
    const yaw = running ? previousYaw + tickFraction * (state.yawRad - previousYaw) : state.yawRad;
    const pitch = running ? previousPitch + tickFraction * (state.pitchRad - previousPitch) : state.pitchRad;
    render(position, yaw, shoulder.sample(position, yaw, pitch, obstacleDistance),combat,combat.tick+victoryFrames+tickFraction,stopAge,focus.point(combat));
    animation = requestAnimationFrame(frame);
  }
  let animation = requestAnimationFrame(frame);
  return () => { sounds.close(); events.abort(); release(); cancelAnimationFrame(animation); };
}
