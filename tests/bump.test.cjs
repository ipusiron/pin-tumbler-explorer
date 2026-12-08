'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

const withTension = () => core.updateTool(core.createToolState(), { type: 'configure', tension: true });

test('the bump key has every cut at the lowest height, and in the lock no break reaches the shear line', function () {
  assert.deepEqual(core.BUMP_KEY, [1, 1, 1, 1, 1]);
  for (const squeeze of [0, 0.5, 1]) {
    const view = core.bumpSample(1, squeeze);
    assert.ok(view.pins.every(pin => pin.blocker === 'upper' || pin.boundary > core.H), String(squeeze));
  }
  assert.ok(core.bumpSample(1).pins.every(pin => pin.boundary < core.H));
});

test('the bump key has five cuts and five peaks of one shape, and its shoulder and tip are filed down', function () {
  const profile = core.bumpProfile();
  const peaks = profile.filter((point, i) => i > 1 && point.y === core.BUMP_PEAK).map(point => point.x);
  // One peak between each pair of neighbouring cuts, and one behind the last cut.
  assert.deepEqual(peaks, core.POSITIONS.map(x => x + 12));
  // The cuts are cut like those of any key: the flat bottoms are as wide.
  assert.equal(core.BUMP_FLAT, core.CUT_FLAT);
  assert.ok(core.profile([1, 1, 1, 1, 1]).some(point => point.x === core.POSITIONS[0] - core.CUT_FLAT));
  // Resting in the lock, the key is in far enough that the pins are off the flat bottoms,
  // and never further in than the filing lets it go.
  assert.ok(core.BUMP_HOLD > core.BUMP_FLAT && core.BUMP_HOLD + core.BUMP_CRUSH <= core.BUMP_SHAVE);
  // Every cut is as wide and as low.
  for (const x of core.POSITIONS) {
    assert.ok(profile.some(point => point.x === x - core.BUMP_FLAT && point.y === 1) && profile.some(point => point.x === x + core.BUMP_FLAT && point.y === 1), String(x));
  }
  // The shoulder is filed back, and so is the tip (it ran to 152 before filing).
  assert.equal(profile[0].x, -core.BUMP_SHAVE);
  assert.equal(core.BUMP_TIP, 152 - core.BUMP_SHAVE);
  assert.equal(profile[profile.length - 1].x, core.BUMP_TIP);
  // Scale: one pitch (24) is about 4 mm; the filing, the ring, and how far
  // it is squeezed stay under a few millimetres, and the squeeze under 1 mm.
  const mm = units => units * 4 / 24;
  assert.ok(mm(core.BUMP_SHAVE) < 1.5 && mm(core.BUMP_CRUSH) < 1);
  assert.ok(core.BUMP_HOLD + core.BUMP_CRUSH <= core.BUMP_SHAVE, 'the ring never gets thinner than nothing');
  // The profile cannot be changed from outside.
  profile[0].y = 9;
  assert.equal(core.bumpProfile()[0].y, core.BUMP_PEAK);
});

test('in the lock, every key pin rests a little way up the ramp of its own cut, and a strike lifts all five at the same moment', function () {
  const rest = core.bumpSample(1).pins.map(pin => pin.lift);
  // A little way up the ramp: above the bottom of the cut, below the peak.
  assert.ok(rest.every(lift => lift > 1 && lift < core.BUMP_PEAK), String(rest));
  assert.ok(Math.abs(core.bumpSample(1).offset - core.BUMP_HOLD) < 1e-12);
  // The key moves in a little, and every key pin climbs its ramp.
  const hit = core.bumpSample(1, 1).pins.map(pin => pin.lift);
  assert.ok(Math.abs(core.bumpSample(1, 1).offset - (core.BUMP_HOLD + core.BUMP_CRUSH)) < 1e-12);
  hit.forEach((lift, i) => assert.ok(lift > rest[i] && lift < core.BUMP_PEAK, i + ': ' + lift));
  // At every moment of the strike, all five key pins are at the same height.
  for (let step = 0; step <= 12; step += 1) {
    const lifts = core.bumpSample(1, step / 12).pins.map(pin => pin.lift);
    assert.ok(lifts.every(lift => Math.abs(lift - lifts[0]) < 1e-9), step + ': ' + lifts);
  }
  // Out of the lock, nothing touches the pins; only a key in the lock can be squeezed.
  assert.deepEqual(core.bumpSample(0).pins.map(pin => pin.lift), [0, 0, 0, 0, 0]);
  assert.throws(() => core.bumpSample(0.5, 0.5));
  for (const bad of [-0.1, 1.1, NaN]) assert.throws(() => core.bumpSample(bad));
  assert.throws(() => core.bumpSample(1, 2));
});

test('a strike on a key resting in the lock gives the same results as the pick gun', function () {
  for (const tension of [false, true]) {
    for (const strength of ['weak', 'normal', 'strong']) {
      const start = tension ? withTension() : core.createToolState();
      const bump = core.bumpStrike(start, strength, 1), gun = core.pickGun(start, strength);
      assert.equal(bump.result, gun.result, strength + ' ' + tension);
      assert.deepEqual(bump.missed, gun.missed);
      assert.deepEqual(bump.state.set, gun.state.set);
    }
  }
  const shot = core.bumpStrike(withTension(), 'strong', 1);
  assert.equal(shot.result, 'set');
  assert.equal(core.sampleTool(shot.state).canTurn, true);
  assert.deepEqual(core.bumpStrike(withTension(), 'weak', 1).missed, [1, 3]);
  assert.deepEqual(core.bumpStrike(withTension(), 'normal', 1).missed, [1]);
});

test('a strike on a key that is not in the lock does nothing', function () {
  const start = withTension();
  for (const position of [0, 0.5]) {
    const shot = core.bumpStrike(start, 'strong', position);
    assert.equal(shot.result, 'notin');
    assert.deepEqual(shot.state.set, [false, false, false, false, false]);
  }
});

test('invalid strikes are rejected', function () {
  for (const position of [-0.1, 1.1, NaN, '1']) assert.throws(() => core.bumpStrike(withTension(), 'strong', position));
  assert.throws(() => core.bumpStrike(withTension(), 'hard', 1));
  assert.throws(() => core.bumpStrike(null, 'strong', 1));
});

test('the bump hammer is one shape everywhere: a head along the key on a handle that hangs straight down, with a grip', function () {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'diagrams.js'), 'utf8');
  const fn = source.slice(source.indexOf('function bumpHammer('), source.indexOf('function crossBadge('));
  for (const part of ["part + '-handle'", "part + '-grip'", "part + '-head'", "part + '-face'"]) assert.ok(fn.includes(part), part);
  // It swings about the bottom of the grip.
  assert.match(fn, /rotate\(' \+ n\(-angle\) \+ ' ' \+ n\(pivotX\) \+ ' ' \+ n\(pivotY\)/);
  // The tool tab and both learning diagrams use it, and the old slanting handle is gone.
  assert.equal((source.match(/bumpHammer\((g|svg), /g) || []).length, 2);
  assert.match(source, /bumpHammer\(g, bowLeft - 2, cy, 1, 12 \* clamp/);
  assert.doesNotMatch(source, /bump-hammer-handle'|'#7a5a3a'/);
});
