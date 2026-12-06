'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const core = require('../core.js');

const correct = [3, 5, 2, 4, 3];
const low = [3, 5, 1, 4, 3];
const high = [3, 5, 3, 4, 3];

function close(actual, expected, description) {
  assert.ok(Math.abs(actual - expected) < 1e-9,
    `${description || 'value'}: expected ${expected}, got ${actual}`);
}

test('four independently specified lock states', function () {
  const cases = [
    { key: correct, p: 0, boundaries: [7, 5, 8, 6, 7], springs: [11, 13, 10, 12, 11],
      blockers: ['upper', 'upper', 'upper', 'upper', 'upper'], count: 0, turn: false },
    { key: correct, p: 1, boundaries: [10, 10, 10, 10, 10], springs: [8, 8, 8, 8, 8],
      blockers: [null, null, null, null, null], count: 5, turn: true },
    { key: low, p: 1, boundaries: [10, 10, 9, 10, 10], springs: [8, 8, 9, 8, 8],
      blockers: [null, null, 'upper', null, null], count: 4, turn: false },
    { key: high, p: 1, boundaries: [10, 10, 11, 10, 10], springs: [8, 8, 7, 8, 8],
      blockers: [null, null, 'lower', null, null], count: 4, turn: false }
  ];
  for (const fixture of cases) {
    const state = core.sample(fixture.key, fixture.p);
    assert.deepEqual(state.pins.map(pin => pin.boundary), fixture.boundaries);
    assert.deepEqual(state.pins.map(pin => pin.springLength), fixture.springs);
    assert.deepEqual(state.pins.map(pin => pin.blocker), fixture.blockers);
    assert.deepEqual(state.pins.map(pin => pin.index), [1, 2, 3, 4, 5]);
    assert.equal(state.alignedCount, fixture.count);
    assert.equal(state.allAligned, fixture.count === 5);
    assert.equal(state.canTurn, fixture.turn);
  }
});

test('key slopes and tip have independently fixed contact heights', function () {
  const contacts = [
    [-1, 0], [0, 3], [20, 3], [24, 3], [28, 3], [36, 4],
    [48, 5], [60, 3.5], [72, 2], [84, 3], [96, 4],
    [108, 3.5], [120, 3], [124, 3], [128, 1.5], [132, 0], [133, 0]
  ];
  for (const [x, expected] of contacts) close(core.heightAt(correct, x), expected, `x=${x}`);
});

test('translated key contact produces sequential, nonuniform pin motion', function () {
  const frames = [
    [0.25, [3, 0, 0, 0, 0]],
    [0.5, [3.75, 3.125, 0, 0, 0]],
    [0.75, [4.0625, 2.625, 3.6875, 1.125, 0]]
  ];
  for (const [p, expected] of frames) {
    const state = core.sample(correct, p);
    state.pins.forEach((pin, i) => close(pin.lift, expected[i], `p=${p}, pin=${i + 1}`));
    assert.equal(state.canTurn, false);
  }
  // At 25% the first pin has risen to 3, then at 50% it is pushed higher
  // by a different tooth. Scaling final heights by insertion cannot do this.
  assert.ok(core.sample(correct, 0.5).pins[0].lift > 3);
});

test('a pin is still on its support before the key tip reaches it', function () {
  const thresholds = [24 / 132, 48 / 132, 72 / 132, 96 / 132, 120 / 132];
  for (let i = 0; i < thresholds.length; i += 1) {
    assert.equal(core.sample(correct, thresholds[i] - 0.0001).pins[i].lift, 0);
    close(core.sample(correct, thresholds[i]).pins[i].lift, 0);
    assert.ok(core.sample(correct, thresholds[i] + 0.0001).pins[i].lift > 0);
  }
});

test('alignment alone during partial insertion does not permit automatic turning', function () {
  // The five horizontal lands already sit beneath their pins at 99%.
  const partial = core.sample(correct, 0.99);
  assert.equal(partial.allAligned, true);
  assert.equal(partial.alignedCount, 5);
  assert.equal(partial.canTurn, false);
  assert.equal(core.sample(correct, 1).canTurn, true);
});

test('15015 pin positions preserve solid-pin lengths and usable springs', function () {
  let checked = 0;
  for (const key of [correct, low, high]) {
    for (let step = 0; step <= 1000; step += 1) {
      const p = step / 1000;
      const state = core.sample(key, p);
      state.pins.forEach(function (pin, i) {
        assert.ok(pin.lift >= 0 && pin.lift <= 5);
        close(pin.boundary - pin.lift, [7, 5, 8, 6, 7][i]);
        close(pin.upperTop - pin.boundary, 6);
        close(pin.springLength + pin.upperTop, 24);
        assert.ok(pin.springLength >= 5);
        if (pin.x >= 132 * p + 1e-9) assert.equal(pin.lift, 0);
        checked += 1;
      });
    }
  }
  assert.equal(checked, 15015);
});

test('all editable full-insertion keys have exactly one unlocking pattern', function () {
  let turningKeys = 0;
  for (let a = 1; a <= 5; a += 1) {
    for (let b = 1; b <= 5; b += 1) {
      for (let c = 1; c <= 5; c += 1) {
        for (let d = 1; d <= 5; d += 1) {
          for (let e = 1; e <= 5; e += 1) {
            const key = [a, b, c, d, e];
            if (core.sample(key, 1).canTurn) {
              assert.deepEqual(key, [3, 5, 2, 4, 3]);
              turningKeys += 1;
            }
          }
        }
      }
    }
  }
  assert.equal(turningKeys, 1);
});

test('invalid and sparse keys or invalid coordinates are rejected', function () {
  const invalidKeys = [null, '35243', [], [3, 5, 2, 4], [3, 5, 2, 4, 3, 1],
    [3, 5, 0, 4, 3], [3, 5, 6, 4, 3], [3, 5, 2.1, 4, 3],
    [3, 5, '2', 4, 3], [3, 5, NaN, 4, 3], new Array(5)];
  for (const key of invalidKeys) {
    assert.throws(() => core.profile(key));
    assert.throws(() => core.heightAt(key, 24));
    assert.throws(() => core.sample(key, 1));
  }
  for (const p of [-0.01, 1.01, NaN, Infinity, '0.5', null, undefined]) {
    assert.throws(() => core.sample(correct, p));
  }
  for (const x of [NaN, Infinity, '24', null, undefined]) {
    assert.throws(() => core.heightAt(correct, x));
  }
});

test('public geometry cannot mutate constants or the supplied key', function () {
  const input = [3, 5, 2, 4, 3];
  const copy = core.validateKey(input);
  copy[0] = 1;
  const points = core.profile(input);
  points[0].y = 100;
  core.sample(input, 0.5).pins[0].lowerLength = 100;
  assert.deepEqual(input, [3, 5, 2, 4, 3]);
  assert.equal(core.heightAt(input, 0), 3);
  assert.equal(core.sample(input, 0).pins[0].lowerLength, 7);
  assert.throws(() => { core.CORRECT[0] = 1; }, TypeError);
  assert.throws(() => { core.LENGTHS[0] = 1; }, TypeError);
  assert.throws(() => { core.POSITIONS[0] = 1; }, TypeError);
});

test('plain browser script exposes PinCore without a module loader', function () {
  const context = vm.createContext({});
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'core.js'), 'utf8'), context);
  assert.equal(typeof context.PinCore.sample, 'function');
  assert.equal(context.PinCore.sample([3, 5, 2, 4, 3], 1).canTurn, true);
});
