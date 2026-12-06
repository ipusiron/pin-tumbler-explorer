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
      points.push({ x: x - 4, y: heights[index] });
      points.push({ x: x + 4, y: heights[index] });
    });
    points.push({ x: TIP, y: 0 });
    return points;
  }

  function heightOnProfile(points, x) {
    if (x < points[0].x || x > TIP) return 0;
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
    if (!Number.isFinite(p) || p < 0 || p > 1) {
      throw new RangeError('Insertion must be a finite number from 0 to 1.');
    }
    const points = profile(key);
    const translation = TIP * (p - 1);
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

  function copyToolState(state) {
    requireObject(state, 'Tool state');
    validateToolSettings(state);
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
    return {
      tension: state.tension, direction: state.direction, layout: state.layout,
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
  }

  function createToolState(options) {
    if (options === undefined) options = {};
    requireObject(options, 'Tool options');
    const state = {
      tension: Object.hasOwn(options, 'tension') ? options.tension : false,
      direction: Object.hasOwn(options, 'direction') ? options.direction : 'cw',
      layout: Object.hasOwn(options, 'layout') ? options.layout : 'a',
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

  // State changes happen only here, never during sampling/rendering.
  // contact: all three values are required; inserted must be exactly 1 to lift.
  // configure: changing tension, direction, or layout clears retention.
  // reset: clears retention and contact while preserving those settings.
  function updateTool(state, action) {
    const next = copyToolState(state);
    requireObject(action, 'Tool action');
    if (action.type === 'configure') {
      let changed = false;
      for (const property of ['tension', 'direction', 'layout']) {
        if (Object.hasOwn(action, property)) {
          if (next[property] !== action[property]) changed = true;
          next[property] = action[property];
        }
      }
      validateToolSettings(next);
      if (changed) clearToolRetention(next);
    } else if (action.type === 'reset') {
      clearToolRetention(next);
      next.contact = { selected: 2, inserted: 0, lift: 0 };
    } else if (action.type === 'contact') {
      next.contact = validateContact(action);
      if (next.tension && next.contact.inserted === 1) {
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

  function sampleTool(state, contact) {
    const current = copyToolState(state);
    const pose = contact === undefined ? current.contact : validateContact(contact);
    const binding = toolBinding(current);
    const pins = POSITIONS.map(function (x, i) {
      const supported = pose.inserted === 1 && pose.selected === i ? pose.lift : 0;
      const lift = Math.max(supported, current.overset[i] === null ? 0 : current.overset[i]);
      const boundary = lift + LENGTHS[i];
      const overset = boundary > H + ALIGNMENT_EPSILON;
      const set = current.set[i] && !overset;
      // Only the upper pin is retained. A released lower pin falls to the
      // bottom of this model, leaving a visible gap below the retained upper pin.
      const upperBottom = set ? H : boundary;
      const upperTop = upperBottom + TOP_LENGTH;
      const blocker = overset ? 'lower' : (upperBottom < H - ALIGNMENT_EPSILON ? 'upper' : null);
      return {
        index: i + 1, x: x, lift: lift, boundary: boundary,
        lowerLength: LENGTHS[i], upperBottom: upperBottom, upperTop: upperTop,
        springLength: CEILING - upperTop,
        aligned: Math.abs(boundary - H) <= ALIGNMENT_EPSILON,
        blocker: blocker, clear: blocker === null,
        gap: Math.max(0, upperBottom - boundary),
        set: set, binding: binding.index === i,
        overset: overset, retainedOverset: current.overset[i] !== null
      };
    });
    const setCount = pins.filter(function (pin) { return pin.set; }).length;
    return {
      pins: pins, bindingIndex: binding.index, setCount: setCount,
      canTurn: current.tension && setCount === POSITIONS.length && pins.every(function (pin) { return pin.clear; }),
      travel: binding.travel, offsets: TOOL_OFFSETS[current.layout].slice(),
      direction: current.direction, tension: current.tension, layout: current.layout,
      contact: { selected: pose.selected, inserted: pose.inserted, lift: pose.lift }
    };
  }

  return Object.freeze({
    CORRECT: CORRECT,
    LENGTHS: LENGTHS,
    POSITIONS: POSITIONS,
    H: H,
    TOP_LENGTH: TOP_LENGTH,
    CEILING: CEILING,
    TIP: TIP,
    validateKey: validateKey,
    profile: profile,
    heightAt: heightAt,
    sample: sample,
    TOOL_GAP: TOOL_GAP,
    TOOL_OFFSETS: TOOL_OFFSETS,
    createToolState: createToolState,
    updateTool: updateTool,
    sampleTool: sampleTool
  });
}));
