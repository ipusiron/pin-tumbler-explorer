(function (root, factory) {
  'use strict';

  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.PinCore = api;
}(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  // Fictional, unitless teaching geometry; these are not manufacturing dimensions.
  const CORRECT = Object.freeze([3, 5, 2, 4, 3]);
  const LENGTHS = Object.freeze([7, 5, 8, 6, 7]);
  const POSITIONS = Object.freeze([24, 48, 72, 96, 120]);
  const H = 10;
  const TOP_LENGTH = 6;
  const CEILING = 24;
  const TIP = 132;
  // Half the width of the flat bottom of every cut, on every key.
  const CUT_FLAT = 4;
  const ALIGNMENT_EPSILON = 1e-9;

  function validateKey(key) {
    if (!Array.isArray(key) || key.length !== POSITIONS.length) {
      throw new TypeError('A key must be an array of five integer heights.');
    }
    for (const height of key) {
      if (!Number.isInteger(height) || height < 1 || height > 5) {
        throw new RangeError('Each key height must be an integer from 1 to 5.');
      }
    }
    return key.slice();
  }

  function profile(key) {
    const heights = validateKey(key);
    const points = [{ x: 0, y: heights[0] }];
    POSITIONS.forEach(function (x, index) {
      points.push({ x: x - CUT_FLAT, y: heights[index] });
      points.push({ x: x + CUT_FLAT, y: heights[index] });
    });
    points.push({ x: TIP, y: 0 });
    return points;
  }

  function heightOnProfile(points, x) {
    if (x < points[0].x || x > points[points.length - 1].x) return 0;
    for (let i = 1; i < points.length; i += 1) {
      const right = points[i];
      if (x <= right.x) {
        const left = points[i - 1];
        const fraction = (x - left.x) / (right.x - left.x);
        return left.y + (right.y - left.y) * fraction;
      }
    }
    return 0;
  }

  function heightAt(key, x) {
    if (!Number.isFinite(x)) throw new TypeError('The profile position must be finite.');
    return heightOnProfile(profile(key), x);
  }

  function sample(key, p) {
    return sampleOn(profile(key), TIP, p);
  }

  // The pins on any key edge (points) whose shoulder is at x=0 and whose tip
  // is at length, inserted by the fraction p of that length.
  function sampleOn(points, length, p) {
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      throw new RangeError('Insertion must be a finite number from 0 to 1.');
    }
    const translation = length * (p - 1);
    const pins = POSITIONS.map(function (x, i) {
      // Move the whole key under stationary chambers. A pin touches the local
      // profile, rather than interpolating directly toward its final height.
      const lift = heightOnProfile(points, x - translation);
      const lowerLength = LENGTHS[i];
      const boundary = lift + lowerLength;
      const upperTop = boundary + TOP_LENGTH;
      const aligned = Math.abs(boundary - H) <= ALIGNMENT_EPSILON;
      return {
        index: i + 1,
        x: x,
        lift: lift,
        boundary: boundary,
        lowerLength: lowerLength,
        upperTop: upperTop,
        springLength: CEILING - upperTop,
        aligned: aligned,
        blocker: aligned ? null : (boundary < H ? 'upper' : 'lower')
      };
    });
    const alignedCount = pins.filter(function (pin) { return pin.aligned; }).length;
    const allAligned = alignedCount === POSITIONS.length;
    return {
      pins: pins,
      alignedCount: alignedCount,
      allAligned: allAligned,
      // Animation/paused state belongs to the application, not this geometry.
      canTurn: p === 1 && allAligned
    };
  }

  // Abstract, unrolled plate model. Offsets and clearance are fictional and
  // unitless; they do not describe the tolerances of a manufactured cylinder.
  const TOOL_GAP = 1;
  const TOOL_OFFSETS = Object.freeze({
    a: Object.freeze([-0.25, 0.10, 0.40, -0.35, 0.20]),
    b: Object.freeze([0.30, -0.40, 0.05, 0.35, -0.15])
  });

  function requireObject(value, name) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new TypeError(name + ' must be an object.');
    }
  }

  function validateToolSettings(settings) {
    if (typeof settings.tension !== 'boolean') throw new TypeError('Tension must be boolean.');
    if (settings.direction !== 'cw' && settings.direction !== 'ccw') {
      throw new RangeError('Direction must be cw or ccw.');
    }
    if (settings.layout !== 'a' && settings.layout !== 'b') {
      throw new RangeError('Layout must be a or b.');
    }
  }

  function validateContact(contact) {
    requireObject(contact, 'Contact');
    if (!Number.isInteger(contact.selected) || contact.selected < 0 || contact.selected >= POSITIONS.length) {
      throw new RangeError('Selected pin must be an integer from 0 to 4.');
    }
    if (!Number.isFinite(contact.inserted) || contact.inserted < 0 || contact.inserted > 1) {
      throw new RangeError('Tool insertion must be a finite number from 0 to 1.');
    }
    if (!Number.isFinite(contact.lift) || contact.lift < 0 || contact.lift > 5) {
      throw new RangeError('Tool lift must be a finite number from 0 to 5.');
    }
    return { selected: contact.selected, inserted: contact.inserted, lift: contact.lift };
  }

  // Anti-picking pins (security pins): a simplified teaching model of a
  // spool and a mushroom driver pin. Only the pick uses them, and only one
  // chamber holds one (SECURITY_PIN, pin 2). The pin keeps the length of the
  // other driver pins, so the matching key lifts its break to the shear line
  // as before. Heights are measured up from the bottom of the driver pin:
  // full width up to foot, then (mushroom only) a bevel that narrows up to
  // lip, the narrow waist from lip to neck, and full width again above neck.
  // waist: the width of the waist as a fraction of the full width.
  const SECURITY_PIN = 1;
  const SECURITY_SHAPES = Object.freeze({
    spool: Object.freeze({ foot: 1.5, lip: 1.5, neck: 3.5, waist: 0.5 }),
    mushroom: Object.freeze({ foot: 0.5, lip: 1.5, neck: 3.5, waist: 0.5 })
  });
  // How much further the plug can turn, in the same unit as TOOL_GAP, while
  // the waist is at the shear line.
  const SECURITY_TURN = 0.8;

  function validateSecurity(security) {
    if (security !== null && !Object.hasOwn(SECURITY_SHAPES, security)) {
      throw new RangeError('Security must be null, spool, or mushroom.');
    }
    return security;
  }

  // The width of the driver pin at a height r above its bottom (1 = full).
  function securityWidth(security, r) {
    if (!Number.isFinite(r)) throw new TypeError('The height must be finite.');
    if (validateSecurity(security) === null) return 1;
    const s = SECURITY_SHAPES[security];
    if (r < s.foot - ALIGNMENT_EPSILON) return 1;
    if (r < s.lip - ALIGNMENT_EPSILON) return 1 - (1 - s.waist) * (r - s.foot) / (s.lip - s.foot);
    if (r <= s.neck + ALIGNMENT_EPSILON) return s.waist;
    return 1;
  }

  // The outline of a driver pin from its bottom (y 0) to its top, as widths.
  function securityOutline(security) {
    if (validateSecurity(security) === null) return [{ y: 0, w: 1 }, { y: TOP_LENGTH, w: 1 }];
    const s = SECURITY_SHAPES[security];
    // A spool steps in at its foot; a mushroom narrows along a bevel.
    return [{ y: 0, w: 1 }, { y: s.foot, w: 1 }, { y: s.lip, w: s.waist },
      { y: s.neck, w: s.waist }, { y: s.neck, w: 1 }, { y: TOP_LENGTH, w: 1 }];
  }

  function copyToolState(state) {
    requireObject(state, 'Tool state');
    validateToolSettings(state);
    const security = validateSecurity(Object.hasOwn(state, 'security') ? state.security : null);
    const caught = Object.hasOwn(state, 'caught') ? state.caught : false;
    if (typeof caught !== 'boolean') throw new TypeError('Caught must be boolean.');
    if (!Array.isArray(state.set) || state.set.length !== POSITIONS.length ||
        !Array.isArray(state.overset) || state.overset.length !== POSITIONS.length) {
      throw new TypeError('Tool state must contain five set flags and five overset heights.');
    }
    for (let i = 0; i < POSITIONS.length; i += 1) {
      if (typeof state.set[i] !== 'boolean') throw new TypeError('Set flags must be boolean.');
      const height = state.overset[i];
      if (height !== null && (!Number.isFinite(height) || height > 5 || height <= CORRECT[i] + ALIGNMENT_EPSILON)) {
        throw new RangeError('An overset height must place its key pin above the shear line.');
      }
      if (state.set[i] && height !== null) throw new RangeError('A pin cannot be set and overset.');
      if (!state.tension && (state.set[i] || height !== null)) {
        throw new RangeError('Pin retention requires tension.');
      }
    }
    if (caught && (!state.tension || security === null || state.set[SECURITY_PIN] || state.overset[SECURITY_PIN] !== null)) {
      throw new RangeError('Only a security pin under tension can be caught at its waist.');
    }
    return {
      tension: state.tension, direction: state.direction, layout: state.layout,
      security: security, caught: caught,
      set: state.set.slice(), overset: state.overset.slice(), contact: validateContact(state.contact)
    };
  }

  function freezeToolState(state) {
    Object.freeze(state.set);
    Object.freeze(state.overset);
    Object.freeze(state.contact);
    return Object.freeze(state);
  }

  function clearToolRetention(state) {
    state.set = Array(POSITIONS.length).fill(false);
    state.overset = Array(POSITIONS.length).fill(null);
    state.caught = false;
  }

  function createToolState(options) {
    if (options === undefined) options = {};
    requireObject(options, 'Tool options');
    const state = {
      tension: Object.hasOwn(options, 'tension') ? options.tension : false,
      direction: Object.hasOwn(options, 'direction') ? options.direction : 'cw',
      layout: Object.hasOwn(options, 'layout') ? options.layout : 'a',
      security: validateSecurity(Object.hasOwn(options, 'security') ? options.security : null),
      contact: { selected: 2, inserted: 0, lift: 0 }
    };
    validateToolSettings(state);
    clearToolRetention(state);
    return freezeToolState(state);
  }

  function toolBinding(state) {
    if (!state.tension) return { index: null, travel: 0 };
    const sign = state.direction === 'cw' ? 1 : -1;
    const offsets = TOOL_OFFSETS[state.layout];
    let index = null;
    let maximum = -Infinity;
    for (let i = 0; i < POSITIONS.length; i += 1) {
      if (!state.set[i] && sign * offsets[i] > maximum) {
        index = i;
        maximum = sign * offsets[i];
      }
    }
    // The released view must not move backwards after the final pin clears.
    // This endpoint covers the largest possible travel for either direction.
    const releasedTravel = TOOL_GAP + Math.max.apply(null, offsets.map(Math.abs));
    return { index: index, travel: index === null ? releasedTravel : TOOL_GAP - maximum };
  }

  // How far the plug can turn before the edge of a hole meets pin i, with
  // the pin at its full width.
  function pinGap(state, i) {
    return TOOL_GAP - (state.direction === 'cw' ? 1 : -1) * TOOL_OFFSETS[state.layout][i];
  }

  // The bottom of the security driver pin. Caught at its waist, it rests on
  // the edge of the plug by the step below its head, unless the key pin
  // pushes it higher.
  function securityBottom(state, pose) {
    const i = SECURITY_PIN;
    if (state.set[i]) return H;
    const supported = pose.inserted === 1 && pose.selected === i ? pose.lift : 0;
    const keyTop = LENGTHS[i] + Math.max(supported, state.overset[i] === null ? 0 : state.overset[i]);
    return state.caught ? Math.max(H - SECURITY_SHAPES[state.security].neck, keyTop) : keyTop;
  }

  // With a security pin: the plug turns until the edge of a hole meets the
  // first pin that has not stayed up. A security pin caught at its waist lets
  // it turn further by up to SECURITY_TURN, as much as its narrow part allows.
  // extra: how far past the full width of the security pin the plug has
  // turned, from 0 to 1 of SECURITY_TURN.
  function securityBinding(state, pose) {
    if (!state.tension) return { index: null, travel: 0 };
    let index = null, travel = Infinity;
    for (let i = 0; i < POSITIONS.length; i += 1) {
      if (state.set[i]) continue;
      let limit = pinGap(state, i);
      if (i === SECURITY_PIN && state.caught) {
        const s = SECURITY_SHAPES[state.security];
        limit += SECURITY_TURN * (1 - securityWidth(state.security, H - securityBottom(state, pose))) / (1 - s.waist);
      }
      if (limit < travel - ALIGNMENT_EPSILON) { index = i; travel = limit; }
    }
    const offsets = TOOL_OFFSETS[state.layout];
    if (index === null) travel = TOOL_GAP + Math.max.apply(null, offsets.map(Math.abs));
    const extra = state.caught ? Math.max(0, Math.min(1, (travel - pinGap(state, SECURITY_PIN)) / SECURITY_TURN)) : 0;
    return { index: index, travel: travel, extra: extra };
  }

  function bindingOf(state, pose) {
    return state.security === null ? toolBinding(state) : securityBinding(state, pose);
  }

  // The pick under a lock with a security pin (tension on, pick all the way
  // in). The security pin: while it is the pinched pin, lifting its waist to
  // the shear line lets the plug turn a little further and catches the pin
  // there (a false set). Lifted further, the part below the waist reaches
  // the shear line and pushes the plug back (counter-rotation). Once its
  // break reaches the shear line it stays up like any other driver pin.
  // When the plug is pushed back, driver pins that stayed up only because
  // the plug had turned further drop back.
  function securityContact(next) {
    const pose = next.contact, i = pose.selected;
    if (i === SECURITY_PIN) {
      if (!next.set[i]) {
        const keyTop = LENGTHS[i] + pose.lift;
        const s = SECURITY_SHAPES[next.security];
        if (!next.caught && bindingOf(next, pose).index === i && H - keyTop <= s.neck + ALIGNMENT_EPSILON) next.caught = true;
        if (next.caught && keyTop >= H - ALIGNMENT_EPSILON && bindingOf(next, pose).index === i) {
          next.caught = false;
          next.set[i] = true;
        }
      }
    } else {
      const boundary = LENGTHS[i] + pose.lift;
      const binding = bindingOf(next, pose).index;
      if (next.overset[i] !== null) {
        next.overset[i] = Math.max(next.overset[i], pose.lift);
      } else if ((binding === i || next.set[i]) && boundary > H + ALIGNMENT_EPSILON) {
        next.set[i] = false;
        next.overset[i] = pose.lift;
      } else if (binding === i && Math.abs(boundary - H) <= ALIGNMENT_EPSILON) {
        next.set[i] = true;
      }
    }
    for (let changed = true; changed;) {
      changed = false;
      const travel = bindingOf(next, pose).travel;
      for (let j = 0; j < POSITIONS.length; j += 1) {
        if (next.set[j] && pinGap(next, j) > travel + ALIGNMENT_EPSILON) {
          next.set[j] = false;
          changed = true;
        }
      }
    }
  }

  // State changes happen only here, never during sampling/rendering.
  // contact: all three values are required; inserted must be exactly 1 to lift.
  // configure: changing tension, direction, or layout clears retention.
  // reset: clears retention and contact while preserving those settings.
  function updateTool(state, action) {
    const next = copyToolState(state);
    requireObject(action, 'Tool action');
    if (action.type === 'configure') {
      let changed = false;
      for (const property of ['tension', 'direction', 'layout', 'security']) {
        if (Object.hasOwn(action, property)) {
          if (next[property] !== action[property]) changed = true;
          next[property] = action[property];
        }
      }
      validateToolSettings(next);
      validateSecurity(next.security);
      if (changed) clearToolRetention(next);
    } else if (action.type === 'reset') {
      clearToolRetention(next);
      next.contact = { selected: 2, inserted: 0, lift: 0 };
    } else if (action.type === 'contact') {
      next.contact = validateContact(action);
      if (next.tension && next.contact.inserted === 1 && next.security !== null) {
        securityContact(next);
      } else if (next.tension && next.contact.inserted === 1) {
        const i = next.contact.selected;
        const boundary = LENGTHS[i] + next.contact.lift;
        const binding = toolBinding(next).index;
        if (next.overset[i] !== null) {
          // In this simplified model an overset lower pin remains caught until
          // tension is released; lowering or withdrawing the pick cannot reset it.
          next.overset[i] = Math.max(next.overset[i], next.contact.lift);
        } else if ((binding === i || next.set[i]) && boundary > H + ALIGNMENT_EPSILON) {
          next.set[i] = false;
          next.overset[i] = next.contact.lift;
        } else if (binding === i && Math.abs(boundary - H) <= ALIGNMENT_EPSILON) {
          next.set[i] = true;
        }
      }
    } else {
      throw new RangeError('Unknown tool action.');
    }
    return freezeToolState(next);
  }

  // Electric pick gun: a simplified, deterministic teaching model. Its flat
  // needle lies under all five key pins and lifts them together to the
  // needle height (0 to 5). While switched on, the needle keeps shaking:
  // each shake strikes the key pins like one pull of the trigger of a pick
  // gun, and throws the driver pins ELECTRIC_SHAKE higher than the key pins
  // below them. The shake is fixed; the tool has no strength setting.
  // With the heights each driver pin must rise (3, 5, 2, 4, 3), a needle at
  // height 0 carries every driver pin but pin 2 past the shear line (so none
  // stays up), a needle from 0.5 to 2 carries all five at once (they all stay
  // up), and above 2 the key pin of pin 3 crosses the shear line.
  const ELECTRIC_SHAKE = 4.5;

  function hasLoweredAcross(next, lift) {
    // A key pin that is pushed across the shear line stops the plug, so no
    // driver pin can stay up while it is there.
    return LENGTHS.some(function (length, i) { return !next.set[i] && length + lift > H + ALIGNMENT_EPSILON; }) ||
      next.overset.some(function (height) { return height !== null; });
  }

  // The needle moves: inserted (0 to 1) and lift (0 to 5) apply to all pins.
  // Like the pick, a pinched or stayed-up pin whose key pin is pushed across
  // the shear line stays caught until tension is released, and a pinched pin
  // whose break meets the shear line exactly stays up.
  function electricContact(state, pose) {
    const next = copyToolState(state);
    requireObject(pose, 'Needle position');
    next.contact = validateContact({ selected: next.contact.selected, inserted: pose.inserted, lift: pose.lift });
    if (next.tension && next.contact.inserted === 1) {
      const lift = next.contact.lift;
      for (let changed = true; changed;) {
        changed = false;
        const binding = toolBinding(next).index;
        for (let i = 0; i < POSITIONS.length; i += 1) {
          const boundary = LENGTHS[i] + lift;
          if (next.overset[i] !== null) {
            next.overset[i] = Math.max(next.overset[i], lift);
          } else if ((binding === i || next.set[i]) && boundary > H + ALIGNMENT_EPSILON) {
            next.set[i] = false;
            next.overset[i] = lift;
            changed = true;
          } else if (binding === i && Math.abs(boundary - H) <= ALIGNMENT_EPSILON && !hasLoweredAcross(next, lift)) {
            next.set[i] = true;
            changed = true;
          }
        }
      }
    }
    return freezeToolState(next);
  }

  // Moving the needle in and out (0 to 1). A shaking tip that is still
  // outside the lock (at 0) does not go in; once the tip is in even a
  // little, it moves in and out freely while it shakes.
  function electricInsertion(current, target, on) {
    for (const value of [current, target]) {
      if (!Number.isFinite(value) || value < 0 || value > 1) throw new RangeError('Insertion must be a number from 0 to 1.');
    }
    if (typeof on !== 'boolean') throw new TypeError('The switch must be on or off.');
    const blocked = on && current === 0 && target > 0;
    return Object.freeze({ inserted: blocked ? 0 : target, blocked: blocked });
  }

  // One shake of the switched-on needle, the same as one pull of the
  // trigger of a pick gun. The needle shakes finely but strongly, so every
  // driver pin that has not stayed up is thrown high. A driver pin passes the
  // shear line when need - ELECTRIC_SHAKE <= lift. As with the pick gun, the
  // plug turns only when the driver pins that have not stayed up all pass the
  // shear line in the same shake while tension is applied: then they all
  // stay up on the edge of the plug. If any falls short, it stays across the
  // shear line and stops the plug, so none stays up. Without tension they all
  // drop back. Pins lining up a few at a time is not modeled.
  // jumped: the driver pins that passed the shear line in this shake.
  // setIndexes: the ones that stayed up in this shake.
  function electricShake(state) {
    const next = copyToolState(state);
    const jumped = [], setIndexes = [];
    const lift = next.contact.lift;
    if (next.contact.inserted === 1 && !hasLoweredAcross(next, lift)) {
      const waiting = [];
      for (let i = 0; i < POSITIONS.length; i += 1) {
        if (next.set[i]) continue;
        waiting.push(i);
        if (LENGTHS[i] + lift + ELECTRIC_SHAKE >= H - ALIGNMENT_EPSILON) jumped.push(i);
      }
      if (next.tension && waiting.length && jumped.length === waiting.length) {
        for (const i of waiting) { next.set[i] = true; setIndexes.push(i); }
      }
    }
    return Object.freeze({ state: freezeToolState(next), jumped: jumped, setIndexes: setIndexes });
  }

  // all: the contact supports every pin (the electric needle), not only the
  // selected one (the pick).
  function sampleTool(state, contact, options) {
    const current = copyToolState(state);
    const pose = contact === undefined ? current.contact : validateContact(contact);
    const all = Boolean(options && options.all);
    const security = current.security;
    // The security pin only works with the pick (one contact at a time).
    const binding = all ? toolBinding(current) : bindingOf(current, pose);
    const pins = POSITIONS.map(function (x, i) {
      const supported = pose.inserted === 1 && (all || pose.selected === i) ? pose.lift : 0;
      const lift = Math.max(supported, current.overset[i] === null ? 0 : current.overset[i]);
      const boundary = lift + LENGTHS[i];
      const overset = boundary > H + ALIGNMENT_EPSILON;
      const set = current.set[i] && !overset;
      const special = security !== null && i === SECURITY_PIN;
      // Only the upper pin is retained. A released lower pin falls to the
      // bottom of this model, leaving a visible gap below the retained upper pin.
      // A security pin caught at its waist is held up as well.
      const upperBottom = set ? H : special && current.caught && !all ? securityBottom(current, pose) : boundary;
      const upperTop = upperBottom + TOP_LENGTH;
      const blocker = overset ? 'lower' : (upperBottom < H - ALIGNMENT_EPSILON ? 'upper' : null);
      const pin = {
        index: i + 1, x: x, lift: lift, boundary: boundary,
        lowerLength: LENGTHS[i], upperBottom: upperBottom, upperTop: upperTop,
        springLength: CEILING - upperTop,
        aligned: Math.abs(boundary - H) <= ALIGNMENT_EPSILON,
        blocker: blocker, clear: blocker === null,
        gap: Math.max(0, upperBottom - boundary),
        set: set, binding: binding.index === i,
        overset: overset, retainedOverset: current.overset[i] !== null,
        shape: special ? security : null, caught: special && current.caught
      };
      if (special) {
        // Which part of the driver pin is at the shear line, and how wide it is.
        const r = H - upperBottom;
        const s = SECURITY_SHAPES[security];
        pin.atShear = r <= ALIGNMENT_EPSILON || r >= TOP_LENGTH ? 'none' : r > s.neck + ALIGNMENT_EPSILON ? 'head' : r >= s.lip - ALIGNMENT_EPSILON ? 'waist' : 'foot';
        pin.widthAtShear = pin.atShear === 'none' ? 1 : securityWidth(security, r);
      }
      return pin;
    });
    const setCount = pins.filter(function (pin) { return pin.set; }).length;
    const caught = security !== null && current.caught && !all;
    const special = caught ? pins[SECURITY_PIN] : null;
    return {
      pins: pins, bindingIndex: binding.index, setCount: setCount,
      canTurn: current.tension && setCount === POSITIONS.length && pins.every(function (pin) { return pin.clear; }),
      travel: binding.travel, offsets: TOOL_OFFSETS[current.layout].slice(),
      direction: current.direction, tension: current.tension, layout: current.layout,
      security: security, securityIndex: security === null ? null : SECURITY_PIN,
      // falseSet: the plug has turned past the full width of the caught pin.
      // counter: the part below the waist is at the shear line, pushing the
      // plug back. extra: how far past the full width it has turned (0 to 1).
      caught: caught, falseSet: caught && binding.extra > ALIGNMENT_EPSILON,
      counter: caught && special.atShear === 'foot',
      extra: caught ? binding.extra : 0,
      contact: { selected: pose.selected, inserted: pose.inserted, lift: pose.lift }
    };
  }

  // Pick gun: a simplified, deterministic teaching model. The needle strikes
  // all five key pins from below at once. The key pins hardly move; the
  // driver pins jump, all by the same height for a given strength. Real pins
  // jump by amounts that depend on their sizes and the force; this does not.
  const GUN_JUMPS = Object.freeze({ weak: 3, normal: 4, strong: 6 });
  // How far each driver pin must rise to reach the shear line: 3, 5, 2, 4, 3,
  // the same as the cut heights of the matching key.
  const GUN_NEEDED = Object.freeze(LENGTHS.map(function (length) { return H - length; }));
  // Parts of one shot, as fractions of its duration: the needle strikes,
  // the driver pins rise, rest at the top for a moment, then come down.
  const GUN_TIMING = Object.freeze({ strike: 0.12, rise: 0.42, hold: 0.62 });

  function validateStrength(strength) {
    if (!Object.hasOwn(GUN_JUMPS, strength)) throw new RangeError('Strength must be weak, normal, or strong.');
    return strength;
  }

  // One pull of the trigger. Returns the next tool state and what happened:
  // 'set'     every driver pin reached the shear line while tension was on,
  //           so the plug turned a tiny bit and all five stayed up;
  // 'kept'    all five had already stayed up: the key pins below them are
  //           apart from them, so the strike does not reach them;
  // 'blocked' tension was on, but some driver pins fell short; those still
  //           sit across the shear line, the plug cannot turn, and every
  //           driver pin comes back down;
  // 'dropped' no tension: the springs push every driver pin back down.
  // bases: where the bottom of each driver pin is when it starts to jump
  // (the top of its key pin). The pick gun strikes key pins that rest at 0,
  // so the bases are the key pin lengths; a bump key lifts them first.
  function pickGun(state, strength) { return gunShot(state, strength, LENGTHS); }
  function gunShot(state, strength, bases) {
    const before = copyToolState(state);
    validateStrength(strength);
    const jump = GUN_JUMPS[strength];
    const next = copyToolState(before);
    next.contact = { selected: before.contact.selected, inserted: 0, lift: 0 };
    const allSet = before.tension && before.set.every(Boolean) && before.overset.every(function (h) { return h === null; });
    const peaks = bases.map(function (base) { return base + jump; });
    const crossed = peaks.map(function (bottom) { return bottom >= H - ALIGNMENT_EPSILON; });
    const missed = [];
    crossed.forEach(function (value, i) { if (!value) missed.push(i); });
    let result;
    if (allSet) {
      result = 'kept';
    } else {
      clearToolRetention(next);
      if (!before.tension) result = 'dropped';
      else if (missed.length) result = 'blocked';
      else {
        next.set = Array(POSITIONS.length).fill(true);
        result = 'set';
      }
    }
    return Object.freeze({
      strength: strength, jump: jump, result: result,
      needed: bases.map(function (base) { return H - base; }), bases: bases.slice(), peaks: peaks, crossed: crossed, missed: missed,
      before: freezeToolState(before), state: freezeToolState(next)
    });
  }

  function ease(t) { return t * t * (3 - 2 * t); }

  // The picture at one moment of a shot, from 0 (trigger pulled) to 1 (done).
  // needle: 0 at rest below the key pins, 1 touching them.
  // bottoms: height of the bottom of each driver pin.
  // Bump key: a simplified, deterministic teaching model of the
  // minimal-movement method. Every cut is the lowest one (1), so no break
  // reaches the shear line. Between neighbouring cuts the blade rises to a
  // peak (BUMP_PEAK), so each side of a peak is a slope (a ramp); there are
  // five peaks, the fifth between the last cut and the tip. The cuts are cut
  // like those of any key, so their flat bottoms are as wide (BUMP_FLAT,
  // the same CUT_FLAT each side of the middle).
  // The shoulder and the tip are filed down (BUMP_SHAVE), so the key goes in
  // a little further than a normal key. A thin rubber ring sits between the
  // filed shoulder and the face of the lock. Pushed in, the key is pushed
  // back a little by the springs and rests BUMP_HOLD past the normal
  // all-the-way-in position: every key pin then rests a little way up the
  // shoulder-side ramp of its own cut. A strike squeezes the ring by
  // BUMP_CRUSH, the key moves in by that much, the ramps push the five key
  // pins up at the same moment, and, as with the pick gun, only the driver
  // pins jump, by the same heights for the same strengths. Then the ring
  // pushes the key back.
  // Scale: one pin pitch (24) is about 4 mm, so 1 is about 0.17 mm. The
  // filing and the ring are larger than on a real key, so that they can be
  // seen: BUMP_SHAVE 8 (about 1.3 mm), the ring 3.5 thick at rest (about
  // 0.6 mm), squeezed by BUMP_CRUSH 3 (about 0.5 mm).
  const BUMP_KEY = Object.freeze([1, 1, 1, 1, 1]);
  const BUMP_STEP = POSITIONS[1] - POSITIONS[0];
  const BUMP_PEAK = 3;
  const BUMP_FLAT = CUT_FLAT;
  const BUMP_SHAVE = 8;
  const BUMP_HOLD = 4.5;
  const BUMP_CRUSH = 3;
  // The blade before filing ran one pitch past the last cut (to 152); the
  // tip is filed back by BUMP_SHAVE.
  const BUMP_BLANK_TIP = POSITIONS[POSITIONS.length - 1] + BUMP_STEP + 8;
  const BUMP_TIP = BUMP_BLANK_TIP - BUMP_SHAVE;
  // The back of the plug: an unfiled tip touches it when the key is in as
  // far as a normal key.
  const BUMP_STOP = BUMP_BLANK_TIP;
  // Three keys to compare, all with the shoulder filed by BUMP_SHAVE:
  // filed: the tip filed too, a thin ring (this model; the default).
  // thick: the same key with a thick ring (BUMP_THICK_RING). The ring stops
  //   the key before it is in as far as a normal key, so every key pin stays
  //   on the flat bottom of its cut, and a strike, which moves the key in
  //   only as far as the ring can be squeezed, does not reach the ramps.
  // tipless: the tip is not filed. It touches the back of the plug when the
  //   key is in as far as a normal key, so the key cannot go further in, and
  //   a strike cannot move it.
  // ring: the thickness of the ring where the key rests.
  const BUMP_THICK_RING = 10;
  const BUMP_VARIANTS = Object.freeze({
    filed: Object.freeze({ ring: BUMP_SHAVE - BUMP_HOLD, tip: BUMP_TIP }),
    thick: Object.freeze({ ring: BUMP_THICK_RING, tip: BUMP_TIP }),
    tipless: Object.freeze({ ring: BUMP_SHAVE - BUMP_HOLD, tip: BUMP_BLANK_TIP })
  });
  function bumpVariant(name) {
    const variant = BUMP_VARIANTS[name === undefined ? 'filed' : name];
    if (!variant || !Object.prototype.hasOwnProperty.call(BUMP_VARIANTS, name === undefined ? 'filed' : name)) throw new RangeError('Unknown bump key.');
    return variant;
  }
  function makeBumpProfile(tip) {
    const low = BUMP_KEY[0], points = [{ x: -BUMP_SHAVE, y: BUMP_PEAK }, { x: POSITIONS[0] - 12, y: BUMP_PEAK }];
    POSITIONS.forEach(function (x, i) {
      if (i) points.push({ x: x - 12, y: BUMP_PEAK });
      points.push({ x: x - BUMP_FLAT, y: low }, { x: x + BUMP_FLAT, y: low });
    });
    const last = POSITIONS[POSITIONS.length - 1];
    points.push({ x: last + 12, y: BUMP_PEAK }, { x: last + 20, y: low });
    // An unfiled tip keeps the flat behind the fifth peak.
    if (tip > last + 20 + 4) points.push({ x: tip - 4, y: low });
    points.push({ x: tip, y: 0 });
    return Object.freeze(points.map(Object.freeze));
  }
  const BUMP_PROFILE = makeBumpProfile(BUMP_TIP);
  const BUMP_PROFILES = Object.freeze({ filed: BUMP_PROFILE, thick: BUMP_PROFILE, tipless: makeBumpProfile(BUMP_BLANK_TIP) });
  function bumpProfile(name) { return BUMP_PROFILES[name === undefined ? 'filed' : (bumpVariant(name), name)].map(function (point) { return { x: point.x, y: point.y }; }); }
  // Where the key rests in the lock, past the normal all-the-way-in
  // position: the ring or the tip stops it, whichever comes first.
  function bumpHold(name) {
    const v = bumpVariant(name);
    return Math.min(BUMP_SHAVE - v.ring, BUMP_STOP - v.tip);
  }
  // How far a strike moves it in: as far as the ring can be squeezed, but
  // not past the back of the plug.
  function bumpReach(name) {
    const v = bumpVariant(name);
    return Math.max(0, Math.min(BUMP_CRUSH, BUMP_STOP - v.tip - bumpHold(name)));
  }
  // From all the way out (0) to resting in the lock (1).
  const BUMP_TRAVEL = BUMP_TIP + BUMP_HOLD;
  // Where the shoulder of the key (before filing) is, along the lock: 0 is
  // the normal all-the-way-in position. p: 0 out to 1 resting in the lock;
  // squeeze: 0 to 1 of the strike.
  function bumpOffset(p, squeeze, name) {
    if (!Number.isFinite(p) || p < 0 || p > 1) throw new RangeError('Key position must be a number from 0 to 1.');
    const s = squeeze === undefined ? 0 : squeeze;
    if (!Number.isFinite(s) || s < 0 || s > 1) throw new RangeError('The squeeze must be a number from 0 to 1.');
    if (s > 0 && p !== 1) throw new RangeError('Only a key that rests in the lock can be squeezed in.');
    const hold = bumpHold(name), v = bumpVariant(name);
    return (v.tip + hold) * (p - 1) + hold + bumpReach(name) * s;
  }
  function bumpSample(p, squeeze, name) {
    const offset = bumpOffset(p, squeeze, name), profile = BUMP_PROFILES[name === undefined ? 'filed' : name];
    const pins = POSITIONS.map(function (x, i) {
      const lift = heightOnProfile(profile, x - offset), boundary = lift + LENGTHS[i], upperTop = boundary + TOP_LENGTH;
      const aligned = Math.abs(boundary - H) <= ALIGNMENT_EPSILON;
      return { index: i + 1, x: x, lift: lift, boundary: boundary, lowerLength: LENGTHS[i], upperTop: upperTop, springLength: CEILING - upperTop, aligned: aligned, blocker: aligned ? null : (boundary < H ? 'upper' : 'lower') };
    });
    return { offset: offset, pins: pins };
  }

  // position: how far the key is in (0 out to 1 resting in the lock). The
  // strike works only on a key that rests in the lock; otherwise there is
  // nothing to strike ('notin'). If the strike does not push the key pins
  // up (the ramps do not move under them), the driver pins do not jump
  // ('nopush'). Otherwise the driver pins jump as with the pick gun, but from the tops of the lifted key pins.
  function bumpStrike(state, strength, position, name) {
    copyToolState(state);
    validateStrength(strength);
    bumpVariant(name);
    if (!Number.isFinite(position) || position < 0 || position > 1) throw new RangeError('Key position must be a number from 0 to 1.');
    if (position !== 1) return Object.freeze({ strength: strength, result: 'notin', state: freezeToolState(copyToolState(state)) });
    const rest = bumpSample(1, 0, name).pins, hit = bumpSample(1, 1, name).pins;
    const pushed = hit.every(function (pin, i) { return pin.lift - rest[i].lift > ALIGNMENT_EPSILON; });
    // The driver pins jump from where the strike has pushed the key pins
    // (the top of each key pin at that moment), as with the pick gun.
    if (pushed) return gunShot(state, strength, hit.map(function (pin) { return pin.boundary; }));
    const before = copyToolState(state);
    const allSet = before.tension && before.set.every(Boolean) && before.overset.every(function (h) { return h === null; });
    return Object.freeze({
      strength: strength, jump: 0, result: allSet ? 'kept' : 'nopush',
      needed: GUN_NEEDED.slice(), peaks: LENGTHS.slice(), crossed: LENGTHS.map(function () { return false; }), missed: POSITIONS.map(function (x, i) { return i; }),
      before: freezeToolState(before), state: freezeToolState(copyToolState(before))
    });
  }

  function gunPose(shot, progress) {
    if (!shot || typeof shot !== 'object' || !Array.isArray(shot.peaks)) throw new TypeError('A shot from pickGun is required.');
    if (!Number.isFinite(progress) || progress < 0 || progress > 1) throw new RangeError('Progress must be a number from 0 to 1.');
    const strike = GUN_TIMING.strike, rise = GUN_TIMING.rise, hold = GUN_TIMING.hold;
    const needle = progress <= strike ? ease(progress / strike) :
      progress <= 2 * strike ? 1 - ease((progress - strike) / strike) : 0;
    const bottoms = LENGTHS.map(function (length, i) {
      if (shot.result === 'kept') return H;
      const peak = shot.peaks[i];
      const end = shot.result === 'set' ? H : length;
      if (progress <= strike) return length;
      if (progress <= rise) return length + (peak - length) * (1 - Math.pow(1 - (progress - strike) / (rise - strike), 2));
      if (progress <= hold) return peak;
      const t = (progress - hold) / (1 - hold);
      return peak + (end - peak) * t * t;
    });
    return { needle: needle, bottoms: bottoms, top: progress > rise && progress <= hold };
  }

  return Object.freeze({
    CORRECT: CORRECT,
    LENGTHS: LENGTHS,
    POSITIONS: POSITIONS,
    H: H,
    TOP_LENGTH: TOP_LENGTH,
    CEILING: CEILING,
    TIP: TIP,
    CUT_FLAT: CUT_FLAT,
    validateKey: validateKey,
    profile: profile,
    heightAt: heightAt,
    sample: sample,
    sampleOn: sampleOn,
    TOOL_GAP: TOOL_GAP,
    TOOL_OFFSETS: TOOL_OFFSETS,
    createToolState: createToolState,
    updateTool: updateTool,
    sampleTool: sampleTool,
    SECURITY_PIN: SECURITY_PIN,
    SECURITY_SHAPES: SECURITY_SHAPES,
    SECURITY_TURN: SECURITY_TURN,
    securityWidth: securityWidth,
    securityOutline: securityOutline,
    GUN_JUMPS: GUN_JUMPS,
    GUN_NEEDED: GUN_NEEDED,
    GUN_TIMING: GUN_TIMING,
    pickGun: pickGun,
    gunPose: gunPose,
    BUMP_KEY: BUMP_KEY,
    BUMP_STEP: BUMP_STEP,
    BUMP_PEAK: BUMP_PEAK,
    BUMP_FLAT: BUMP_FLAT,
    BUMP_SHAVE: BUMP_SHAVE,
    BUMP_HOLD: BUMP_HOLD,
    BUMP_CRUSH: BUMP_CRUSH,
    BUMP_TIP: BUMP_TIP,
    BUMP_TRAVEL: BUMP_TRAVEL,
    BUMP_BLANK_TIP: BUMP_BLANK_TIP,
    BUMP_STOP: BUMP_STOP,
    BUMP_THICK_RING: BUMP_THICK_RING,
    BUMP_VARIANTS: BUMP_VARIANTS,
    bumpHold: bumpHold,
    bumpReach: bumpReach,
    bumpProfile: bumpProfile,
    bumpOffset: bumpOffset,
    bumpSample: bumpSample,
    bumpStrike: bumpStrike,
    ELECTRIC_SHAKE: ELECTRIC_SHAKE,
    electricContact: electricContact,
    electricInsertion: electricInsertion,
    electricShake: electricShake
  });
}));
