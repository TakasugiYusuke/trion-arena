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
    enemy.position = {x:6,y:0,z:-8};
    const chest = {x:6,y:1.25,z:8};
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
    combat.enemies[0].position = {x:0,y:0,z:0};
    for (let tick=1; tick<=120; tick++)
      combat.update({...idle,moveX:dodge && tick>=5 ? 1 : 0},shoulder);
    assert.equal(combat.player.trion,dodge ? 1000 : 952);
  }
  const covered = new TrainingCombat(undefined,'bamster');
  covered.player.position = {x:6,y:0,z:5};
  covered.shells.push({ray:{origin:{x:6,y:1,z:-5},direction:{x:0,y:0,z:1}},remaining:32});
  for (let tick=1; tick<=50; tick++) covered.update(idle,shoulder);
  assert.equal(covered.player.trion,1000);
  assert.equal(covered.shells.length,0);

  const kills = [];
  const duel = new TrainingCombat(undefined,'bamster',event=>kills.push(event.enemy));
  duel.enemies[0].position = {x:0,y:0,z:10};
  duel.enemies[0].hp = 1;
  duel.update({...idle,edges:[{action:'press',hand:'main'}]},shoulder);
  for (let tick=2;tick<7;tick++) duel.update(idle,shoulder);
  assert.equal(duel.enemies[0].hp,1);
  duel.update(idle,shoulder);
  assert.equal(duel.impact?.tick,7);
  assert.equal(duel.impact?.heavy,false);
  assert.equal(duel.impact?.damage,55);
  assert.ok(duel.impact.point.z < 12);
  assert.equal(duel.outcome,'victory');
  assert.deepEqual(kills,[2]);
  // After a poke, watch the retreat and evade the committed charge.
  const challenge = new TrainingCombat();
  const attacker = challenge.enemies[0];
  challenge.enemies = [attacker];
  attacker.position = {x:0,y:0,z:10};
  let chargeWarning, chargeContact, startPosition, recoveryPosition, beforeCharge;
  for (let tick=1;tick<300;tick++) {
    const dodge = chargeWarning !== undefined && chargeContact === undefined && tick-chargeWarning>=28;
    challenge.update({...idle,moveX:dodge ? 1 : 0,dash:dodge},shoulder);
    if (tick===54) startPosition = attacker.position;
    if (attacker.action.kind==='windup' && attacker.action.endsAt-tick===75) {
      chargeWarning=tick;
      assert.ok(attacker.position.z < startPosition.z);
      beforeCharge=challenge.player.trion;
    }
    if (chargeWarning && !chargeContact && attacker.action.kind==='recovery') {
      chargeContact=tick;
      assert.equal(tick-chargeWarning,75);
      assert.equal(attacker.action.endsAt-tick,90);
      assert.equal(challenge.player.trion,beforeCharge);
      recoveryPosition=attacker.position;
    }
    if (chargeContact && tick-chargeContact<90) assert.deepEqual(attacker.position,recoveryPosition);
    if (chargeContact && tick===chargeContact+90) break;
  }
  assert.ok(chargeContact);
  const match = new TrainingCombat();
  assert.equal(match.enemies.length,1);
  match.enemies[0].hp = 0;
  match.update(idle,shoulder);
  assert.equal(match.outcome,'victory');
  console.log('Enemy combat checks passed');
} finally {
  await server.close();
}
