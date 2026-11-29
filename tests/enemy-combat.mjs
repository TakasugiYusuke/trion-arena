import assert from 'node:assert/strict';
import { createServer } from 'vite';

const server = await createServer({ server: { middlewareMode: true } });
try {
  const { TrainingCombat } = await server.ssrLoadModule('/src/triggers/trainingCombat.ts');
  const { advanceEnemy } = await server.ssrLoadModule('/src/ai/enemy.ts');
  const { shoulder } = await server.ssrLoadModule('/src/scenes/shoulder.ts');
  const idle = {edges:[], lookDeltaX:0, lookDeltaY:0, moveForward:0, moveX:0, dash:false};
  for (const [species,windup,recovery] of [['marmod',15,36],['bamster',48,96]]) {
    const enemy = new TrainingCombat(undefined,species).enemies[0];
    enemy.position = {x:6.5,y:0,z:-10};
    const chest = {x:6.5,y:1.25,z:10};
    let warning, attack;
    for (let tick=1; tick<=1800; tick++) {
      const ray = advanceEnemy(enemy,chest,tick);
      if (enemy.action.kind === 'windup') warning ??= tick;
      if (ray) { attack = tick; break; }
    }
    assert.ok(warning > 2, species+' must navigate around cover before aiming');
    assert.equal(attack-warning,windup);
    for (let offset=1; offset<=recovery; offset++)
      assert.equal(advanceEnemy(enemy,chest,attack+offset),undefined);
  }
  const direct = new TrainingCombat().enemies[0];
  direct.position = {x:0,y:0,z:8};
  direct.action = {kind:'approach'};
  const flanker = {...direct};
  const retreating = {x:0,y:1.25,z:15};
  advanceEnemy(direct,retreating,1);
  advanceEnemy(flanker,retreating,1,1);
  assert.ok(direct.position.x > 0);
  assert.ok(flanker.position.x > 0);
  assert.ok(flanker.position.z > 8);

  for (const dodge of [false,true]) {
    const combat = new TrainingCombat(undefined,'bamster');
    combat.enemies[0].position = {x:0,y:0,z:2};
    for (let tick=1; tick<=120; tick++)
      combat.update({...idle,moveX:dodge && tick>=5 ? 1 : 0},shoulder);
    assert.equal(combat.player.trion,dodge ? 1000 : 952);
  }
  const covered = new TrainingCombat(undefined,'bamster');
  covered.player.position = {x:6.5,y:0,z:6};
  covered.shells.push({ray:{origin:{x:6.5,y:1,z:-8},direction:{x:0,y:0,z:1}},remaining:32});
  for (let tick=1; tick<=50; tick++) covered.update(idle,shoulder);
  assert.equal(covered.player.trion,1000);
  assert.equal(covered.shells.length,0);

  const kills = [];
  const duel = new TrainingCombat(undefined,'bamster',event=>kills.push(event.enemy));
  duel.enemies[0].position = {x:0,y:0,z:12};
  duel.enemies[0].hp = 1;
  duel.update({...idle,edges:[{action:'press',hand:'main'}]},shoulder);
  for (let tick=2;tick<7;tick++) duel.update(idle,shoulder);
  assert.equal(duel.enemies[0].hp,1);
  duel.update(idle,shoulder);
  assert.equal(duel.impact?.tick,7);
  assert.equal(duel.impact?.heavy,false);
  assert.equal(duel.impact?.damage,55);
  assert.ok(duel.impact.point.z < 14);
  assert.equal(duel.outcome,'victory');
  assert.deepEqual(kills,[2]);

  // After a poke, watch the retreat and evade the committed charge with Grasshopper.
  const challenge = new TrainingCombat();
  const attacker = challenge.enemies[0];
  challenge.enemies = [attacker];
  attacker.position = {x:0,y:0,z:12};
  let chargeWarning, chargeContact, startPosition, recoveryPosition, beforeCharge;
  for (let tick=1;tick<300;tick++) {
    const hop = chargeWarning !== undefined && chargeContact === undefined && tick-chargeWarning===38;
    challenge.update({...idle,moveX:hop ? 1 : 0,edges:hop ? [{action:'grasshopper'}] : []},shoulder);
    if (tick===54) startPosition = attacker.position;
    if (attacker.action.kind==='windup' && attacker.action.endsAt-tick===45) {
      chargeWarning=tick;
      assert.ok(attacker.position.z < startPosition.z);
      beforeCharge=challenge.player.trion;
    }
    if (chargeWarning && !chargeContact && attacker.action.kind==='recovery') {
      chargeContact=tick;
      assert.equal(tick-chargeWarning,45);
      assert.equal(attacker.action.endsAt-tick,60);
      assert.equal(challenge.player.trion,beforeCharge - 14);
      recoveryPosition=attacker.position;
    }
    if (chargeContact && tick-chargeContact<60) assert.deepEqual(attacker.position,recoveryPosition);
    if (chargeContact && tick===chargeContact+60) break;
  }
  assert.ok(chargeContact);

  // Grasshopper: ground = low fast step, air = high rooftop launch.
  const hopTest = new TrainingCombat();
  const z0 = hopTest.player.position.z;
  let maxY = 0;
  hopTest.update({...idle,moveForward:1,edges:[{action:'grasshopper'}]},shoulder);
  for (let t=2;t<=25;t++) {
    hopTest.update(idle,shoulder);
    maxY = Math.max(maxY, hopTest.player.position.y);
  }
  assert.ok(z0 - hopTest.player.position.z > 6, 'Ground Grasshopper should cover >6m horizontally');
  assert.ok(maxY < 1.2, 'Ground Grasshopper should stay low');

  const roofTest = new TrainingCombat();
  roofTest.update({...idle,edges:[{action:'jump'}]},shoulder);
  roofTest.update({...idle,moveForward:1,edges:[{action:'grasshopper'}]},shoulder);
  let roofMaxY = 0;
  for (let t=3;t<=50;t++) {
    roofTest.update(idle,shoulder);
    roofMaxY = Math.max(roofMaxY, roofTest.player.position.y);
  }
  assert.ok(roofMaxY > 4, 'Air Grasshopper should clear rooftops (>4m)');

  // Marmod leaps upward when player is on a rooftop.
  const leapTest = new TrainingCombat();
  leapTest.enemies[0].position = {x:-6.5,y:0,z:7};
  leapTest.enemies[0].action = {kind:'approach'};
  let leapMaxY = 0;
  for (let t=1;t<=60;t++) {
    advanceEnemy(leapTest.enemies[0], {x:-6.5,y:4.25,z:2.5}, t);
    leapMaxY = Math.max(leapMaxY, leapTest.enemies[0].position.y);
  }
  assert.ok(leapMaxY > 2.5, 'Marmod should leap upward to pursue rooftop player');

  // Iai Senku: charges for 16 ticks, lunges, emits extended arc + sparks, pierces front armor.
  const iaiTest = new TrainingCombat();
  iaiTest.enemies[0].position = {x:0,y:0,z:6};
  iaiTest.enemies[0].forward = {x:0,y:0,z:1};
  iaiTest.update({...idle,edges:[{action:'senku'}]},shoulder);
  assert.equal(iaiTest.senkuCharging, true);
  assert.ok(iaiTest.sparks.length > 0, 'Iai stance should emit sparks');
  for (let t=2;t<=17;t++) iaiTest.update(idle,shoulder);
  assert.equal(iaiTest.senkuCharging, false);
  assert.ok(iaiTest.senkuArc !== null, 'Senku release should emit extended blade arc');
  assert.equal(iaiTest.impact?.heavy, true);
  assert.equal(iaiTest.impact?.damage, 85, 'Iai Senku should pierce front armor for full 85 damage');
  assert.ok(iaiTest.popups.length > 0, 'Hit should emit floating damage popup');
  assert.ok(iaiTest.shakeEvent !== null, 'Hit should trigger camera shake');
  const zBeforeKb = iaiTest.enemies[0].position.z;
  for (let t=18;t<=24;t++) iaiTest.update(idle,shoulder);
  assert.ok(iaiTest.enemies[0].position.z < zBeforeKb - 0.5, 'Iai Senku should knock enemy backward');

  // Scorpion slash emits scorpionSlash effect & impact label.
  const scorpTest = new TrainingCombat();
  scorpTest.enemies[0].position = {x:0,y:0,z:12.6};
  scorpTest.update({...idle,edges:[{action:'selectMain',slot:2},{action:'press',hand:'main'}]},shoulder);
  assert.ok(scorpTest.scorpionSlash !== null, 'Scorpion should emit slash visual');
  assert.equal(scorpTest.impact?.label, 'スコーピオン');

  // Ranged shot triggers shotAt, rangedHitAt, sparks, and non-stopping impact feedback.
  const rangedTest = new TrainingCombat({main:[{kind:'gunner',gun:'rifle',ammo:'asteroid'},null,null,null],sub:[{kind:'shield'},{kind:'grasshopper'},null,null]});
  rangedTest.enemies[0].position = {x:0,y:0,z:6};
  rangedTest.update({...idle,edges:[{action:'press',hand:'main'}]},shoulder);
  assert.equal(rangedTest.shotAt, 1);
  let sawRangedHit = false;
  for (let t=2;t<=30;t++) {
    rangedTest.update(idle,shoulder);
    if (rangedTest.rangedHitAt === t) sawRangedHit = true;
  }
  assert.ok(sawRangedHit, 'Ranged shot should emit rangedHitAt feedback');
  assert.equal(rangedTest.impact?.stop, false);

  // Front armor reduces frontal Kogetsu hit.
  const armorTest = new TrainingCombat();
  armorTest.enemies[0].position = {x:0,y:0,z:12};
  armorTest.enemies[0].forward = {x:0,y:0,z:1};
  armorTest.enemies[0].action = {kind:'approach'};
  armorTest.update({...idle,edges:[{action:'press',hand:'main'}]},shoulder);
  for (let t=2;t<=7;t++) armorTest.update(idle,shoulder);
  assert.ok(armorTest.impact.damage < 55, 'Frontal hit should be reduced by front armor');
  assert.equal(armorTest.armoredAt, 7);

  // Meteora triggers a visible blast event.
  const meteoraTest = new TrainingCombat({main:[{kind:'shooter',ammo:'meteora'},null,null,null],sub:[{kind:'shield'},{kind:'grasshopper'},null,null]});
  meteoraTest.enemies[0].position = {x:0,y:0,z:8};
  meteoraTest.update({...idle,edges:[{action:'press',hand:'main'}]},shoulder);
  meteoraTest.update({...idle,edges:[{action:'press',hand:'main'}]},shoulder);
  let sawBlast = false;
  for (let t=3;t<=40;t++) {
    meteoraTest.update(idle,shoulder);
    if (meteoraTest.blasts.length > 0) sawBlast = true;
  }
  assert.ok(sawBlast, 'Meteora must emit a blast event');

  // Border Agent AI: frontal shield blocks normal hits, Iai Senku breaks shield, defeat emits bailoutPillar.
  const agentMatch = new TrainingCombat(undefined, 'agent');
  agentMatch.enemies[0].position = {x:0,y:0,z:8};
  agentMatch.enemies[0].forward = {x:0,y:0,z:1};
  agentMatch.enemies[0].action = {kind:'approach'};
  // Advance 2 ticks so Agent raises frontal shield in sight
  agentMatch.update(idle, shoulder);
  agentMatch.update(idle, shoulder);
  const hpBefore = agentMatch.enemies[0].hp;
  // Iai Senku (85 * 1.4 = 119 > 90 shieldHp) should trigger Guard Break
  agentMatch.update({...idle,edges:[{action:'senku'}]}, shoulder);
  for (let t=1;t<=18;t++) agentMatch.update(idle, shoulder);
  assert.ok(agentMatch.guardBreakAt > 0, 'Iai Senku should break Agent frontal shield');
  assert.equal(agentMatch.enemies[0].hp, hpBefore, 'Shield should absorb the breaking hit');
  // Defeating Agent triggers Bailout light pillar
  agentMatch.enemies[0].hp = 1;
  agentMatch.enemies[0].position = {x:agentMatch.player.position.x,y:agentMatch.player.position.y,z:agentMatch.player.position.z-1.2};
  agentMatch.player.triggers.mainReadyAt = 0;
  agentMatch.update({...idle,edges:[{action:'selectMain',slot:2},{action:'press',hand:'main'}]}, shoulder);
  assert.equal(agentMatch.outcome, 'victory');
  assert.ok(agentMatch.bailoutPillar !== null, 'Defeating Agent must trigger bailout pillar');

  const match = new TrainingCombat();
  assert.equal(match.enemies.length,1);
  match.enemies[0].hp = 0;
  match.update(idle,shoulder);
  assert.equal(match.outcome,'victory');
  console.log('Enemy combat checks passed');
} finally {
  await server.close();
}
