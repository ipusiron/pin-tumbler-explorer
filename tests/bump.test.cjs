'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

const withTension = () => core.updateTool(core.createToolState(), { type: 'configure', tension: true });

test('the bump key has every cut at the lowest height, and all the way in no break reaches the shear line', function () {
  assert.deepEqual(core.BUMP_KEY, [1, 1, 1, 1, 1]);
  const view = core.bumpSample(1);
  assert.deepEqual(view.pins.map(pin => pin.boundary), [8, 6, 9, 7, 8]);
  assert.ok(view.pins.every(pin => pin.blocker === 'upper'));
  assert.equal(view.canTurn, false);
});

test('the rubber ring holds the key one pin pitch short of all the way in', function () {
  assert.equal(core.BUMP_STEP, core.POSITIONS[1] - core.POSITIONS[0]);
  assert.equal(core.BUMP_STEP, 24);
  assert.ok(Math.abs(core.BUMP_REST - (1 - 24 / core.BUMP_TIP)) < 1e-12);
  // One pitch short, no key pin is pushed past the shear line either.
  assert.ok(core.bumpSample(core.BUMP_REST).pins.every(pin => pin.boundary < core.H));
});

test('the bump key has five cuts and five peaks of one shape, and the blade runs one pitch past the last cut', function () {
  const profile = core.bumpProfile();
  const peaks = profile.filter((point, i) => i > 1 && point.y === core.BUMP_PEAK).map(point => point.x);
  // One peak between each pair of neighbouring cuts, and one behind the last cut.
  assert.deepEqual(peaks, core.POSITIONS.map(x => x + 12));
  assert.equal(core.BUMP_TIP, core.POSITIONS[4] + core.BUMP_STEP + 8);
  // Every cut and the flat behind the fifth peak are as wide and as low.
  for (const x of core.POSITIONS.concat([core.POSITIONS[4] + 24])) {
    assert.ok(profile.some(point => point.x === x - 4 && point.y === 1) && profile.some(point => point.x === x + 4 && point.y === 1), String(x));
  }
  // The profile cannot be changed from outside.
  profile[0].y = 9;
  assert.equal(core.bumpProfile()[0].y, core.BUMP_PEAK);
});

test('one pitch short, every key pin rests low with a peak right in front of it, and a strike lifts all five at the same moment', function () {
  const rest = core.bumpSample(core.BUMP_REST).pins;
  assert.deepEqual(rest.map(pin => pin.lift), [1, 1, 1, 1, 1]);
  // Halfway through the strike every key pin is on the top of a peak at once.
  const half = core.BUMP_REST + (1 - core.BUMP_REST) / 2;
  assert.deepEqual(core.bumpSample(half).pins.map(pin => pin.lift), [3, 3, 3, 3, 3]);
  // At every moment of the strike, all five key pins are at the same height.
  for (let step = 0; step <= 24; step += 1) {
    const lifts = core.bumpSample(core.BUMP_REST + (1 - core.BUMP_REST) * step / 24).pins.map(pin => pin.lift);
    assert.ok(lifts.every(lift => Math.abs(lift - lifts[0]) < 1e-9), step + ': ' + lifts);
  }
  // Below the driver pins the peaks lift a key pin by 2 only: less than the weakest jump.
  assert.ok(core.BUMP_PEAK - 1 <= 3);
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
