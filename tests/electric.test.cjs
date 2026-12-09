'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

const withTension = () => core.updateTool(core.createToolState(), { type: 'configure', tension: true });
const at = (state, lift, inserted = 1) => core.electricContact(state, { inserted, lift });
const sample = state => core.sampleTool(state, undefined, { all: true });

// Shake n times and return the state and, for each shake, the pins that
// stayed up in it (numbered from 1).
function shake(state, n) {
  const order = [];
  for (let i = 0; i < n; i += 1) {
    const result = core.electricShake(state);
    state = result.state;
    if (result.setIndexes.length) order.push(result.setIndexes.map(i => i + 1));
  }
  return { state, order };
}

test('the shake is fixed, and the needle lifts all five key pins together', function () {
  assert.equal(core.ELECTRIC_SHAKE, 4.5);
  const view = sample(at(withTension(), 1.5));
  assert.deepEqual(view.pins.map(pin => pin.lift), [1.5, 1.5, 1.5, 1.5, 1.5]);
  // Sampled as the pick, the same position holds only the selected pin.
  assert.deepEqual(core.sampleTool(at(withTension(), 1.5)).pins.map(pin => pin.lift), [0, 0, 1.5, 0, 0]);
});

test('each shake strikes like one pull of the trigger: when all five driver pins pass the shear line at once, they all stay up', function () {
  const first = core.electricShake(at(withTension(), 1.5));
  assert.deepEqual(first.jumped, [0, 1, 2, 3, 4]);
  assert.deepEqual(first.setIndexes, [0, 1, 2, 3, 4]);
  const view = sample(first.state);
  assert.equal(view.setCount, 5);
  assert.equal(view.canTurn, true);
  // A later shake has nothing left to leave up.
  assert.deepEqual(core.electricShake(first.state).setIndexes, []);
  // Lowered to 0 for turning, the five stay up.
  assert.equal(sample(at(first.state, 0)).canTurn, true);
});

test('with the needle at 0, pin 2 falls short, so the four that pass drop back too; raised a little, all five stay up at once', function () {
  const low = core.electricShake(at(withTension(), 0));
  assert.deepEqual(low.jumped, [0, 2, 3, 4]);
  assert.deepEqual(low.setIndexes, []);
  let result = shake(at(withTension(), 0), 4);
  assert.deepEqual(result.order, []);
  assert.equal(sample(result.state).setCount, 0);
  result = shake(at(result.state, 0.5), 3);
  assert.deepEqual(result.order, [[1, 2, 3, 4, 5]]);
  assert.equal(sample(result.state).canTurn, true);
});

test('the driver pins stay up only when the needle height is at least need - 4.5 for every pin, and never a few at a time', function () {
  for (const [lift, expected] of [[0, 0], [0.25, 0], [0.5, 5], [1, 5], [2, 5]]) {
    const view = sample(shake(at(withTension(), lift), 10).state);
    assert.equal(view.setCount, expected, 'height ' + lift);
  }
});

test('above height 2 the key pin of pin 3 crosses the shear line, nothing stays up, and it stays caught until tension goes off', function () {
  let state = at(withTension(), 2.5);
  let view = sample(state);
  assert.ok(view.pins[2].retainedOverset);
  assert.equal(view.canTurn, false);
  // Nothing stays up while a key pin is across the shear line.
  assert.deepEqual(shake(state, 5).order, []);
  assert.deepEqual(core.electricShake(state).jumped, []);
  // Lowering the needle does not free it.
  view = sample(at(state, 0));
  assert.ok(view.pins[2].retainedOverset);
  // Switching tension off drops every pin.
  view = sample(core.updateTool(state, { type: 'configure', tension: false }));
  assert.equal(view.setCount, 0);
  assert.ok(view.pins.every(pin => !pin.retainedOverset));
});

test('without tension the driver pins jump past the shear line but drop back; with the needle not all the way in, nothing happens', function () {
  const loose = core.electricShake(at(core.createToolState(), 1.5));
  assert.deepEqual(loose.jumped, [0, 1, 2, 3, 4]);
  assert.deepEqual(loose.setIndexes, []);
  assert.equal(sample(loose.state).setCount, 0);
  assert.deepEqual(shake(at(withTension(), 0, 0.5), 10).order, []);
  assert.deepEqual(core.electricShake(at(withTension(), 0, 0.5)).jumped, []);
  // A needle that is not all the way in does not lift the key pins.
  assert.deepEqual(sample(at(withTension(), 3, 0.5)).pins.map(pin => pin.lift), [0, 0, 0, 0, 0]);
});

test('taking the needle out or lowering it keeps the driver pins that stayed up; a reset drops them', function () {
  const state = shake(at(withTension(), 1.5), 5).state;
  assert.equal(sample(at(state, 0, 0)).setCount, 5);
  assert.equal(sample(at(state, 0.5)).setCount, 5);
  assert.equal(sample(core.updateTool(state, { type: 'reset' })).setCount, 0);
});

test('the electric model is deterministic and does not change its input', function () {
  const start = at(withTension(), 0);
  const a = shake(start, 5), b = shake(start, 5);
  assert.deepEqual(a.order, b.order);
  assert.deepEqual(start.set, [false, false, false, false, false]);
  assert.ok(Object.isFrozen(core.electricShake(start).state));
  assert.ok(Object.isFrozen(core.electricShake(start)));
  assert.throws(() => core.electricContact(start, { inserted: 1, lift: 6 }));
  assert.throws(() => core.electricContact(start, { inserted: 2, lift: 1 }));
  assert.throws(() => core.electricContact(start, null));
});

test('a shaking tip outside the lock does not go in; once it is partly in, it moves freely', function () {
  const go = (current, target, on) => core.electricInsertion(current, target, on);
  // Outside and shaking: it will not go in, and that is reported.
  assert.deepEqual({ ...go(0, 0.5, true) }, { inserted: 0, blocked: true });
  assert.deepEqual({ ...go(0, 1, true) }, { inserted: 0, blocked: true });
  // Switched off, it goes in.
  assert.deepEqual({ ...go(0, 1, false) }, { inserted: 1, blocked: false });
  // Partly in and shaking: further in, back out, and all the way out.
  assert.deepEqual({ ...go(0.25, 1, true) }, { inserted: 1, blocked: false });
  assert.deepEqual({ ...go(1, 0.5, true) }, { inserted: 0.5, blocked: false });
  assert.deepEqual({ ...go(0.5, 0, true) }, { inserted: 0, blocked: false });
  for (const bad of [[-0.1, 0.5, true], [0, 1.1, true], [0, 0.5, 'on']]) assert.throws(() => go(...bad));
});
