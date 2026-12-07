'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

const withTension = () => core.updateTool(core.createToolState(), { type: 'configure', tension: true });

test('a driver pin must rise by the cut height of the matching key to reach the shear line', function () {
  assert.deepEqual(core.GUN_NEEDED, [3, 5, 2, 4, 3]);
  assert.deepEqual(core.GUN_NEEDED, core.CORRECT);
  assert.deepEqual(core.GUN_JUMPS, { weak: 3, normal: 4, strong: 6 });
});

test('three strengths: weak leaves two or more short, normal leaves only pin 2, strong clears all five', function () {
  const expected = { weak: [1, 3], normal: [1], strong: [] };
  for (const strength of ['weak', 'normal', 'strong']) {
    const shot = core.pickGun(withTension(), strength);
    assert.deepEqual(shot.missed, expected[strength], strength);
    assert.equal(shot.jump, core.GUN_JUMPS[strength]);
    // Every driver pin jumps by the same height.
    assert.deepEqual(shot.peaks, core.LENGTHS.map(length => length + shot.jump));
    // The jump never pushes a driver pin past the top of its spring.
    for (const peak of shot.peaks) assert.ok(peak + core.TOP_LENGTH <= core.CEILING - 2, strength + ': ' + peak);
  }
  assert.ok(expected.weak.length >= 2);
});

test('six cases: strength times tension', function () {
  const cases = [
    ['weak', false, 'dropped', 0], ['normal', false, 'dropped', 0], ['strong', false, 'dropped', 0],
    ['weak', true, 'blocked', 0], ['normal', true, 'blocked', 0], ['strong', true, 'set', 5]
  ];
  for (const [strength, tension, result, count] of cases) {
    const start = tension ? withTension() : core.createToolState();
    const shot = core.pickGun(start, strength);
    const model = core.sampleTool(shot.state);
    assert.equal(shot.result, result, strength + ' ' + tension);
    assert.equal(model.setCount, count, strength + ' ' + tension);
    assert.equal(model.canTurn, count === 5);
    // The key pins are not lifted and nothing is left lifted too far.
    assert.ok(model.pins.every(pin => pin.lift === 0 && !pin.retainedOverset));
    if (count === 5) {
      // The same state as all five set with the pick: each driver pin rests
      // at the shear line with a gap under it.
      assert.deepEqual(shot.state.set, [true, true, true, true, true]);
      assert.deepEqual(model.pins.map(pin => pin.gap), core.GUN_NEEDED);
    }
  }
});

test('a shot from a state where all five already stayed up changes nothing', function () {
  const opened = core.pickGun(withTension(), 'strong').state;
  for (const strength of ['weak', 'normal', 'strong']) {
    const again = core.pickGun(opened, strength);
    assert.equal(again.result, 'kept');
    assert.deepEqual(again.state.set, [true, true, true, true, true]);
  }
});

test('a shot after a partial shot starts over, and driver pins set by the pick do not survive a short shot', function () {
  let state = withTension();
  state = core.updateTool(state, { type: 'contact', selected: 2, inserted: 1, lift: 2 });
  state = core.updateTool(state, { type: 'contact', selected: 2, inserted: 1, lift: 0 });
  assert.equal(core.sampleTool(state).setCount, 1);
  const shot = core.pickGun(state, 'normal');
  assert.equal(shot.result, 'blocked');
  assert.equal(core.sampleTool(shot.state).setCount, 0);
  assert.deepEqual(shot.state.contact, { selected: 2, inserted: 0, lift: 0 });
});

test('turning the force off, a reset, or a change of settings drops the pins that stayed up', function () {
  const opened = core.pickGun(withTension(), 'strong').state;
  assert.equal(core.sampleTool(core.updateTool(opened, { type: 'configure', tension: false })).setCount, 0);
  assert.equal(core.sampleTool(core.updateTool(opened, { type: 'reset' })).setCount, 0);
  assert.equal(core.updateTool(opened, { type: 'reset' }).tension, true);
});

test('the movement of one shot: strike, rise, a pause at the top, then down to where it ends', function () {
  const timing = core.GUN_TIMING;
  const shots = {
    set: core.pickGun(withTension(), 'strong'),
    blocked: core.pickGun(withTension(), 'normal'),
    dropped: core.pickGun(core.createToolState(), 'strong')
  };
  for (const [name, shot] of Object.entries(shots)) {
    assert.deepEqual(core.gunPose(shot, 0).bottoms, [...core.LENGTHS], name);
    assert.equal(core.gunPose(shot, 0).needle, 0);
    assert.equal(core.gunPose(shot, timing.strike).needle, 1);
    assert.equal(core.gunPose(shot, 1).needle, 0);
    // At the top, every driver pin is at its peak for a while.
    const top = (timing.rise + timing.hold) / 2;
    assert.deepEqual(core.gunPose(shot, top).bottoms, shot.peaks, name);
    assert.equal(core.gunPose(shot, top).top, true);
    const end = core.gunPose(shot, 1).bottoms;
    assert.deepEqual(end, name === 'set' ? [10, 10, 10, 10, 10] : [...core.LENGTHS], name);
    // Never higher than the peak, never lower than where the pin started.
    for (let step = 0; step <= 100; step += 1) {
      core.gunPose(shot, step / 100).bottoms.forEach((bottom, i) => {
        assert.ok(bottom <= shot.peaks[i] + 1e-9 && bottom >= core.LENGTHS[i] - 1e-9, name + ' ' + step);
      });
    }
  }
  const kept = core.pickGun(shots.set.state, 'weak');
  assert.deepEqual(core.gunPose(kept, 0.5).bottoms, [10, 10, 10, 10, 10]);
});

test('the pick gun is deterministic and does not change its input', function () {
  const start = withTension();
  const a = core.pickGun(start, 'normal'), b = core.pickGun(start, 'normal');
  assert.deepEqual(a.state, b.state);
  assert.deepEqual(a.missed, b.missed);
  assert.deepEqual(start.set, [false, false, false, false, false]);
  assert.ok(Object.isFrozen(a.state));
  assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'core.js'), 'utf8'), /Math\.random/);
});

test('invalid strengths and progress values are rejected', function () {
  for (const strength of [undefined, '', 'max', 3, 'Strong']) assert.throws(() => core.pickGun(withTension(), strength));
  const shot = core.pickGun(withTension(), 'strong');
  for (const progress of [-0.1, 1.1, NaN, '0.5']) assert.throws(() => core.gunPose(shot, progress));
  assert.throws(() => core.gunPose(null, 0.5));
});
