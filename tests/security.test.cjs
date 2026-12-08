'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../core.js');

const SP = core.SECURITY_PIN;
const need = i => core.H - core.LENGTHS[i];
const start = (security, options = {}) => core.createToolState({ security, tension: true, ...options });
const contact = (state, pin, lift) => core.updateTool(state, { type: 'contact', selected: pin, inserted: 1, lift });
// Push a pin up to the height where its break meets the shear line, then lower the pick.
const setPin = (state, pin) => contact(contact(state, pin, need(pin)), pin, 0);

test('the anti-picking pins: only pin 2, the same length, and a waist of half the width', () => {
  assert.equal(SP, 1);
  assert.deepEqual(Object.keys(core.SECURITY_SHAPES), ['spool', 'mushroom']);
  for (const kind of ['spool', 'mushroom']) {
    const outline = core.securityOutline(kind);
    assert.deepEqual([outline[0].y, outline[outline.length - 1].y], [0, core.TOP_LENGTH]);
    assert.equal(core.securityWidth(kind, 0.2), 1);
    assert.equal(core.securityWidth(kind, 2.5), 0.5);
    assert.equal(core.securityWidth(kind, 5), 1);
  }
  // The spool steps in; the mushroom narrows along a slope.
  assert.equal(core.securityWidth('spool', 1), 1);
  assert.equal(core.securityWidth('mushroom', 1), 0.75);
  assert.deepEqual(core.securityOutline(null), [{ y: 0, w: 1 }, { y: core.TOP_LENGTH, w: 1 }]);
  assert.throws(() => core.createToolState({ security: 'serrated' }), RangeError);
  // Before the pick goes in, the wide part above the waist is at the shear line.
  const model = core.sampleTool(start('spool'));
  assert.equal(model.pins[SP].atShear, 'head');
  assert.equal(model.pins[SP].shape, 'spool');
  assert.equal(model.pins[0].shape, null);
});

test('the matching key lifts every break to the shear line; the waist is never there', () => {
  // The key tab has no anti-picking pins, but the same key heights put the
  // break of pin 2 at the shear line, where the waist is not.
  const r = core.H - core.sample(core.CORRECT, 1).pins[SP].boundary;
  assert.equal(r, 0);
  assert.equal(core.securityWidth('spool', r), 1);
});

for (const kind of ['spool', 'mushroom']) {
  test(kind + ': the waist catches at the shear line (false set), and the plug turns a little further', () => {
    let s = setPin(setPin(start(kind), 2), 4);
    let m = core.sampleTool(s);
    assert.equal(m.bindingIndex, SP);
    // Below the waist nothing special happens.
    s = contact(s, SP, 1);
    assert.deepEqual([s.caught, core.sampleTool(s).pins[SP].atShear], [false, 'head']);
    // The waist reaches the shear line: pin 2 is caught, and pin 1 is pinched next.
    s = contact(s, SP, 2);
    m = core.sampleTool(s);
    assert.deepEqual([s.caught, m.falseSet, m.counter, m.bindingIndex, m.setCount], [true, true, false, 0, 2]);
    assert.equal(m.pins[SP].atShear, 'waist');
    assert.ok(m.pins[SP].blocker === 'upper');
    // Lowered, the driver pin stays with its waist at the shear line, and its
    // gap is not the green gap of a pin that stayed up.
    s = contact(s, SP, 0);
    m = core.sampleTool(s);
    assert.equal(m.pins[SP].upperBottom, core.H - core.SECURITY_SHAPES[kind].neck);
    assert.equal(m.pins[SP].set, false);
    assert.equal(m.pins[SP].caught, true);
    // The plug has turned only until pin 1 stops it.
    assert.ok(m.extra > 0 && m.extra < 1);
    // With pins 1 and 4 up, pin 2 is pinched again, and the plug has turned the full amount.
    s = setPin(setPin(s, 0), 3);
    m = core.sampleTool(s);
    assert.deepEqual([m.setCount, m.bindingIndex, m.extra, m.canTurn], [4, SP, 1, false]);
  });

  test(kind + ': pushed further, the wide part below the waist pushes the plug back (counter-rotation), and pins drop', () => {
    let s = setPin(setPin(start(kind), 2), 4);
    s = contact(contact(s, SP, 2), SP, 0);
    s = setPin(setPin(s, 0), 3);
    // Counter-rotation: the plug goes back to where a standard pin 2 would stop it.
    s = contact(s, SP, 4.5);
    let m = core.sampleTool(s);
    assert.deepEqual([m.caught, m.counter, m.falseSet, m.extra], [true, true, false, 0]);
    assert.deepEqual(s.set, [false, false, true, false, true]);
    // The break reaches the shear line: pin 2 stays up like a standard pin.
    s = contact(s, SP, need(SP));
    m = core.sampleTool(s);
    assert.deepEqual([s.caught, s.set[SP], m.bindingIndex], [false, true, 0]);
    s = setPin(setPin(contact(s, SP, 0), 0), 3);
    assert.equal(core.sampleTool(s).canTurn, true);
  });
}

