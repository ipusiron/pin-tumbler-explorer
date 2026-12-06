'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const core = require('../core.js');

function contact(state, selected, lift, inserted = 1) {
  return core.updateTool(state, { type: 'contact', selected, inserted, lift });
}

function close(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-9, `expected ${expected}, got ${actual}`);
}

function allSet(options = {}) {
  let state = core.createToolState({ tension: true, ...options });
  // Independently specified for layout a, clockwise tension.
  for (const [pin, lift] of [[2, 2], [4, 3], [1, 5], [0, 3], [3, 4]]) {
    state = contact(state, pin, lift);
    state = contact(state, pin, 0, 0);
  }
  return state;
}

test('initial state is unretained and no tension reproduces single-pin support', function () {
  let state = core.createToolState();
  assert.deepEqual(state.contact, { selected: 2, inserted: 0, lift: 0 });
  assert.deepEqual(state.set, [false, false, false, false, false]);
  assert.deepEqual(state.overset, [null, null, null, null, null]);
  const resting = core.sampleTool(state);
  assert.deepEqual(resting.pins.map(pin => pin.boundary), [7, 5, 8, 6, 7]);
  assert.equal(resting.bindingIndex, null);
  assert.equal(resting.travel, 0);
  state = contact(state, 2, 2);
  let view = core.sampleTool(state);
  assert.deepEqual(view.pins.map(pin => pin.lift), [0, 0, 2, 0, 0]);
  assert.equal(view.pins[2].aligned, true);
  assert.equal(view.setCount, 0);
  assert.equal(view.canTurn, false);
  state = contact(state, 2, 0);
  view = core.sampleTool(state);
  assert.equal(view.pins[2].upperBottom, 8);
  assert.equal(view.pins[2].upperTop, 14);
  assert.equal(view.pins[2].springLength, 10);
  state = contact(state, 2, 2, 0.999);
  assert.equal(core.sampleTool(state).pins[2].lift, 0);
});

test('only the binding pin can be retained and insertion must be complete', function () {
  let state = core.createToolState({ tension: true });
  let view = core.sampleTool(state);
  assert.equal(view.bindingIndex, 2);
  close(view.travel, 0.6);
  state = contact(state, 0, 3);
  assert.equal(core.sampleTool(state).pins[0].aligned, true);
  assert.equal(core.sampleTool(state).setCount, 0);
  state = contact(state, 0, 0, 0);
  assert.equal(core.sampleTool(state).pins[0].upperBottom, 7);
  state = contact(state, 2, 2, 0.999);
  assert.equal(core.sampleTool(state).setCount, 0);
  state = contact(state, 2, 2);
  view = core.sampleTool(state);
  assert.equal(view.setCount, 1);
  assert.equal(view.pins[2].set, true);
  assert.equal(view.bindingIndex, 4);
  close(view.travel, 0.8);
});

test('a set upper pin stays at the shear line while the unsupported lower pin falls', function () {
  let state = contact(core.createToolState({ tension: true }), 2, 2);
  for (const next of [
    { selected: 2, inserted: 1, lift: 0 },
    { selected: 2, inserted: 0, lift: 2 },
    { selected: 4, inserted: 1, lift: 0 }
  ]) {
    const released = core.updateTool(state, { type: 'contact', ...next });
    const pin = core.sampleTool(released).pins[2];
    assert.equal(pin.set, true);
    assert.equal(pin.lift, 0);
    assert.equal(pin.boundary, 8);
    assert.equal(pin.lowerLength, 8);
    assert.equal(pin.upperBottom, 10);
    assert.equal(pin.upperTop, 16);
    assert.equal(pin.springLength, 8);
    assert.equal(pin.gap, 2);
    assert.equal(pin.blocker, null);
  }
  state = contact(state, 2, 1);
  const partlySupported = core.sampleTool(state).pins[2];
  assert.equal(partlySupported.boundary, 9);
  assert.equal(partlySupported.upperBottom, 10);
  assert.equal(partlySupported.gap, 1);
});

