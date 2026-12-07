'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

const withTension = () => core.updateTool(core.createToolState(), { type: 'configure', tension: true });

test('the bump key has every cut at the lowest height, and all the way in no break reaches the shear line', function () {
  assert.deepEqual(core.BUMP_KEY, [1, 1, 1, 1, 1]);
  const view = core.sample(core.BUMP_KEY, 1);
  assert.deepEqual(view.pins.map(pin => pin.boundary), [8, 6, 9, 7, 8]);
  assert.ok(view.pins.every(pin => pin.blocker === 'upper'));
  assert.equal(view.canTurn, false);
});

test('the rubber ring holds the key one pin pitch short of all the way in', function () {
  assert.equal(core.BUMP_STEP, core.POSITIONS[1] - core.POSITIONS[0]);
  assert.equal(core.BUMP_STEP, 24);
  assert.ok(Math.abs(core.BUMP_REST - (1 - 24 / core.TIP)) < 1e-12);
  // One pitch short, no key pin is pushed past the shear line either.
  assert.ok(core.sample(core.BUMP_KEY, core.BUMP_REST).pins.every(pin => pin.boundary < core.H));
});

test('a strike from one pin short gives the same results as the pick gun', function () {
  for (const tension of [false, true]) {
    for (const strength of ['weak', 'normal', 'strong']) {
      const start = tension ? withTension() : core.createToolState();
      const bump = core.bumpStrike(start, strength, core.BUMP_REST), gun = core.pickGun(start, strength);
      assert.equal(bump.result, gun.result, strength + ' ' + tension);
      assert.deepEqual(bump.missed, gun.missed);
      assert.deepEqual(bump.state.set, gun.state.set);
    }
  }
  const shot = core.bumpStrike(withTension(), 'strong', core.BUMP_REST);
  assert.equal(shot.result, 'set');
  assert.equal(core.sampleTool(shot.state).canTurn, true);
  assert.deepEqual(core.bumpStrike(withTension(), 'weak', core.BUMP_REST).missed, [1, 3]);
  assert.deepEqual(core.bumpStrike(withTension(), 'normal', core.BUMP_REST).missed, [1]);
});

test('a strike with the key all the way in, or not in the lock, does nothing', function () {
  const start = withTension();
  const full = core.bumpStrike(start, 'strong', 1), out = core.bumpStrike(start, 'strong', 0), half = core.bumpStrike(start, 'strong', 0.5);
  assert.equal(full.result, 'noroom');
  assert.equal(out.result, 'notin');
  assert.equal(half.result, 'notin');
  for (const shot of [full, out, half]) assert.deepEqual(shot.state.set, [false, false, false, false, false]);
  // Driver pins that already stayed up stay up.
  const opened = core.bumpStrike(start, 'strong', core.BUMP_REST).state;
  assert.equal(core.sampleTool(core.bumpStrike(opened, 'weak', 1).state).setCount, 5);
});

test('invalid strikes are rejected', function () {
  for (const position of [-0.1, 1.1, NaN, '1']) assert.throws(() => core.bumpStrike(withTension(), 'strong', position));
  assert.throws(() => core.bumpStrike(withTension(), 'hard', core.BUMP_REST));
  assert.throws(() => core.bumpStrike(null, 'strong', core.BUMP_REST));
});