test('the spool goes back at once; the mushroom goes back little by little, so pins drop one at a time', () => {
  const caught = kind => setPin(setPin(contact(contact(setPin(setPin(start(kind), 2), 4), SP, 2), SP, 0), 0), 3);
  const at = (kind, lift) => { const s = contact(caught(kind), SP, lift); return [core.sampleTool(s).extra, s.set.map(Number).join('')]; };
  // Spool: just past the waist, the plug is all the way back, and pins 1 and 4 drop together.
  assert.deepEqual(at('spool', 3.6), [0, '00101']);
  // Mushroom: on the slope, the plug goes back part of the way; pin 4 drops before pin 1.
  const [extra36, set36] = at('mushroom', 3.6);
  assert.ok(extra36 > 0.8 && extra36 < 1);
  assert.equal(set36, '10111');
  assert.equal(at('mushroom', 4)[1], '10101');
  assert.deepEqual(at('mushroom', 4.5), [0, '00101']);
});

test('pushed straight to the break while pinched, pin 2 stays up; lifted while another pin is pinched, it does not catch', () => {
  let s = setPin(setPin(start('spool'), 2), 4);
  s = contact(s, SP, need(SP));
  assert.deepEqual([s.caught, s.set[SP]], [false, true]);
  // Before pins 3 and 5 are up, pin 3 is pinched: lifting pin 2 does nothing lasting.
  s = contact(start('spool'), SP, 2);
  assert.equal(s.caught, false);
  s = contact(s, SP, 0);
  assert.deepEqual([s.caught, s.set.some(Boolean)], [false, false]);
});

test('other turning directions and offsets: the pins that were set later drop on counter-rotation', () => {
  // Counterclockwise: the order is 4, 1, 2, 5, 3, so pins 5 and 3 drop.
  let s = start('spool', { direction: 'ccw' });
  const order = [];
  for (let step = 0; step < 6 && !core.sampleTool(s).canTurn; step += 1) {
    const b = core.sampleTool(s).bindingIndex;
    order.push(b + 1);
    if (b === SP && !s.caught) s = contact(contact(s, SP, 2), SP, 0);
    else if (b === SP) s = contact(s, SP, 4);
    else s = setPin(s, b);
  }
  assert.deepEqual(order, [4, 1, 2, 5, 3, 2]);
  assert.deepEqual(s.set, [true, false, false, true, false]);
  // Pattern B: pin 2 is pinched last, so nothing drops.
  s = start('spool', { layout: 'b' });
  for (const pin of [3, 0, 2, 4]) s = setPin(s, pin);
  s = contact(contact(s, SP, 2), SP, 4);
  assert.deepEqual(s.set, [true, false, true, true, true]);
  assert.equal(core.sampleTool(contact(s, SP, need(SP))).canTurn, true);
});

test('releasing the tension, changing the lock, or resetting clears the caught pin', () => {
  let s = contact(setPin(setPin(start('mushroom'), 2), 4), SP, 2);
  assert.equal(s.caught, true);
  assert.equal(core.updateTool(s, { type: 'configure', tension: false }).caught, false);
  assert.equal(core.updateTool(s, { type: 'configure', security: 'spool' }).caught, false);
  assert.equal(core.updateTool(s, { type: 'configure', security: null }).security, null);
  assert.equal(core.updateTool(s, { type: 'reset' }).caught, false);
  assert.throws(() => core.updateTool({ ...s, tension: false }, { type: 'reset' }), RangeError);
});

test('the same operations give the same results, and no randomness is used', () => {
  const run = () => {
    let s = start('mushroom');
    for (const [pin, lift] of [[2, 2], [2, 0], [4, 3], [4, 0], [1, 2], [1, 0], [0, 3], [0, 0], [3, 4], [3, 0], [1, 3.8]]) s = contact(s, pin, lift);
    return JSON.stringify(core.sampleTool(s));
  };
  assert.equal(run(), run());
  assert.doesNotMatch(require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'core.js'), 'utf8'), /Math\.random/);
});

test('without an anti-picking pin, the pick, the pick gun, the electric pick gun, and the bump key behave as before', () => {
  let s = core.createToolState({ tension: true });
  const order = [];
  for (let step = 0; step < 5; step += 1) { const b = core.sampleTool(s).bindingIndex; order.push(b + 1); s = setPin(s, b); }
  assert.deepEqual(order, [3, 5, 2, 1, 4]);
  assert.equal(core.sampleTool(s).canTurn, true);
  const plain = core.createToolState({ tension: true });
  assert.deepEqual(['weak', 'normal', 'strong'].map(k => core.pickGun(plain, k).result), ['blocked', 'blocked', 'set']);
  assert.deepEqual(['weak', 'normal', 'strong'].map(k => core.bumpStrike(plain, k, 1).result), ['blocked', 'blocked', 'set']);
  const model = core.sampleTool(plain);
  assert.deepEqual([model.security, model.caught, model.extra], [null, false, 0]);
  assert.ok(model.pins.every(pin => pin.shape === null && pin.caught === false));
});

test('without tension, no pin is pinched with an anti-picking pin either', () => {
  for (const security of [null, 'spool', 'mushroom']) {
    const model = core.sampleTool(core.createToolState({ security }));
    assert.equal(model.bindingIndex, null, String(security));
    assert.ok(model.pins.every(pin => !pin.binding), String(security));
  }
});