test('tension, direction, and layout changes release retention without recapturing it', function () {
  const retained = contact(core.createToolState({ tension: true }), 2, 2);
  for (const action of [
    { type: 'configure', tension: false },
    { type: 'configure', direction: 'ccw' },
    { type: 'configure', layout: 'b' }
  ]) {
    let state = core.updateTool(retained, action);
    assert.equal(core.sampleTool(state).setCount, 0);
    assert.deepEqual(state.overset, [null, null, null, null, null]);
    state = contact(state, 2, 0, 0);
    assert.equal(core.sampleTool(state).pins[2].upperBottom, 8);
  }
  const unchanged = core.updateTool(retained, { type: 'configure', tension: true, direction: 'cw', layout: 'a' });
  assert.equal(core.sampleTool(unchanged).setCount, 1);
});

test('direction and fixed hole layout determine four distinct binding sequences', function () {
  const fixtures = [
    { layout: 'a', direction: 'cw', order: [2, 4, 1, 0, 3], travel: [0.6, 0.8, 0.9, 1.25, 1.35] },
    { layout: 'a', direction: 'ccw', order: [3, 0, 1, 4, 2], travel: [0.65, 0.75, 1.1, 1.2, 1.4] },
    { layout: 'b', direction: 'cw', order: [3, 0, 2, 4, 1], travel: [0.65, 0.7, 0.95, 1.15, 1.4] },
    { layout: 'b', direction: 'ccw', order: [1, 4, 2, 0, 3], travel: [0.6, 0.85, 1.05, 1.3, 1.35] }
  ];
  const heights = [3, 5, 2, 4, 3];
  for (const fixture of fixtures) {
    let state = core.createToolState({ tension: true, layout: fixture.layout, direction: fixture.direction });
    let previousTravel = 0;
    fixture.order.forEach(function (pin, position) {
      const view = core.sampleTool(state);
      assert.equal(view.bindingIndex, pin);
      close(view.travel, fixture.travel[position]);
      assert.ok(view.travel >= previousTravel, 'Setting a pin must not reverse plate travel.');
      previousTravel = view.travel;
      assert.equal(view.setCount, position);
      state = contact(state, pin, heights[pin]);
      state = contact(state, pin, 0, 0);
    });
    const final = core.sampleTool(state);
    assert.equal(final.bindingIndex, null);
    assert.equal(final.setCount, 5);
    assert.equal(final.canTurn, true);
    assert.ok(final.travel >= previousTravel, 'Releasing the final pin must not reverse plate travel.');
    close(final.travel, 1.4);
  }
});

test('all five upper pins must be set and no pin may cross the shear line to turn', function () {
  let state = core.createToolState({ tension: true });
  for (const [pin, lift] of [[2, 2], [4, 3], [1, 5], [0, 3]]) state = contact(state, pin, lift);
  assert.equal(core.sampleTool(state).setCount, 4);
  assert.equal(core.sampleTool(state).canTurn, false);
  state = contact(state, 3, 4);
  state = contact(state, 3, 0, 0);
  const complete = core.sampleTool(state);
  assert.equal(complete.canTurn, true);
  assert.deepEqual(complete.pins.map(pin => pin.lift), [0, 0, 0, 0, 0]);
  assert.deepEqual(complete.pins.map(pin => pin.upperBottom), [10, 10, 10, 10, 10]);
  assert.deepEqual(complete.pins.map(pin => pin.gap), [3, 5, 2, 4, 3]);
  // Previewing an excessive lift must also block rotation, even without committing an action.
  assert.equal(core.sampleTool(state, { selected: 0, inserted: 1, lift: 3.5 }).canTurn, false);
  assert.equal(core.sampleTool(state).canTurn, true);
});

test('an overset binding pin remains caught until tension is released', function () {
  let state = contact(core.createToolState({ tension: true }), 2, 2.5);
  assert.equal(state.set[2], false);
  assert.equal(state.overset[2], 2.5);
  for (const pose of [
    { selected: 2, inserted: 1, lift: 0 },
    { selected: 2, inserted: 0, lift: 0 },
    { selected: 0, inserted: 1, lift: 3 }
  ]) {
    state = core.updateTool(state, { type: 'contact', ...pose });
    const view = core.sampleTool(state);
    const pin = view.pins[2];
    assert.equal(pin.set, false);
    assert.equal(pin.overset, true);
    assert.equal(pin.retainedOverset, true);
    assert.equal(pin.boundary, 10.5);
    assert.equal(pin.upperBottom, 10.5);
    assert.equal(pin.blocker, 'lower');
    assert.equal(view.bindingIndex, 2);
    assert.equal(view.canTurn, false);
  }
  state = core.updateTool(state, { type: 'configure', tension: false });
  const released = core.sampleTool(state).pins[2];
  assert.equal(released.retainedOverset, false);
  assert.equal(released.lift, 0);
  assert.equal(released.upperBottom, 8);
});

test('overlifting a nonbinding pin does not retain it or count as a set', function () {
  let state = contact(core.createToolState({ tension: true }), 0, 4);
  let view = core.sampleTool(state);
  assert.equal(view.pins[0].overset, true);
  assert.equal(view.pins[0].retainedOverset, false);
  assert.equal(view.pins[0].set, false);
  assert.equal(view.canTurn, false);
  state = contact(state, 0, 0, 0);
  view = core.sampleTool(state);
  assert.equal(view.pins[0].overset, false);
  assert.equal(view.pins[0].upperBottom, 7);
});

test('overlifting a previously set pin loses that set and prevents rotation', function () {
  let state = allSet();
  assert.equal(core.sampleTool(state).canTurn, true);
  state = contact(state, 0, 4);
  state = contact(state, 0, 0, 0);
  const view = core.sampleTool(state);
  assert.equal(view.setCount, 4);
  assert.equal(view.pins[0].set, false);
  assert.equal(view.pins[0].retainedOverset, true);
  assert.equal(view.pins[0].boundary, 11);
  assert.equal(view.canTurn, false);
});

test('reset removes set and overset retention while preserving selected settings', function () {
  const initial = core.createToolState({ tension: true, direction: 'ccw', layout: 'b' });
  let state = contact(initial, 1, 5);
  state = contact(state, 4, 4);
  assert.equal(core.sampleTool(state).setCount, 1);
  assert.equal(state.overset[4], 4);
  state = core.updateTool(state, { type: 'reset' });
  assert.deepEqual(state, initial);
});

test('sampling and state updates do not mutate supplied data or frozen geometry', function () {
  const state = core.createToolState({ tension: true });
  const before = JSON.stringify(state);
  const pose = { selected: 2, inserted: 1, lift: 2 };
  core.sampleTool(state, pose);
  const next = core.updateTool(state, { type: 'contact', ...pose });
  assert.equal(JSON.stringify(state), before);
  assert.notEqual(next, state);
  assert.equal(state.set[2], false);
  assert.equal(next.set[2], true);
  const view = core.sampleTool(next);
  view.offsets[0] = 100;
  view.pins[2].upperBottom = 100;
  view.contact.lift = 100;
  assert.equal(core.sampleTool(next).offsets[0], -0.25);
  assert.equal(core.sampleTool(next).pins[2].upperBottom, 10);
  assert.equal(core.sampleTool(next).contact.lift, 2);
  assert.throws(() => { next.set[0] = true; }, TypeError);
  assert.throws(() => { core.TOOL_OFFSETS.a[0] = 100; }, TypeError);
});

test('invalid settings, contacts, actions, and inconsistent retention are rejected', function () {
  for (const options of [null, [], { tension: 1 }, { direction: 'left' }, { layout: 'c' }, { tension: undefined }]) {
    assert.throws(() => core.createToolState(options));
  }
  const state = core.createToolState({ tension: true });
  const pose = { selected: 2, inserted: 1, lift: 2 };
  const badPoses = [null, [], {},
    ...[-1, 5, 0.5, '2', NaN].map(selected => ({ ...pose, selected })),
    ...[-0.1, 1.1, '1', NaN, Infinity].map(inserted => ({ ...pose, inserted })),
    ...[-0.1, 5.1, '2', NaN, Infinity].map(lift => ({ ...pose, lift }))];
  for (const bad of badPoses) {
    assert.throws(() => core.sampleTool(state, bad));
    assert.throws(() => core.updateTool(state, { type: 'contact', ...bad }));
  }
  for (const action of [null, [], {}, { type: 'turn' }, { type: 'configure', direction: null }, { type: 'configure', tension: 'on' }]) {
    assert.throws(() => core.updateTool(state, action));
  }
  for (const bad of [null, {}, { ...state, set: [] }, { ...state, overset: new Array(5) },
    { ...state, set: [false, false, true, false, false], overset: [null, null, 2.5, null, null] },
    { ...state, tension: false, set: [false, false, true, false, false] },
    { ...state, overset: [null, null, 2, null, null] }]) {
    assert.throws(() => core.sampleTool(bad));
    assert.throws(() => core.updateTool(bad, { type: 'reset' }));
  }
});
