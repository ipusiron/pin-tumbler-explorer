(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const C = Object.freeze({
    bg: 'var(--diagram-bg, #ffffff)', text: 'var(--diagram-text, #172e36)',
    muted: 'var(--diagram-muted, #4b6169)', housing: 'var(--diagram-housing, #dce5e9)',
    plug: 'var(--diagram-plug, #f2f6f7)', chamber: 'var(--diagram-chamber, #ffffff)',
    stroke: 'var(--diagram-stroke, #637b86)', upper: '#4788c2', upperEdge: '#245578',
    lower: '#e49a4b', lowerEdge: '#81501d', key: '#e6be5b', keyEdge: '#826016',
    shear: '#7753a3', good: '#087767', goodEdge: '#04483f', selected: '#075f76', tool: '#515e73', blocked: '#a94025'
  });
  // Visible windows of the key-insertion side view: the lock with the end of
  // the blade for narrow layouts, and the whole key for wide ones.
  // tall: on the narrowest screens the strip of numbers is deeper, so each
  // number is still a full-size tap target.
  const KEY_VIEW = Object.freeze({ crop: '362 27 562 373', tall: '362 27 562 393', full: '-110 60 1110 340' });
  // The pick tab adds a strip of numbers below a deeper lock.
  const TOOL_VIEW = Object.freeze({ crop: '362 33 562 407', tall: '362 33 562 427', full: '-10 60 1010 380' });
  // With the bump key, the narrow window starts further left, so the head of
  // the head of the key stays in view.
  const BUMP_VIEW = Object.freeze({ crop: '312 33 562 407', tall: '312 33 562 427', full: '-10 60 1010 380' });
  const KEY_LABEL = 23;
  // The strip of numbers in the key tab starts just below the blade, so a
  // touch on the lower edge of the key is not taken for a number.
  const NUMBER_STRIP_TOP = 322;
  let titleSequence = 0;

  function n(value) { return Number(value.toFixed(3)); }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, Number(value) || 0)); }
  function el(parent, tag, attrs, content) {
    const node = document.createElementNS(NS, tag);
    Object.keys(attrs || {}).forEach(function (key) { node.setAttribute(key, String(attrs[key])); });
    if (content !== undefined) node.textContent = content;
    parent.appendChild(node);
    return node;
  }
  function text(parent, x, y, content, extra) {
    return el(parent, 'text', Object.assign({ x: n(x), y: n(y), fill: C.text, 'font-size': 18 }, extra), content);
  }
  function line(parent, x1, y1, x2, y2, extra) {
    return el(parent, 'line', Object.assign({ x1: n(x1), y1: n(y1), x2: n(x2), y2: n(y2), stroke: C.stroke, 'stroke-width': 2 }, extra));
  }
  function reset(svg, width, height, title, description, preserved) {
    // preserved: one node, or a list of nodes, kept in place (and so keeping
    // their listeners, pointer capture, and keyboard focus).
    const kept = (Array.isArray(preserved) ? preserved : [preserved]).filter(Boolean);
    if (kept.length) {
      Array.from(svg.childNodes).forEach(function (node) { if (kept.indexOf(node) < 0) node.remove(); });
    } else svg.replaceChildren();
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    svg.setAttribute('role', 'img');
    svg.setAttribute('font-family', "Meiryo, 'Yu Gothic', sans-serif");
    const titleId = 'pin-diagram-title-' + (++titleSequence);
    svg.setAttribute('aria-labelledby', titleId);
    el(svg, 'title', { id: titleId }, title);
    if (description) el(svg, 'desc', {}, description);
    el(svg, 'rect', { width: width, height: height, fill: C.bg });
  }
  function spring(parent, x, top, bottom, halfWidth) {
    const span = bottom - top;
    const steps = 12;
    const points = [[x, top], [x, top + span * .08]];
    for (let i = 1; i < steps; i += 1) {
      points.push([x + (i % 2 ? -halfWidth : halfWidth), top + span * (.08 + .84 * i / steps)]);
    }
    points.push([x, top + span * .92], [x, bottom]);
    el(parent, 'polyline', { points: points.map(function (p) { return n(p[0]) + ',' + n(p[1]); }).join(' '), fill: 'none', stroke: C.stroke, 'stroke-width': 2.4, 'stroke-linejoin': 'round' });
  }
  function model(state) {
    const core = root.PinCore;
    const key = state.key || core.CORRECT;
    const insertion = clamp(state.insertion, 0, 1);
    const sampled = core.sample(key, insertion);
    return { core: core, key: key, insertion: insertion, pins: state.pins || sampled.pins };
  }
  function lowerPin(parent, x, top, tip, halfWidth, circleTop) {
    let start;
    if (circleTop) {
      // The aligned cap follows the plug circumference. Its corners therefore
      // remain inside the plug when the complete group rotates.
      const edgeY = circleTop.cy - Math.sqrt(circleTop.r * circleTop.r - halfWidth * halfWidth);
      start = 'M ' + n(x - halfWidth) + ' ' + n(edgeY) + ' A ' + circleTop.r + ' ' + circleTop.r + ' 0 0 1 ' + n(x + halfWidth) + ' ' + n(edgeY);
    } else {
      start = 'M ' + n(x - halfWidth) + ' ' + n(top) + ' L ' + n(x + halfWidth) + ' ' + n(top);
    }
    return el(parent, 'path', {
      d: start + ' L ' + n(x + halfWidth) + ' ' + n(tip - 2 * halfWidth) + ' L ' + n(x) + ' ' + n(tip) + ' L ' + n(x - halfWidth) + ' ' + n(tip - 2 * halfWidth) + ' Z',
      fill: C.lower, stroke: C.lowerEdge, 'stroke-width': 1.6, 'stroke-linejoin': 'round'
    });
  }
  function keyShape(parent, key, x, baseline, sx, sy, options) {
    const shape = options.existing || el(parent, 'g', { 'data-part': options.part || 'key-shape' });
    const part = function (tag, name, attributes) {
      const existing = shape.querySelector('[data-part="' + name + '"]');
      if (!existing) return el(shape, tag, Object.assign({ 'data-part': name }, attributes));
      Object.keys(attributes).forEach(function (key) { existing.setAttribute(key, String(attributes[key])); });
      return existing;
    };
    // The bump key is cut from the same blank: only its edge and its length
    // differ.
    const profile = options.profile || root.PinCore.profile(key);
    const tip = options.tip || root.PinCore.TIP;
    const xAt = function (p) { return n(x + p * sx); };
    const yAt = function (p) { return n(baseline - p * sy); };
    const top = profile.map(function (p, i) { return (i ? 'L ' : 'M ') + xAt(p.x) + ' ' + yAt(p.y); }).join(' ');
    // The contact edge above is exactly the core profile. Bow, neck and
    // shoulder are outside x=0, so they never alter the sampled pin heights.
    // Bow dimensions use sx on both axes to avoid distorting the key head.
    const bowLeft = xAt(-62), bowRight = xAt(-12), bowCenterY = yAt(1.4);
    const bowTop = n(bowCenterY - 25 * sx), bowBottom = n(bowCenterY + 25 * sx);
    const corner = 10 * sx;
    const outline = top +
      ' L ' + xAt(tip) + ' ' + yAt(-1.2) +
      ' L ' + xAt(tip - 2.5) + ' ' + yAt(-2.5) +
      ' L ' + xAt(0) + ' ' + yAt(-2.5) +
      ' L ' + xAt(-7) + ' ' + yAt(-2.5) +
      ' Q ' + xAt(-10) + ' ' + yAt(-2.5) + ' ' + bowRight + ' ' + n(yAt(-2.5) + 4 * sx) +
      ' L ' + bowRight + ' ' + n(bowBottom - corner) +
      ' Q ' + bowRight + ' ' + bowBottom + ' ' + n(bowRight - corner) + ' ' + bowBottom +
      ' L ' + n(bowLeft + corner) + ' ' + bowBottom +
      ' Q ' + bowLeft + ' ' + bowBottom + ' ' + bowLeft + ' ' + n(bowBottom - corner) +
      ' L ' + bowLeft + ' ' + n(bowTop + corner) +
      ' Q ' + bowLeft + ' ' + bowTop + ' ' + n(bowLeft + corner) + ' ' + bowTop +
      ' L ' + n(bowRight - corner) + ' ' + bowTop +
      ' Q ' + bowRight + ' ' + bowTop + ' ' + bowRight + ' ' + n(bowTop + corner) +
      ' L ' + bowRight + ' ' + n(yAt(5) - 4 * sx) +
      // A filed shoulder (options.shave) ends the neck there and drops
      // straight to the blade; otherwise the shoulder is a small step.
      (options.shave ? ' Q ' + xAt(-10) + ' ' + yAt(5) + ' ' + xAt(-options.shave) + ' ' + yAt(5) + ' Z' :
        ' Q ' + xAt(-10) + ' ' + yAt(5) + ' ' + xAt(-7) + ' ' + yAt(5) +
        ' L ' + xAt(-3) + ' ' + yAt(5) +
        ' L ' + xAt(-3) + ' ' + yAt(5.5) +
        ' L ' + xAt(0) + ' ' + yAt(5.5) + ' Z');
    part('path', 'key-blade', {
      d: outline,
      fill: C.key, stroke: C.keyEdge, 'stroke-width': options.small ? 1.1 : 2, 'stroke-linejoin': 'round', 'data-part': 'key-blade',
      'data-shoulder-x': xAt(0), 'data-tip-x': xAt(tip), 'data-tip-y': yAt(0)
    });
    part('circle', 'key-bow-hole', { cx: xAt(-48), cy: bowCenterY, r: 7 * sx, fill: C.bg, stroke: C.keyEdge, 'stroke-width': options.small ? .8 : 1.5 });
    [-.7, -1.6].forEach(function (height, i) {
      part('line', 'key-groove-' + (i + 1), { x1: xAt(2), y1: yAt(height), x2: xAt(tip - 10), y2: yAt(height), stroke: '#b48b32', 'stroke-width': options.small ? .65 : 1.3 });
    });
    if (options.draggable) {
      shape.setAttribute('class', 'key-drag-target');
      shape.setAttribute('data-key-drag', 'true');
      shape.setAttribute('data-key-interactive', String(Boolean(options.interactive)));
      shape.setAttribute('aria-disabled', String(!options.interactive));
      part('path', 'key-hit-path', { d: outline, fill: 'transparent', stroke: 'transparent', 'stroke-width': 26, 'stroke-linejoin': 'round', 'pointer-events': 'all', 'data-key-drag': 'true', 'data-key-interactive': String(Boolean(options.interactive)), 'aria-hidden': 'true' });
      // The blade alone is thinner than a finger on a narrow screen. This
      // band reaches up into the pin area, and ends at the bottom of the
      // blade, where the strip of numbers begins.
      part('rect', 'key-hit-band', { x: xAt(-3), y: n(yAt(-2.5) - 90), width: n((root.PinCore.TIP + 3) * sx), height: 90, fill: 'transparent', 'pointer-events': 'all', 'data-key-drag': 'true', 'data-key-interactive': String(Boolean(options.interactive)), 'aria-hidden': 'true' });
    }
    return shape;
  }

  // A manual pick gun seen from the side, drawn for this tool after the
  // shape of guns now on sale: one large flat body shaped like a pistol (a
  // long, wide head and, under its rear half, a thick grip slanting slightly
  // back), assembly screws on the face, a knurled wheel showing through a
  // slot near the rear top corner, a sickle-shaped trigger hanging from the
  // front of the underside with a gap to the grip, and at the raised front
  // top corner a small folded clamp with one screw that holds the needle.
  // The needle leaves the clamp level, widens a little near it, and runs on
  // as a long, thin, flat rod.
  // The outline is laid out in its own units, about 550 long, and scaled by
  // s. (x, y) is where the top of the needle leaves the clamp; the needle
  // runs to the right for `reach`, and the gun hangs to the left and below.
  // pull (0 to 1) moves the trigger a little toward the grip.
  function pickGunShape(parent, x, y, s, reach, part, pull) {
    const dark = '#414f62', body = '#6f7a89', silver = '#c6ced8';
    const X = function (u) { return n(x + (335 - u) * s); }, Y = function (v) { return n(y + (v - 163) * s); };
    const P = function (u, v) { return X(u) + ' ' + Y(v); };
    const g = el(parent, 'g', { 'data-part': part, 'pointer-events': 'none', 'aria-hidden': 'true' });
    // The trigger is drawn first, so its top end hides under the body.
    const trigger = el(g, 'path', {
      d: 'M ' + P(590, 360) + ' Q ' + P(578, 505) + ' ' + P(432, 594) + ' L ' + P(422, 582) + ' Q ' + P(522, 470) + ' ' + P(526, 360) + ' Z',
      fill: silver, stroke: '#6b7685', 'stroke-width': 1.4, 'stroke-linejoin': 'round', 'data-part': part + '-trigger'
    });
    trigger.setAttribute('transform', 'rotate(' + n(12 * clamp(pull, 0, 1)) + ' ' + P(558, 372) + ')');
    el(g, 'path', {
      d: 'M ' + P(398, 112) + ' L ' + P(414, 52) + ' Q ' + P(420, 38) + ' ' + P(452, 38) + ' L ' + P(482, 44) + ' Q ' + P(500, 62) + ' ' + P(520, 62) +
        ' L ' + P(846, 62) + ' Q ' + P(880, 62) + ' ' + P(880, 98) + ' L ' + P(884, 598) + ' Q ' + P(884, 622) + ' ' + P(862, 622) +
        ' L ' + P(724, 622) + ' Q ' + P(704, 622) + ' ' + P(700, 600) + ' L ' + P(672, 400) + ' Q ' + P(664, 378) + ' ' + P(640, 378) +
        ' L ' + P(508, 366) + ' Q ' + P(486, 364) + ' ' + P(478, 338) + ' Z',
      fill: body, stroke: dark, 'stroke-width': 1.8, 'stroke-linejoin': 'round', 'data-part': part + '-body'
    });
    // The wheel that sets the strength, seen edge-on through a slot.
    el(g, 'rect', { x: X(842), y: Y(104), width: n(50 * s), height: n(112 * s), rx: n(8 * s), fill: dark });
    el(g, 'rect', { x: X(834), y: Y(110), width: n(34 * s), height: n(100 * s), rx: n(6 * s), fill: '#c9a640', stroke: '#7d6420', 'stroke-width': 1, 'data-part': part + '-wheel' });
    [128, 146, 164, 182, 200].forEach(function (v) { line(g, x + (335 - 834) * s, y + (v - 163) * s, x + (335 - 800) * s, y + (v - 163) * s, { stroke: '#7d6420', 'stroke-width': 0.8 }); });
    // Assembly screws.
    [[446, 56], [412, 114], [840, 96], [576, 262], [812, 576]].forEach(function (p) {
      el(g, 'circle', { cx: X(p[0]), cy: Y(p[1]), r: n(Math.max(1.6, 15 * s)), fill: silver, stroke: dark, 'stroke-width': 0.8 });
    });
    // The clamp at the front top corner, and its screw.
    el(g, 'path', { d: 'M ' + P(468, 134) + ' L ' + P(338, 134) + ' L ' + P(338, 180) + ' L ' + P(468, 180) + ' Z', fill: silver, stroke: '#6b7685', 'stroke-width': 1.2, 'data-part': part + '-clamp' });
    el(g, 'circle', { cx: X(372), cy: Y(152), r: n(Math.max(1.8, 13 * s)), fill: silver, stroke: dark, 'stroke-width': 1, 'data-part': part + '-screw' });
    // The needle: wider near the clamp, then long, thin, and flat.
    el(g, 'path', {
      d: 'M ' + n(x) + ' ' + n(y - 3) + ' Q ' + n(x + 10) + ' ' + n(y - 3) + ' ' + n(x + 18) + ' ' + n(y) + ' L ' + n(x + reach) + ' ' + n(y) +
        ' L ' + n(x + reach + 6) + ' ' + n(y + 2) + ' L ' + n(x + reach) + ' ' + n(y + 4) + ' L ' + n(x) + ' ' + n(y + 4) + ' Z',
      fill: C.tool, stroke: dark, 'stroke-width': 1, 'data-part': part + '-needle'
    });
    return g;
  }

  // The electric pick gun, drawn for this tool after the shape of guns on
  // sale: a dark cylinder that holds the batteries, lying on its side, with a
  // cap at each end, two rings, and two small red knobs (the bigger one, near
  // the head, is the switch here). At the head end, a small clamp with a
  // screw holds the needle, a long, thin, flat rod. The group is kept between
  // redraws; only its contents change.
  const ELEC_TRAVEL = 412, ELEC_NEEDLE = 400;
  function drawElectric(svg, state, existing, X, Y, rotated, en) {
    const g = existing || el(svg, 'g', {});
    // The two hit areas are kept, not drawn again: a touch whose target is
    // taken out of the page is cancelled by some browsers.
    let band = g.querySelector(':scope > [data-part="elec-hit-band"]'), hit = g.querySelector(':scope > [data-part="elec-switch-hit"]');
    Array.from(g.childNodes).forEach(function (child) { if (child !== band && child !== hit) child.remove(); });
    const keep = function (node, tag, attributes) {
      if (!node) return el(g, tag, attributes);
      Object.keys(attributes).forEach(function (key) { node.setAttribute(key, String(attributes[key])); });
      return node;
    };
    const p = clamp(state.toolInserted, 0, 1), lift = p === 1 ? clamp(state.toolLift, 0, 5) : 0;
    const shake = Number(state.elecShake) || 0;
    const tip = X(130) - (1 - p) * ELEC_TRAVEL + shake * 0.6;
    const ny = Y(p === 1 ? lift : -0.7) + shake;
    const front = tip - ELEC_NEEDLE;
    const attributes = {
      'data-part': 'elec-assembly', 'data-elec-body': 'true', class: 'tool-drag-target elec-body', role: 'slider',
      tabindex: rotated ? -1 : 0, 'aria-disabled': String(rotated), 'aria-orientation': 'vertical',
      'aria-label': en ? 'Electric pick gun. Left and right arrow keys move it in and out, up and down change the needle height, Enter works the switch.' : '電動ピックガン。左右の矢印キーで出し入れ、上下で針の高さ、Enterキーでスイッチ',
      'aria-valuemin': 0, 'aria-valuemax': 5, 'aria-valuenow': lift, 'aria-valuetext': state.elecText || '',
      'data-inserted': p, 'data-lift': lift, 'data-on': String(Boolean(state.elecOn))
    };
    Object.keys(attributes).forEach(function (key) { g.setAttribute(key, String(attributes[key])); });
    const dark = '#2f3640', edge = '#151a20', silver = '#c6ced8', red = '#c0392b';
    const cy = ny + 2;
    // One band around the gun and the needle takes the touch.
    band = keep(band, 'rect', { x: n(front - 150), y: n(cy - 42), width: n(ELEC_NEEDLE + 170), height: 84, fill: 'transparent', 'pointer-events': 'all', 'data-elec-drag': 'true', 'data-part': 'elec-hit-band', 'aria-hidden': 'true' });
    // The needle: wider near the clamp, then long, thin, and flat.
    el(g, 'path', { d: 'M ' + n(front) + ' ' + n(ny - 3) + ' Q ' + n(front + 10) + ' ' + n(ny - 3) + ' ' + n(front + 18) + ' ' + n(ny) + ' L ' + n(tip - 6) + ' ' + n(ny) + ' L ' + n(tip) + ' ' + n(ny + 2) + ' L ' + n(tip - 6) + ' ' + n(ny + 4) + ' L ' + n(front) + ' ' + n(ny + 4) + ' Z', fill: C.tool, stroke: '#414f62', 'stroke-width': 1, 'pointer-events': 'none', 'data-part': 'elec-needle' });
    // Clamp and screw.
    el(g, 'rect', { x: n(front - 14), y: n(cy - 8), width: 14, height: 16, rx: 2, fill: silver, stroke: '#6b7685', 'stroke-width': 1.2, 'pointer-events': 'none', 'data-part': 'elec-clamp' });
    el(g, 'circle', { cx: n(front - 7), cy: n(cy), r: 2.6, fill: '#8a96a6', 'pointer-events': 'none' });
    // Head cap, the long tube, and the bottom cap, with two rings.
    const head = front - 14;
    el(g, 'rect', { x: n(head - 20), y: n(cy - 16), width: 22, height: 32, rx: 7, fill: dark, stroke: edge, 'stroke-width': 1.6, 'pointer-events': 'none', 'data-part': 'elec-head' });
    el(g, 'rect', { x: n(head - 102), y: n(cy - 14), width: 84, height: 28, rx: 3, fill: dark, stroke: edge, 'stroke-width': 1.6, 'pointer-events': 'none', 'data-part': 'elec-tube' });
    el(g, 'rect', { x: n(head - 114), y: n(cy - 15), width: 14, height: 30, rx: 5, fill: dark, stroke: edge, 'stroke-width': 1.6, 'pointer-events': 'none', 'data-part': 'elec-cap' });
    [head - 20, head - 102].forEach(function (x) { line(g, x, cy - 15, x, cy + 15, { stroke: '#5b6573', 'stroke-width': 2, 'pointer-events': 'none' }); });
    // The two red knobs on the top edge; the bigger one is the switch.
    el(g, 'rect', { x: n(head - 52), y: n(cy - 21), width: 8, height: 7, rx: 2, fill: red, stroke: '#7a1f16', 'stroke-width': 1, 'pointer-events': 'none' });
    el(g, 'rect', { x: n(head - 40), y: n(cy - 24), width: 12, height: 10, rx: 2, fill: red, stroke: '#7a1f16', 'stroke-width': 1, 'pointer-events': 'none', 'data-part': 'elec-switch-knob' });
    // The name sits just under the gun and moves with it. Its right end
    // lines up with the head; when the gun has moved out past the left edge
    // of a narrow frame, the name stays at that edge, next to the needle.
    // It stays left of the lock face, so it never crosses the lock.
    const words = en ? ['Electric', 'pick gun'] : ['電動', 'ピックガン'];
    const labelWidth = en ? 104 : 115;
    const labelX = Math.min(Math.max(head - labelWidth, state.crop !== false ? 366 : -6), 481 - labelWidth);
    words.forEach(function (content, i) {
      text(g, labelX, cy + 40 + i * 26, content, { 'font-size': KEY_LABEL, fill: C.tool, 'pointer-events': 'none', 'data-part': 'elec-label' });
    });
    if (state.elecOn) {
      // Shaking: a few short lines by the needle. They stay still when the
      // operating system asks for less motion.
      [0, 1, 2].forEach(function (i) { line(g, front + 24 + i * 9, ny - 7, front + 30 + i * 9, ny - 14, { stroke: C.selected, 'stroke-width': 2, 'pointer-events': 'none', 'data-part': 'elec-shaking' }); });
      [0, 1, 2].forEach(function (i) { line(g, Math.max(front + 40, tip - 30) + i * 9, ny - 7, Math.max(front + 40, tip - 30) + 6 + i * 9, ny - 14, { stroke: C.selected, 'stroke-width': 2, 'pointer-events': 'none' }); });
    }
    // The switch can be pressed in the diagram. Its touch area is larger
    // than the knob. The button below does the same for the keyboard.
    // Everything drawn this time goes below it, so it stays on top.
    if (hit) while (hit.nextSibling) g.insertBefore(hit.nextSibling, hit);
    keep(hit, 'circle', { cx: n(head - 34), cy: n(cy - 19), r: 46, fill: 'transparent', 'pointer-events': 'all', 'data-elec-switch': 'true', 'data-elec-drag': 'true', class: 'elec-switch-target', 'data-part': 'elec-switch-hit', 'aria-hidden': 'true' });
    return g;
  }

  // The bump key. It is cut from the same blank as the key in the key tab,
  // so it is drawn with the same head and blade; only the edge differs: all
  // cuts at the lowest height, a peak between neighbouring cuts and one
  // more behind the last cut, and the shoulder and the tip filed down (the
  // key to compare with an unfiled tip keeps its tip). A rubber ring sits on the shoulder
  // (between the shoulder and the face of the lock). A bump hammer strikes
  // the head. The group is kept between redraws; only its contents change.
  const BUMP_RING_COLOR = '#25292f';
  function drawBump(svg, state, existing, X, Y, rotated, en) {
    const g = existing || el(svg, 'g', {});
    // The two hit areas are kept, not drawn again: a touch whose target is
    // taken out of the page is cancelled by some browsers.
    let band = g.querySelector(':scope > [data-part="bump-hit-band"]'), hit = g.querySelector(':scope > [data-part="bump-strike-hit"]');
    Array.from(g.childNodes).forEach(function (child) { if (child !== band && child !== hit) child.remove(); });
    const keep = function (node, tag, attributes) {
      if (!node) return el(g, tag, attributes);
      Object.keys(attributes).forEach(function (key) { node.setAttribute(key, String(attributes[key])); });
      return node;
    };
    const core = root.PinCore, sx = 3, sy = Y(0) - Y(1);
    const variant = Object.prototype.hasOwnProperty.call(core.BUMP_VARIANTS, state.bumpVariant) ? state.bumpVariant : 'filed', shape0 = core.BUMP_VARIANTS[variant];
    const p = clamp(state.bumpP, 0, 1), keyX = X(core.bumpOffset(p, p === 1 ? clamp(state.bumpSqueeze || 0, 0, 1) : 0, variant));
    const attributes = {
      'data-part': 'bump-assembly', 'data-bump-body': 'true', class: 'tool-drag-target bump-body', role: 'slider',
      tabindex: rotated ? -1 : 0, 'aria-disabled': String(rotated), 'aria-orientation': 'horizontal',
      'aria-label': en ? 'Bump key. Left and right arrow keys move it out and in, Enter strikes it.' : 'バンプキー。左右の矢印キーで出し入れ、Enterキーでたたく',
      'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(p * 100), 'aria-valuetext': state.bumpText || '',
      'data-position': n(p)
    };
    Object.keys(attributes).forEach(function (key) { g.setAttribute(key, String(attributes[key])); });
    const xAt = function (v) { return n(keyX + v * sx); };
    // One band along the blade takes the touch, like the key in the key tab.
    band = keep(band, 'rect', { x: xAt(-core.BUMP_SHAVE), y: n(Y(-2.5) - 90), width: n((shape0.tip + core.BUMP_SHAVE) * sx), height: 90, fill: 'transparent', 'pointer-events': 'all', 'data-bump-drag': 'true', 'data-part': 'bump-hit-band', 'aria-hidden': 'true' });
    const shape = keyShape(g, core.BUMP_KEY, keyX, Y(0), sx, sy, { small: false, profile: core.bumpProfile(variant), tip: shape0.tip, shave: core.BUMP_SHAVE, part: 'bump-key-shape' });
    shape.setAttribute('pointer-events', 'none');
    shape.setAttribute('data-variant', variant);
    // The key with an unfiled tip: its tip touches the back of the plug.
    // A short wall marks the back, and a mark where the tip touches it.
    if (variant === 'tipless') {
      const stop = X(core.BUMP_STOP);
      line(g, stop, Y(5.5), stop, Y(-2.9), { stroke: C.stroke, 'stroke-width': 3, 'pointer-events': 'none', 'data-part': 'bump-plug-back' });
      if (p === 1) {
        el(g, 'polygon', { points: n(stop + 4) + ',' + n(Y(0)) + ' ' + n(stop + 16) + ',' + n(Y(0) - 8) + ' ' + n(stop + 16) + ',' + n(Y(0) + 8), fill: C.blocked, 'pointer-events': 'none', 'data-part': 'bump-tip-touch' });
        if (state.crop === false) text(g, stop - 4, Y(-5.6), en ? 'The tip hits the back' : '先が奥に当たる', { 'font-size': KEY_LABEL, 'text-anchor': 'end', fill: C.blocked, 'pointer-events': 'none', 'data-part': 'bump-tip-label' });
      }
    }
    // Head of the key, as in the key tab.
    const cy = Y(1.4), bowLeft = keyX - 62 * sx, bowRight = keyX - 12 * sx, bowBottom = cy + 25 * sx;
    // The rubber ring on the filed shoulder, squeezed between the shoulder
    // and the face of the lock; a strike squeezes it a little more.
    // Uncompressed, the ring is a little thicker than where it rests.
    const ringFull = (shape0.ring + 1) * sx;
    const lockFace = X(0), shoulder = keyX - core.BUMP_SHAVE * sx, thick = clamp(lockFace - shoulder, 2, ringFull), bulge = (ringFull - thick) / 4;
    const ringTop = Y(6.1) - bulge, ringBottom = Y(-3.1) + bulge, ringX = shoulder + thick / 2;
    el(g, 'rect', { x: n(shoulder), y: n(ringTop), width: n(thick), height: n(ringBottom - ringTop), rx: n(Math.min(6, thick / 2)), fill: BUMP_RING_COLOR, 'fill-opacity': .55, stroke: BUMP_RING_COLOR, 'stroke-width': 2, 'pointer-events': 'none', 'data-part': 'bump-ring', 'data-thickness': n(thick) });
    // The bump hammer: its face meets the back of the head of the key, along
    // the key; the handle hangs straight down, left of the names. Between
    // strikes it is swung back; a strike swings it in about the grip.
    bumpHammer(g, bowLeft - 2, cy, 1, 12 * clamp(state.hammer === undefined ? 1 : state.hammer, 0, 1), 'bump-hammer');
    // Names, apart from each other, each with a leader to its own part:
    // the ring's name just left of the face of the lock, the key's name
    // lower down at the left, under the head.
    const cropped = state.crop !== false, left = cropped ? 312 : -10, right = cropped ? 874 : 1000;
    const inView = function (x) { return x >= left + 4 && x <= right - 4; };
    const ringWidth = en ? 126 : 96, ringEnd = clamp(ringX + 60, left + ringWidth + 6, lockFace - 6), ringY = cy + 103;
    const ringShown = inView(ringX);
    if (ringShown) {
      text(g, ringEnd, ringY, en ? 'Rubber ring' : 'ゴムの輪', { 'font-size': KEY_LABEL, 'text-anchor': 'end', fill: BUMP_RING_COLOR, 'pointer-events': 'none', 'data-part': 'bump-ring-label' });
      const lead = clamp(ringX, ringEnd - ringWidth + 12, ringEnd - 12);
      line(g, lead, ringY - 24, ringX, ringBottom + 3, { stroke: BUMP_RING_COLOR, 'stroke-width': 1.5, 'pointer-events': 'none', 'data-part': 'bump-ring-leader' });
    }
    // With the key out of the lock, the ring's name is at the left too: the
    // key's name then goes to the right of it, so its leader meets the blade.
    const keyName = ringShown && p === 0 ? ringEnd + 16 : Math.max(bowLeft + 10, left + 6), keyY = cy + 141, tx = keyName + 20;
    const onBow = tx >= bowLeft + 30 && tx <= bowRight - 30, onBlade = tx >= keyX && tx <= keyX + (shape0.tip - 4) * sx;
    text(g, keyName, keyY, en ? 'Bump key' : 'バンプキー', { 'font-size': KEY_LABEL, fill: C.keyEdge, 'pointer-events': 'none', 'data-part': 'bump-label' });
    if (onBow || onBlade) line(g, tx, keyY - 24, tx, (onBow ? bowBottom : Y(-2.5)) + 3, { stroke: C.keyEdge, 'stroke-width': 1.5, 'pointer-events': 'none', 'data-part': 'bump-key-leader' });
    // Pressing the hammer or the head strikes, like the button below. It is
    // an extra way in: keyboard users and screen readers use the button.
    // Everything drawn this time goes below it, so it stays on top.
    if (hit) while (hit.nextSibling) g.insertBefore(hit.nextSibling, hit);
    // It reaches from the hammer over the head to the neck, so enough of it
    // stays in the narrow window to press, and stops before the filed
    // shoulder, where the band along the blade (dragged sideways) begins.
    keep(hit, 'rect', { x: n(bowLeft - 130), y: n(cy - 80), width: n(keyX - (core.BUMP_SHAVE + 1) * sx - bowLeft + 130), height: 160, fill: 'transparent', 'pointer-events': 'all', class: 'gun-trigger-target', 'data-bump-strike': 'true', 'data-bump-drag': 'true', 'data-locked': String(Boolean(state.gunLocked)), 'aria-hidden': 'true', 'data-part': 'bump-strike-hit' });
    return g;
  }

  // A bump hammer, drawn for this tool after the shape of bump hammers on
  // sale: a short cylinder of hard plastic as the head, its flat end the
  // striking face, fixed across the top of a long, thin, flat handle that
  // flexes, with a rubber grip on its lower half. The face points along the
  // key (to the right) and the handle hangs straight down from the back of
  // the head. angle swings the whole hammer back about the bottom of the
  // grip (degrees, counterclockwise). s scales it; length, if given, is the
  // length of the handle below the middle of the head.
  function bumpHammer(parent, face, cy, s, angle, part, length) {
    const head = 80 * s, tall = 100 * s, thick = 12 * s, grip = 22 * s;
    length = length || 280 * s;
    const back = face - head, pivotX = back + thick / 2, pivotY = cy + length;
    const g = el(parent, 'g', { 'data-part': part, 'pointer-events': 'none', transform: 'rotate(' + n(-angle) + ' ' + n(pivotX) + ' ' + n(pivotY) + ')' });
    // The flexible handle: a thin strip seen edge on.
    el(g, 'rect', { x: n(back), y: n(cy - tall / 2), width: n(thick), height: n(length), rx: n(thick / 2), fill: '#9aa6b4', stroke: '#5d6876', 'stroke-width': 1.2 * Math.max(s, .6), 'data-part': part + '-handle' });
    // The rubber grip on the lower part, with a few ribs.
    const gripTop = cy + tall / 2 + (length - tall / 2) * .3;
    el(g, 'rect', { x: n(pivotX - grip / 2), y: n(gripTop), width: n(grip), height: n(pivotY - gripTop), rx: n(grip / 2.5), fill: '#2b3038', stroke: '#14171b', 'stroke-width': 1.2 * Math.max(s, .6), 'data-part': part + '-grip' });
    for (let y = gripTop + 14 * s; y < pivotY - 8 * s; y += 14 * s) {
      line(g, pivotX - grip / 2 + 2 * s, y, pivotX + grip / 2 - 2 * s, y, { stroke: '#4a515c', 'stroke-width': 1.4 * Math.max(s, .6) });
    }
    // The head: a short cylinder of hard plastic, seen from the side, with
    // its flat striking face on the right.
    el(g, 'rect', { x: n(back), y: n(cy - tall / 2), width: n(head), height: n(tall), rx: n(5 * s), fill: '#3c434e', stroke: '#1c2026', 'stroke-width': 1.6 * Math.max(s, .6), 'data-part': part + '-head' });
    el(g, 'rect', { x: n(face - 12 * s), y: n(cy - tall / 2), width: n(12 * s), height: n(tall), rx: n(4 * s), fill: '#59626f', stroke: '#1c2026', 'stroke-width': 1.2 * Math.max(s, .6), 'data-part': part + '-face' });
    // A highlight along the top of the cylinder.
    line(g, back + 8 * s, cy - tall / 2 + 12 * s, face - 18 * s, cy - tall / 2 + 12 * s, { stroke: '#6f7987', 'stroke-width': 4 * s, 'stroke-linecap': 'round' });
    return g;
  }

  // A driver pin: a plain rectangle, or the outline of a spool or a
  // mushroom pin (widths from PinCore.securityOutline, bottom to top).
  // bottom and top are screen y values; halfWidth is half the full width.
  function driverPin(parent, x, bottom, top, halfWidth, shape, attrs) {
    if (!shape) return el(parent, 'rect', Object.assign({ x: x - halfWidth, y: top, width: halfWidth * 2, height: bottom - top, rx: 2 }, attrs));
    const outline = root.PinCore.securityOutline(shape), length = root.PinCore.TOP_LENGTH;
    const at = function (p) { return n(bottom + (top - bottom) * p.y / length); };
    const left = outline.map(function (p) { return n(x - halfWidth * p.w) + ' ' + at(p); });
    const right = outline.slice().reverse().map(function (p) { return n(x + halfWidth * p.w) + ' ' + at(p); });
    return el(parent, 'path', Object.assign({ d: 'M ' + left.concat(right).join(' L ') + ' Z', 'stroke-linejoin': 'round', 'data-shape': shape }, attrs));
  }

  function crossBadge(parent, x, y, radius, part) {
    const badge = el(parent, 'g', { 'data-part': part, 'aria-hidden': 'true' });
    const arm = radius * .45;
    el(badge, 'circle', { cx: n(x), cy: n(y), r: radius, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5 });
    line(badge, x - arm, y - arm, x + arm, y + arm, { stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    line(badge, x - arm, y + arm, x + arm, y - arm, { stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    return badge;
  }

  function arrowBadge(parent, x, y, radius, part) {
    const badge = el(parent, 'g', { 'data-part': part, 'aria-hidden': 'true' });
    const arm = radius * .55;
    el(badge, 'circle', { cx: n(x), cy: n(y), r: radius, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5 });
    el(badge, 'path', { d: 'M ' + n(x) + ' ' + n(y + arm) + ' V ' + n(y - arm) + ' M ' + n(x - arm) + ' ' + n(y) + ' L ' + n(x) + ' ' + n(y - arm) + ' L ' + n(x + arm) + ' ' + n(y), fill: 'none', stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
    return badge;
  }

  function renderSide(svg, state) {
    const m = model(state);
    const en = state.lang === 'en';
    const isTool = state.mode === 'tool';
    const previousTool = isTool ? svg.querySelector('[data-part="tool-assembly"]') : null;
    const previousKey = !isTool ? svg.querySelector('[data-part="key-shape"]') : null;
    // The electric pick gun keeps its group too, so keyboard focus stays on
    // it while it is redrawn many times a second.
    let previousElec = isTool ? svg.querySelector('[data-part="elec-assembly"]') : null;
    if (previousElec && !state.electric) { previousElec.remove(); previousElec = null; }
    let previousBump = isTool ? svg.querySelector('[data-part="bump-assembly"]') : null;
    if (previousBump && !state.bump) { previousBump.remove(); previousBump = null; }
    const rotated = (isTool ? Math.abs(clamp(state.angle, -35, 35)) : clamp(state.angle, 0, 35)) > 0;
    const x0 = 492, base = 300, sx = 3, sy = 8;
    // The pick tab needs a deeper keyway for the pick, and a strip below the
    // lock that is tall enough for a finger to press each number.
    const lockBottom = isTool ? 368 : 340;
    const pinLabelY = isTool ? 404 : 367;
    const selected = Number(state.selected || 0);
    // The key tab frames the chosen pin only while that choice is on screen.
    const marked = !isTool && state.markSelected !== false;
    const X = function (x) { return x0 + x * sx; };
    const Y = function (y) { return base - y * sy; };
    reset(svg, 1000, isTool ? 480 : 430,
      en ? 'Five pin pairs seen from the side' : '5組のピンを横から見た図',
      isTool && state.gun
        ? (en ? 'The needle of the pick gun lies under the five key pins and strikes them from below. The key pins hardly move, and only the driver pins jump.' : 'ピックガンの針が5本の下ピンの下にあり、下からたたきます。下ピンはほとんど動かず、上ピンだけが跳ねます。')
        : isTool && state.electric
        ? (en ? 'The needle of the electric pick gun goes under the five key pins and lifts them together. While it is switched on, the needle keeps shaking and the driver pins bounce.' : '電動ピックガンの針が5本の下ピンの下に入り、まとめて押し上げます。スイッチを入れている間は針が震え続け、上ピンが跳ねます。')
        : isTool && state.bump
        ? (en ? 'A bump key with every cut at the deepest depth and its shoulder and tip filed down is in the lock, with a thin rubber ring between its shoulder and the lock. Every key pin rests a little way up the ramp of its cut. A bump hammer strikes the head of the key.' : '切り込みを全部いちばん深くし、肩と先を少し削ったバンプキーが鍵穴に入り、肩と錠前の間に薄いゴムの輪が挟まっています。どの下ピンも切り込みの斜面に少し乗っています。バンプハンマーが鍵の頭をたたきます。')
        : isTool
        ? (en ? 'The pick keeps its shape as it moves up. The key pin on its tip rises with it, together with the driver pin and spring above.' : 'ピックは形を変えずに上がります。先に乗った下ピンと、その上の上ピン・バネが一緒に上がります。')
        : (en ? 'The key enters from the left. The tip of each key pin follows the cuts of the key. The driver pins and springs move with it.' :'左から鍵が入ります。下ピンの先が鍵山をたどり、上ピンとバネも上下します。'), [previousTool || previousKey, previousElec, previousBump]);
    svg.setAttribute('role', 'group');
    // Narrow layouts show the lock and what is just outside it, so the pins
    // stay large. Everything is drawn in both cases; only the visible window
    // differs. Mechanical coordinates are shared.
    const cropped = state.crop !== false;
    const view = isTool ? (state.bump ? BUMP_VIEW : TOOL_VIEW) : KEY_VIEW;
    const tall = cropped && Boolean(state.tall);
    svg.setAttribute('viewBox', tall ? view.tall : cropped ? view.crop : view.full);
    svg.setAttribute('data-window', cropped ? 'crop' : 'full');
    const background = svg.querySelector(':scope > rect');
    background.setAttribute('x', '-110');
    background.setAttribute('width', '1110');
    if (isTool) {
      ['scale-x', 'travel', 'x', 'bottom'].forEach(function (name) { svg.removeAttribute('data-key-' + name); });
      svg.setAttribute('data-tool-origin-x', x0);
      svg.setAttribute('data-tool-origin-y', base);
      svg.setAttribute('data-tool-scale-x', sx);
      svg.setAttribute('data-tool-scale-y', sy);
    } else {
      ['origin-x', 'origin-y', 'scale-x', 'scale-y'].forEach(function (name) { svg.removeAttribute('data-tool-' + name); });
      svg.setAttribute('data-key-scale-x', sx);
      svg.setAttribute('data-key-travel', m.core.TIP);
      // Where the key is now, and where the strip of numbers below it begins.
      svg.setAttribute('data-key-x', n(X(m.core.TIP * (m.insertion - 1))));
      svg.setAttribute('data-key-bottom', NUMBER_STRIP_TOP);
    }
    // The bump key is longer than the other keys (it runs one pitch past the
    // last cut), so with it the lock is drawn a little longer.
    const lockLength = isTool && state.bump ? 160 : 140;
    el(svg, 'rect', { x: X(0), y: 96, width: lockLength * sx, height: lockBottom - 96, rx: 12, fill: C.housing, stroke: C.stroke, 'stroke-width': 2, 'data-part': 'housing-side' });
    el(svg, 'rect', { x: X(0), y: Y(10), width: lockLength * sx, height: isTool ? lockBottom - Y(10) : 108, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.4, 'data-part': 'plug-side' });
    // Open chambers are drawn before the moving components. Pin widths and
    // lengths do not change during insertion; only their y positions change.
    m.pins.forEach(function (pin, i) {
      const x = X(pin.x);
      el(svg, 'rect', { x: x - 13, y: Y(24) - 2, width: 26, height: 208, rx: 3, fill: C.chamber, stroke: '#9aaeb7', 'stroke-width': 1 });
      if (i === selected && marked) el(svg, 'rect', { x: x - 20, y: 101, width: 40, height: 231, rx: 7, fill: 'none', stroke: C.selected, 'stroke-width': 2, 'stroke-dasharray': '4 4' });
    });
    const keywayFloor = isTool ? 364 : Y(-2.9);
    el(svg, 'rect', { x: X(0), y: Y(5.5), width: lockLength * sx - 8, height: isTool ? keywayFloor - Y(5.5) : 66, fill: C.chamber, 'data-part': 'keyway-side' });
    line(svg, X(0), keywayFloor, X(lockLength), keywayFloor, { stroke: C.stroke, 'stroke-width': 2, 'data-part': 'keyway-floor' });
    // The few labels left inside the drawing use one size, large enough to
    // stay legible when the cropped window is shown on a 320px screen.
    // Labels and guide lines never take a touch meant for the key or the pick.
    text(svg, 496, 86, en ? 'Housing' : '外筒', { 'font-size': KEY_LABEL, fill: C.muted, 'pointer-events': 'none' });
    text(svg, 496, 248, en ? 'Plug' : '内筒', { 'font-size': KEY_LABEL, 'pointer-events': 'none' });
    text(svg, 366, 206, en ? 'Shear line' : 'シアライン', { 'font-size': KEY_LABEL, fill: C.shear, 'font-weight': en ? 400 : 700, 'pointer-events': 'none' });
    if (rotated) {
      (en ? ['Pins shown', 'before turning'] : ['回す前の', 'ピンの位置']).forEach(function (content, i) {
        text(svg, 366, 124 + i * 30, content, { 'font-size': KEY_LABEL, fill: '#5b3c81', 'pointer-events': 'none', 'data-part': 'before-turning-note' });
      });
    }
    if (!isTool && state.hint) {
      const hint = el(svg, 'g', { 'data-part': 'drag-hint', 'aria-hidden': 'true', 'pointer-events': 'none' });
      text(hint, 420, 247, en ? 'Drag' : '右へ', { 'font-size': KEY_LABEL, 'text-anchor': 'end', fill: C.selected, 'font-weight': 700 });
      line(hint, 428, 239, 462, 239, { stroke: C.selected, 'stroke-width': 4 });
      el(hint, 'polygon', { points: '462,230 462,248 480,239', fill: C.selected });
    }

    if (isTool) {
      const target = clamp(state.toolPosition, 0, 1) * m.core.TIP;
      const inserted = clamp(state.toolInserted, 0, 1);
      const tipX = X(target) - (target + 12) * sx * (1 - inserted);
      const lift = inserted === 1 ? clamp(state.toolLift, 0, 5) : 0;
      const tipY = Y(lift);
      // This geometry is invariant: insertion and lift translate the complete
      // tool, including its grip. The shaft begins six model units below the
      // tip, leaving clearance below the other pins even at maximum lift.
      // Keep the original touch target connected throughout a gesture so input
      // handling never refers to a detached hit region after a redraw.
      const tool = previousTool || el(svg, 'g', {});
      const attributes = { transform: 'translate(' + n(tipX) + ' ' + n(tipY) + ')', 'data-part': 'tool-assembly', 'data-tip-x': n(tipX), 'data-tip-y': n(tipY), 'data-lift': lift, class: 'tool-drag-target', 'data-tool-drag': 'true', 'aria-disabled': String(rotated) };
      Object.keys(attributes).forEach(function (key) { tool.setAttribute(key, String(attributes[key])); });
      if (previousTool) {
        // Move the rebuilt background behind the pick, without detaching the
        // pick or its hit regions. Foreground pins are appended below.
        // The electric pick gun, if kept, already sits after the pick.
        Array.from(svg.childNodes).forEach(function (node) { if (node !== tool && node !== previousElec && node !== previousBump) svg.insertBefore(node, tool); });
      } else {
        const toolPath = 'M -405 48 L -20 48 Q -6 48 -3 20 L 0 3 L 0 0';
        el(tool, 'path', { d: toolPath, fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round', 'data-part': 'tool' });
        el(tool, 'rect', { x: -445, y: 39, width: 80, height: 18, rx: 7, fill: '#798597', stroke: '#414f62', 'stroke-width': 2, 'data-part': 'tool-handle' });
        // One band around the shaft takes the touch. It is tall enough for
        // a finger on a 320px screen, reaches one pin pitch past the tip, and
        // ends where the strip of numbers begins when the pick is down.
        // style.css gives the pick an :active rule on purpose: without it,
        // a touch near the bottom of the band is handed to the number below.
        el(tool, 'rect', { x: -445, y: -22, width: 481, height: 90, fill: 'transparent', 'pointer-events': 'all', 'data-tool-drag': 'true', 'data-part': 'tool-hit-band', 'aria-hidden': 'true' });
      }
      // With the pick gun, the pick is put away. Its group stays in place,
      // hidden, so that the touch handling keeps the same elements.
      if (state.gun || state.electric || state.bump) tool.setAttribute('display', 'none');
      else tool.removeAttribute('display');
      if (state.electric) {
        drawElectric(svg, state, previousElec, X, Y, rotated, en);
      }
      if (state.bump) drawBump(svg, state, previousBump, X, Y, rotated, en);
      if (inserted === 0 && !state.gun && !state.electric && !state.bump) {
        // Until the pick goes in, name the rod that waits outside the lock.
        text(svg, 366, 336, en ? 'Pick' : 'ピック', { 'font-size': KEY_LABEL, fill: C.tool, 'pointer-events': 'none', 'data-part': 'tool-label' });
      }
      if (state.gun) {
        // The pick gun outside the lock, its needle under all five key pins.
        // The trigger moves the whole gun up a little, so the needle strikes
        // the tips of the key pins.
        const strike = clamp(state.needle, 0, 1);
        const rest = 0.7;
        const ny = Y(-rest * (1 - strike));
        const gunGroup = pickGunShape(svg, 486, ny, 0.22, X(126) - 486, 'gun', strike);
        gunGroup.setAttribute('data-part', 'gun-assembly');
        gunGroup.setAttribute('data-needle', n(strike));
        text(svg, 366, 252, en ? 'Pick gun' : 'ピックガン', { 'font-size': KEY_LABEL, fill: C.tool, 'pointer-events': 'none', 'data-part': 'gun-label' });
        // Pressing the gun in the diagram pulls the trigger, like the button
        // below the diagram. It is an extra way in: keyboard users and screen
        // readers use the button, so this target is hidden from them.
        el(svg, 'rect', { x: 362, y: n(Y(-rest) - 36), width: 120, height: n(414 - (Y(-rest) - 36)), fill: 'transparent', 'pointer-events': 'all', class: 'gun-trigger-target', 'data-gun-trigger': 'true', 'data-locked': String(Boolean(state.gunLocked)), 'aria-hidden': 'true', 'data-part': 'gun-trigger-hit' });
      }
      // With the bump key, the key itself is turned: no wrench is drawn.
      if (state.tension && !state.bump) {
        // The short inserted leg lies on the keyway floor and ends before the
        // first pin chamber. Its outside leg hangs down in front of the lock.
        el(svg, 'path', { d: 'M 486 440 V 358 H 522', fill: 'none', stroke: C.shear, 'stroke-width': 6, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round', 'pointer-events': 'none', 'data-part': 'tension-wrench-side' });
        // With the pick gun hanging in front of the lock, the name goes inside
        // the keyway, just above the wrench's inserted leg.
        if (state.gun) text(svg, 498, 350, en ? 'Wrench' : 'レンチ', { 'font-size': KEY_LABEL, fill: C.shear, 'pointer-events': 'none', 'data-part': 'tension-label' });
        else text(svg, 479, 398, en ? 'Wrench' : 'レンチ', { 'font-size': KEY_LABEL, 'text-anchor': 'end', fill: C.shear, 'pointer-events': 'none', 'data-part': 'tension-label' });
      }
    } else {
      const keyX = X(m.core.TIP * (m.insertion - 1));
      const interactive = state.keyInteractive !== false && !rotated;
      keyShape(svg, m.key, keyX, base, sx, sy, { small: false, existing: previousKey, draggable: true, interactive: interactive });
      if (previousKey) {
        // Keep the touched key and its hit path connected; only their drawing
        // attributes change. Rebuilt background stays behind the stable key.
        Array.from(svg.childNodes).forEach(function (node) { if (node !== previousKey) svg.insertBefore(node, previousKey); });
      }
      // The key is also a slider, so the arrow keys can move it.
      const percent = Math.round(m.insertion * 100);
      const slider = {
        role: 'slider', tabindex: 0, 'aria-orientation': 'horizontal', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': percent,
        'aria-valuetext': percent === 0 ? (en ? 'Outside the lock' : '錠前の外') : percent === 100 ? (en ? 'Fully inserted' : '奥まで入った') : percent + '%',
        'aria-label': en ? 'Key. Drag it, or use the left and right arrow keys.' : '鍵。ドラッグか、左右の矢印キーで動かす'
      };
      const keyGroup = svg.querySelector('[data-part="key-shape"]');
      Object.keys(slider).forEach(function (name) { keyGroup.setAttribute(name, String(slider[name])); });
    }

    m.pins.forEach(function (pin, i) {
      const x = X(pin.x);
      // The pins are only looked at. A touch on them goes to the key or the
      // pick underneath; the numbers below have their own tap areas.
      const group = el(svg, 'g', { 'data-pin': i + 1, 'pointer-events': 'none' });
      // A pin is marked as blocking only once the key has stopped at the back.
      const blocked = !isTool && Boolean(state.showBlockers) && !pin.aligned;
      const aligned = !isTool && Boolean(pin.aligned);
      // Pick tab: a driver pin that stayed up, the pin pinched right now, and
      // a key pin lifted across the shear line while the turning force is on.
      const held = isTool && Boolean(pin.set);
      // The hint switch of the pick can hide which pin is pinched.
      const pinched = isTool && Boolean(pin.binding) && !held && state.hint !== false;
      const over = isTool && Boolean(state.tension) && Boolean(pin.overset);
      if (isTool) {
        group.setAttribute('data-set', String(held));
        group.setAttribute('data-binding', String(pinched));
        group.setAttribute('data-overset', String(over));
      } else {
        group.setAttribute('data-aligned', String(aligned));
        group.setAttribute('data-blocked', String(blocked));
      }
      spring(group, x, Y(m.core.CEILING), Y(pin.upperTop), 7);
      driverPin(group, x, Y(pin.upperTop - m.core.TOP_LENGTH), Y(pin.upperTop), 9, isTool ? pin.shape : null, { fill: held ? C.good : C.upper, stroke: held ? C.goodEdge : pinched ? C.blocked : C.upperEdge, 'stroke-width': pinched ? 3 : 1.6, 'data-part': 'upper-pin' });
      const lower = lowerPin(group, x, Y(pin.boundary), Y(pin.lift), 9);
      lower.setAttribute('data-part', 'lower-pin');
      lower.setAttribute('data-tip-x', n(x));
      lower.setAttribute('data-tip-y', n(Y(pin.lift)));
      const shortNow = isTool && state.shooter && (state.shortNow || []).indexOf(i) >= 0;
      const shortAfter = isTool && state.shooter && (state.shortAfter || []).indexOf(i) >= 0;
      if (isTool && (state.gun || state.electric || state.bump)) {
        // With either pick gun the numbers only name the pins; nothing to press.
        const label = el(group, 'g', { 'data-part': 'gun-pin-number', 'data-short': String(shortAfter) });
        el(label, 'circle', { cx: x, cy: pinLabelY, r: 17, fill: held ? C.good : C.bg, stroke: shortAfter ? C.blocked : held ? C.good : C.stroke, 'stroke-width': shortAfter ? 3.5 : 1.4 });
        text(label, x, pinLabelY + 8, String(i + 1), { 'text-anchor': 'middle', 'font-size': KEY_LABEL, 'font-weight': 700, fill: held ? '#ffffff' : shortAfter ? C.blocked : C.text });
        if (shortAfter) crossBadge(label, x + 15, pinLabelY - 15, 9, 'gun-short-number');
      } else if (isTool) {
        const here = i === selected && clamp(state.toolInserted, 0, 1) === 1;
        const note = held ? (en ? ' (stayed up)' : '（上に残っている）') : over ? (en ? ' (lifted too far)' : '（上げすぎ）') : pinched ? (en ? ' (pinched right now)' : '（いま挟まれている）') : '';
        const pinTarget = el(group, 'g', {
          'data-tool-pin': i, role: 'button', tabindex: rotated ? -1 : 0,
          'aria-pressed': String(here), 'aria-disabled': String(rotated),
          'aria-label': (en ? 'Put the pick under pin ' + (i + 1) : (i + 1) + '番のピンの下にピックを入れる') + note,
          class: 'tool-pin-target'
        });
        // The tap area is the whole strip below the lock, one pin pitch wide.
        el(pinTarget, 'rect', { x: x - 36, y: lockBottom, width: 72, height: tall ? 92 : 72, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'tool-pin-hit', 'aria-hidden': 'true' });
        el(pinTarget, 'circle', { cx: x, cy: pinLabelY, r: 17, fill: held ? C.good : C.bg, stroke: over || pinched ? C.blocked : held ? C.good : C.selected, 'stroke-width': over || pinched ? 3.5 : here ? 3 : 1.4, 'data-part': 'pin-number' });
        text(pinTarget, x, pinLabelY + 8, String(i + 1), { 'text-anchor': 'middle', 'font-size': KEY_LABEL, 'font-weight': 700, fill: held ? '#ffffff' : over || pinched ? C.blocked : C.text });
        if (over) crossBadge(pinTarget, x + 15, pinLabelY - 15, 9, 'pin-number-overset');
        else if (pinched) arrowBadge(pinTarget, x + 15, pinLabelY - 15, 9, 'pin-number-binding');
      } else {
        const note = aligned ? (en ? ' (lined up)' : '（そろっている）') : blocked ? (en ? ' (stopping the plug)' : '（内筒を止めている）') : '';
        const pinTarget = el(group, 'g', {
          'data-pin-select': i, role: 'button', tabindex: 0, 'aria-pressed': String(i === selected),
          'aria-label': (en ? 'View pin ' + (i + 1) + ' from the front' : (i + 1) + '番のピンを正面から見る') + note,
          class: 'pin-select-target'
        });
        // The tap area fills the strip between the bottom of the blade and
        // the bottom edge, one pin pitch wide.
        el(pinTarget, 'rect', { x: x - 36, y: NUMBER_STRIP_TOP, width: 72, height: (tall ? 420 : 400) - NUMBER_STRIP_TOP, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'pin-select-hit', 'aria-hidden': 'true' });
        el(pinTarget, 'circle', { cx: x, cy: pinLabelY, r: 17, fill: aligned ? C.good : C.bg, stroke: blocked ? C.blocked : aligned ? C.good : C.selected, 'stroke-width': blocked ? 3.5 : i === selected && marked ? 3 : 1.4, 'data-part': 'pin-number' });
        text(pinTarget, x, pinLabelY + 8, String(i + 1), { 'text-anchor': 'middle', 'font-size': KEY_LABEL, 'font-weight': 700, fill: aligned ? '#ffffff' : blocked ? C.blocked : C.text });
        if (blocked) crossBadge(pinTarget, x + 15, pinLabelY - 15, 9, 'pin-number-blocked');
      }
      if (pin.aligned) {
        line(group, x - 13, Y(10) + 1, x + 13, Y(10) + 1, { stroke: C.good, 'stroke-width': 4 });
      }
      if (blocked) crossBadge(group, x + 23, Y(10), 10, 'blocking-mark');
      if (held && !pin.aligned) line(group, x - 13, Y(10), x + 13, Y(10), { stroke: C.good, 'stroke-width': 3, 'data-part': 'held-upper-boundary' });
      if (isTool && pin.caught && pin.atShear !== 'head') {
        // A security pin caught at its waist: the edge of the plug reaches
        // into the narrow part at the shear line (red-brown while it is the
        // pinched pin).
        const reach = 9 * (pin.widthAtShear || 1) + 1.5;
        [-1, 1].forEach(function (side) {
          el(group, 'polygon', { points: n(x + side * 25) + ',' + n(Y(10) - 7) + ' ' + n(x + side * 25) + ',' + n(Y(10) + 7) + ' ' + n(x + side * reach) + ',' + n(Y(10)), fill: pinched ? C.blocked : C.shear, 'data-part': 'false-set-mark' });
        });
      } else if (pinched && !over) {
        // Two wedges at the shear line: this is where the pin is pinched.
        [-1, 1].forEach(function (side) {
          el(group, 'polygon', { points: n(x + side * 25) + ',' + n(Y(10) - 7) + ' ' + n(x + side * 25) + ',' + n(Y(10) + 7) + ' ' + n(x + side * 12) + ',' + n(Y(10)), fill: C.blocked, 'data-part': 'binding-mark' });
        });
      }
      if (over) crossBadge(group, x + 23, Y(10), 10, 'overset-mark');
      // At the top of the jump, a driver pin that fell short is still across
      // the shear line.
      if (shortNow) crossBadge(group, x + 23, Y(10), 10, 'gun-short-mark');
      // The green gap belongs to a driver pin that stayed up, not to one caught
      // at its waist.
      if (isTool && pin.gap > 0 && !pin.caught) {
        const upperBottom = pin.upperTop - m.core.TOP_LENGTH;
        line(group, x + 18, Y(upperBottom), x + 18, Y(pin.boundary), { stroke: C.good, 'stroke-width': 1.5, 'data-part': 'pin-gap' });
        [upperBottom, pin.boundary].forEach(function (height) { line(group, x + 14, Y(height), x + 22, Y(height), { stroke: C.good, 'stroke-width': 1.5 }); });
      }
    });
    line(svg, -110, Y(10), 1000, Y(10), { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '7 5', opacity: .9, 'pointer-events': 'none', 'data-part': 'shear-line-guide' });
  }

  function renderFront(svg, state) {
    const m = model(state);
    const en = state.lang === 'en';
    const isTool = state.mode === 'tool';
    const selected = Math.round(clamp(state.selected, 0, 4));
    const pin = m.pins[selected];
    // plugTurn: the few degrees a security pin caught at its waist lets the
    // plug turn (a false set), shown only in this view.
    const angle = isTool ? clamp(state.angle, -35, 35) + clamp(state.plugTurn, -10, 10) : clamp(state.angle, 0, 35);
    const cx = 250, cy = 260, radius = 100, scale = 10;
    const Y = function (height) { return cy - height * scale; };
    reset(svg, 500, 440,
      en ? 'Pin ' + (selected + 1) + ' seen from the front' : (selected + 1) + '番のピンを正面から見た図',
      en ? 'The plug, the key, and the key pin turn together. The housing, the driver pin, and the spring do not move.' : '内筒・鍵・下ピンは一緒に回ります。外筒・上ピン・バネは動きません。');
    // The key-insertion stage shares one frame with the side view, so its
    // labels are larger and the top-right corner is left free.
    const large = Boolean(state.large);
    // The comparison tab puts two of these next to each other on a narrow
    // screen, so it shows only the part around the pin.
    const compact = Boolean(state.compact);
    // On the narrowest screens the frame is small. The caption under the
    // lock is left out there, so the rest can be drawn larger.
    const tight = large && Boolean(state.tight);
    const labelSize = tight ? 24 : large ? 23 : 17;
    const labelWidth = function (content) { return content.length * labelSize * (en ? .56 : 1); };
    if (compact) {
      svg.setAttribute('viewBox', '100 44 254 250');
    } else if (large) {
      if (tight) svg.setAttribute('viewBox', '0 4 500 400');
      text(svg, 20, 32, en ? 'Pin ' + (selected + 1) + ' · ' + Math.round(angle) + '°' : (selected + 1) + '番のピン　' + Math.round(angle) + '°', { 'font-size': labelSize, 'font-weight': 700, 'data-part': 'front-heading' });
    } else {
      text(svg, 20, 30, en ? 'Pin ' + (selected + 1) : (selected + 1) + '番のピン', { 'font-size': 20, 'font-weight': 700 });
      text(svg, 480, 30, n(angle) + '°', { 'font-size': 20, 'text-anchor': 'end', 'font-weight': 700 });
    }

    // A ring plus the pin tower is the fixed housing. The spring chamber sits
    // above the plug; it is not part of the rotating group.
    el(svg, 'circle', { cx: cx, cy: cy, r: 136, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
    el(svg, 'rect', { x: cx - 35, y: 12, width: 70, height: 156, rx: 8, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
    el(svg, 'rect', { x: cx - 13, y: 18, width: 26, height: 155, fill: C.chamber });

    const moving = el(svg, 'g', { transform: 'rotate(' + n(angle) + ' ' + cx + ' ' + cy + ')', 'data-part': 'rotating-group' });
    el(moving, 'circle', { cx: cx, cy: cy, r: radius, fill: C.plug, stroke: C.shear, 'stroke-width': 2.5 });
    el(moving, 'rect', { x: cx - 13, y: Y(10) + 5, width: 26, height: isTool ? 185 : 142, rx: 5, fill: '#d6e0e3', stroke: '#9aadb4', 'stroke-width': 1, 'data-part': 'keyway-front' });
    const reached = m.core.TIP * m.insertion >= pin.x;
    if (isTool) {
      // This cross-section is at the selected chamber. The hook reaches that
      // plane only at full insertion, and its cross-section then translates
      // as a whole instead of stretching a triangular shape.
      if (state.gun) {
        // The flat needle of the pick gun, cut across under the key pin.
        const needleTop = Y(-0.7 * (1 - clamp(state.needle, 0, 1)));
        el(moving, 'rect', { x: cx - 12, y: n(needleTop), width: 24, height: 7, fill: C.tool, 'data-part': 'gun-needle-section' });
      } else if (state.bump) {
        // The bump key, cut across under the key pin, while it is in the lock.
        if (clamp(state.bumpP, 0, 1) > 0) el(moving, 'path', { d: 'M ' + (cx - 8) + ' ' + Y(pin.lift) + ' L ' + (cx + 8) + ' ' + Y(pin.lift) + ' L ' + (cx + 8) + ' ' + Y(-2.5) + ' L ' + (cx - 8) + ' ' + Y(-2.5) + ' Z', fill: C.key, stroke: C.keyEdge, 'stroke-width': 1.6, 'data-part': 'key-section' });
      } else if (state.electric) {
        // The electric needle, cut across under the key pin, once it is in.
        if (clamp(state.toolInserted, 0, 1) === 1) el(moving, 'rect', { x: cx - 12, y: n(Y(clamp(state.toolLift, 0, 5)) + (Number(state.elecShake) || 0)), width: 24, height: 5, fill: C.tool, 'data-part': 'elec-needle-section' });
      } else if (clamp(state.toolInserted, 0, 1) === 1) {
        const lift = clamp(state.toolLift, 0, 5);
        const section = el(moving, 'g', { transform: 'translate(' + cx + ' ' + n(Y(lift)) + ')', 'data-part': 'tool-section', 'data-tip-x': cx, 'data-tip-y': n(Y(lift)), 'data-lift': lift });
        // At the selected axial position, only the short upright tip segment
        // is intersected, not the full hook. Side length 3 / side scale 8.
        el(section, 'rect', { x: -3, y: 0, width: 6, height: 3 / 8 * scale, fill: C.tool });
      }
    } else if (reached) {
      el(moving, 'path', { d: 'M ' + (cx - 8) + ' ' + Y(pin.lift) + ' L ' + (cx + 8) + ' ' + Y(pin.lift) + ' L ' + (cx + 8) + ' ' + Y(-2.5) + ' L ' + (cx - 8) + ' ' + Y(-2.5) + ' Z', fill: C.key, stroke: C.keyEdge, 'stroke-width': 1.6, 'data-part': 'key-section' });
    }
    const cap = pin.aligned ? { cy: cy, r: radius } : null;
    const lower = lowerPin(moving, cx, Y(pin.boundary), Y(pin.lift), 9, cap);
    lower.setAttribute('data-part', 'lower-pin');

    const springTop = Y(m.core.CEILING);
    spring(svg, cx, springTop, Y(pin.upperTop), 7);
    driverPin(svg, cx, Y(pin.upperTop - m.core.TOP_LENGTH), Y(pin.upperTop), 9, isTool ? pin.shape : null, { fill: isTool && pin.set ? C.good : C.upper, stroke: isTool && pin.set ? C.goodEdge : C.upperEdge, 'stroke-width': 1.6, 'data-part': 'upper-pin' });
    const shearY = Y(m.core.H);
    // Extend the fixed height through the pin chamber as a dotted reference.
    // The label points to this reference, separately from the pin junction.
    line(svg, cx - 104, shearY, cx + 104, shearY, { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round', 'data-part': 'shear-reference-front' });
    if (!angle && pin.aligned) line(svg, cx - 13, shearY, cx + 13, shearY, { stroke: C.good, 'stroke-width': 3, 'data-part': 'aligned-pin-boundary' });
    else if (isTool && pin.set && !pin.aligned) line(svg, cx - 13, shearY, cx + 13, shearY, { stroke: C.good, 'stroke-width': 3, 'data-part': 'held-upper-boundary' });
    if (isTool && pin.gap > 0 && !angle && !pin.caught) {
      const upperBottom = pin.upperTop - m.core.TOP_LENGTH;
      line(svg, cx + 26, Y(upperBottom), cx + 26, Y(pin.boundary), { stroke: C.good, 'stroke-width': 1.5, 'data-part': 'pin-gap' });
      [upperBottom, pin.boundary].forEach(function (height) { line(svg, cx + 22, Y(height), cx + 30, Y(height), { stroke: C.good, 'stroke-width': 1.5 }); });
      // The label sits inside the plug, clear of the plug outline and the
      // shear line, with a short leader back to the bracket.
      line(svg, cx + 31, Y((upperBottom + pin.boundary) / 2), cx + 44, 239, { stroke: C.good, 'stroke-width': 1.4, 'data-part': 'pin-gap-leader' });
      text(svg, cx + 20, 264, en ? 'Gap' : 'すきま', { 'font-size': labelSize, fill: C.good, 'data-part': 'label-gap' });
    }
    if (state.showBlockers && !pin.aligned && !angle) crossBadge(svg, cx + 27, shearY, 11, 'blocking-mark');
    if (compact) {
      // Labels sit right next to their parts. A light outline keeps them
      // readable where they cross the edge of the plug.
      // Two of these share a 320px screen; the labels grow there so they
      // stay legible.
      const size = state.tight ? 22 : en ? 18 : 20;
      const tag = function (x, y, lines, fill, part, anchor) {
        lines.forEach(function (content, i) {
          text(svg, x, y + i * (size + 4), content, { 'font-size': size, 'font-weight': 700, 'text-anchor': anchor || 'start', fill: fill, stroke: C.bg, 'stroke-width': 5, 'stroke-linejoin': 'round', 'paint-order': 'stroke', 'data-part': part });
        });
      };
      // With the larger labels the English name takes two lines, both above the line.
      const shearLines = en && state.tight ? ['Shear', 'line'] : [en ? 'Shear line' : 'シアライン'];
      tag(state.tight ? 213 : 209, shearY - 9 - (shearLines.length - 1) * (size + 4), shearLines, C.shear, 'label-shear', 'end');
      // The driver-pin label stays above the mark drawn at the shear line.
      tag(state.tight ? 280 : 290, Math.min(Y(pin.upperTop) + size - 6, en ? 114 : 136), en ? ['Driver', 'pin'] : ['上ピン'], C.upperEdge, 'label-upper');
      const lowerY = Math.max(205, Math.min(228, Y((pin.boundary + pin.lift) / 2) + 7));
      tag(232, lowerY, en ? ['Key', 'pin'] : ['下ピン'], C.lowerEdge, 'label-lower', 'end');
      tag(290, 281, [en ? 'Key' : '鍵'], C.keyEdge, 'label-key');
      return;
    }
    const springLabel = en ? 'Spring' : 'バネ';
    text(svg, 22, large ? 73 : 65, springLabel, { 'font-size': labelSize });
    line(svg, large ? 30 + labelWidth(springLabel) : 92, large ? 65 : 60, 226, large ? 65 : 60, { stroke: C.stroke, 'stroke-width': 1.4 });
    // The label points at the driver pin from above the shear line, so the
    // dotted line never runs through the words.
    const upperMiddle = Math.min(Y(pin.upperTop - m.core.TOP_LENGTH / 2), shearY - 20);
    text(svg, 322, upperMiddle + (large ? 8 : 6), en ? 'Driver pin' : '上ピン', { 'font-size': labelSize });
    line(svg, 271, upperMiddle, 311, upperMiddle, { stroke: C.upperEdge, 'stroke-width': 1.4 });
    const shearLabel = en ? 'Shear line' : 'シアライン';
    text(svg, 22, large ? 147 : 149, shearLabel, { 'font-size': labelSize, fill: C.shear });
    el(svg, 'path', { d: 'M ' + (large ? n(28 + labelWidth(shearLabel)) : 126) + ' ' + (large ? 139 : 145) + ' H 174 V ' + n(shearY), fill: 'none', stroke: C.shear, 'stroke-width': 1.5, 'data-part': 'shear-guide-front' });
    text(svg, large ? 381 : 385, 217, en ? 'Housing' : '外筒', { 'font-size': labelSize });
    text(svg, 287, 312, en ? 'Plug' : '内筒', { 'font-size': large ? labelSize : 18, 'font-weight': 700 });
    if (!isTool) {
      // The key pin and the key turn with the plug. Their labels stay level,
      // and each leader ends on the part where it is now.
      const turned = function (x, y) {
        const a = angle * Math.PI / 180, dx = x - cx, dy = y - cy;
        return [n(cx + dx * Math.cos(a) - dy * Math.sin(a)), n(cy + dx * Math.sin(a) + dy * Math.cos(a))];
      };
      const lowerLines = en ? ['Key', 'pin'] : ['下ピン'];
      const lowerStep = Math.round(labelSize * 1.5);
      const lowerTop = 250 - (lowerLines.length - 1) * lowerStep;
      lowerLines.forEach(function (content, i) {
        text(svg, 228, lowerTop + i * lowerStep, content, { 'font-size': labelSize, 'text-anchor': 'end', 'data-part': 'label-lower' });
      });
      const lowerAt = turned(cx - 6, Y((pin.boundary + pin.lift) / 2));
      // The leader leaves from the top of the words, or from their right
      // end when the pin is level with them, so it never crosses the words.
      const fromTop = lowerAt[1] < lowerTop - labelSize;
      line(svg, fromTop ? 214 : 232, fromTop ? lowerTop - labelSize + 1 : lowerTop - 8, lowerAt[0], lowerAt[1], { stroke: C.lowerEdge, 'stroke-width': 1.4, 'data-part': 'lower-leader' });
      if (reached) {
        const keyAt = turned(cx + 6, 262);
        text(svg, 274, 270, en ? 'Key' : '鍵', { 'font-size': labelSize, 'data-part': 'label-key' });
        line(svg, 271, 262, keyAt[0], keyAt[1], { stroke: C.keyEdge, 'stroke-width': 1.4, 'data-part': 'key-leader' });
      }
    }
    if (isTool && state.tension && !state.bump) {
      // The selected chamber's plane is deeper than the short leg of the
      // tension tool. This small sketch of the entrance shows it instead.
      const inset = el(svg, 'g', { 'data-part': 'tension-wrench-front-inset' });
      el(inset, 'circle', { cx: 52, cy: 322, r: 18, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.5 });
      const entry = el(inset, 'g', { transform: 'rotate(' + n(angle) + ' 52 322)' });
      el(entry, 'rect', { x: 48, y: 310, width: 8, height: 22, rx: 2, fill: '#d6e0e3', stroke: C.stroke, 'stroke-width': 1 });
      // Seen from the key side, the leg in the keyway points away from the
      // viewer, so the wrench shows as one straight bar hanging down.
      el(entry, 'path', { d: 'M 52 326 V 366', fill: 'none', stroke: C.shear, 'stroke-width': 5, 'stroke-linecap': 'butt', 'data-part': 'tension-wrench-front' });
      text(inset, 14, 392, en ? 'Wrench' : 'レンチ', { 'font-size': labelSize, fill: C.shear });
    }
    if (!tight) text(svg, 250, 426, en ? 'Pin ' + (selected + 1) + ', seen from the key side' : (selected + 1) + '番のピンの所を、鍵を入れる側から見た図', { 'font-size': large ? 22 : 17, 'text-anchor': 'middle', fill: C.muted, 'data-part': 'front-caption' });
  }

  function renderTop(svg, state) {
    const en = state.lang === 'en';
    const tm = state.toolModel;
    const pins = tm.pins;
    const direction = tm.direction === 'ccw' ? -1 : 1;
    const travel = Number(tm.travel) || 0;
    // The gap between a pin and its hole equals one unit of plug movement,
    // so a displaced plug hole touches the pin exactly when that pin binds.
    // Large enough to stay legible when the drawing is 280px wide.
    const TOP_LABEL = 25;
    const cy = 112, outerRadius = 42, pinRadius = 26, displacementScale = 16;
    reset(svg, 600, 236,
      en ? 'The five holes seen from above, near the shear line' : 'シアラインの高さで、5つの穴を上から見た図',
      en ? 'The holes in the fixed housing and the shifted holes in the plug are drawn on top of each other. Blue driver pins stay at the centers of the housing holes. A key pin lifted too far moves with the plug hole. A driver pin that is above this height is drawn with a dashed outline.' : '動かない外筒の穴と、ずれた内筒の穴を重ねて描いています。青い上ピンは外筒の穴の中心にあります。上げすぎた下ピンは内筒の穴と一緒に動きます。この高さより上にある上ピンは、点線の丸で描いています。');
    svg.setAttribute('data-can-turn', String(Boolean(tm.canTurn)));
    line(svg, 16, cy, 540, cy, { stroke: C.muted, 'stroke-width': 1.5, 'stroke-dasharray': '7 6', 'data-part': 'common-centerline' });
    pins.forEach(function (pin, i) {
      const x = 70 + 105 * i;
      const delta = Number(tm.offsets[i]) + direction * travel;
      const innerY = cy + delta * displacementScale;
      const overset = Boolean(pin.overset);
      const held = Boolean(pin.set) && !overset;
      const above = !overset && pin.upperBottom >= root.PinCore.H;
      const binding = Boolean(pin.binding) && state.hint !== false;
      const pinY = overset ? innerY : cy;
      const group = el(svg, 'g', { 'data-pin': i + 1, 'data-set': held, 'data-binding': binding, 'data-overset': overset, 'data-retained-overset': Boolean(pin.retainedOverset), 'data-offset': n(delta), 'data-selected': i === Number(state.selected || 0) });
      el(group, 'circle', { cx: x, cy: cy, r: outerRadius, fill: 'none', stroke: C.stroke, 'stroke-width': 2.5, 'data-part': 'outer-hole' });
      el(group, 'circle', { cx: x, cy: n(innerY), r: outerRadius, fill: 'none', stroke: C.selected, 'stroke-width': 2.5, 'stroke-dasharray': '7 5', 'data-part': 'inner-hole' });
      // A security pin is cut where it crosses the shear line: its waist is
      // drawn narrower.
      const drawnRadius = pinRadius * (pin.shape && !overset && !above ? Number(pin.widthAtShear) || 1 : 1);
      el(group, 'circle', { cx: x, cy: n(pinY), r: n(drawnRadius), 'data-shape': pin.shape || 'standard', fill: overset ? C.lower : held ? '#d9eae6' : above ? '#e4eef7' : C.upper, stroke: overset ? C.lowerEdge : held ? C.good : C.upperEdge, 'stroke-width': binding && !above ? 3.5 : 2, 'stroke-dasharray': above ? '4 3' : 'none', 'data-part': 'top-pin', 'data-pin-kind': overset ? 'lower' : 'upper', 'data-reference-only': above });
      const plain = !held && !above && !overset;
      // White on the blue pin gets a dark outline, so the number stays easy to read.
      text(group, x, pinY + 8, String(i + 1), Object.assign({ 'font-size': TOP_LABEL, 'text-anchor': 'middle', 'font-weight': 700, fill: held ? C.good : above ? C.upperEdge : overset ? C.text : '#ffffff' },
        plain ? { stroke: C.upperEdge, 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'paint-order': 'stroke' } : {}));
      if (binding && !above) {
        el(group, 'circle', { cx: x, cy: n(overset ? pinY + direction * pinRadius : cy - direction * drawnRadius), r: 7, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5, 'data-part': 'binding-contact' });
      }
    });
    if (tm.tension) {
      const from = cy - direction * 26, to = cy + direction * 14, head = cy + direction * 30;
      line(svg, 566, from, 566, to, { stroke: C.shear, 'stroke-width': 4, 'data-part': 'shift-arrow' });
      el(svg, 'polygon', { points: '556,' + n(to) + ' 576,' + n(to) + ' 566,' + n(head), fill: C.shear });
    }
    text(svg, 70, 222, en ? 'Key side' : '入口', { 'font-size': TOP_LABEL, 'text-anchor': 'middle', fill: C.muted });
    text(svg, 490, 222, en ? 'Back' : '奥', { 'font-size': TOP_LABEL, 'text-anchor': 'middle', fill: C.muted });
  }

  function renderKey(svg, key, title) {
    reset(svg, 208, 72, title || 'Key profile', '');
    // Same proportions as the side view (sx:sy = 3:8), with generous margins.
    keyShape(svg, key, 68, 40, 1, 8 / 3, { small: true });
  }

  function renderLearning(svg, example, lang) {
    const en = lang === 'en';
    const titles = {
      parts: en ? 'The plug that turns, and the housing around it that does not move' : '回る内筒と、そのまわりの動かない外筒',
      pair: en ? 'A spring, a driver pin, and a key pin' : 'バネ・上ピン・下ピンの1組',
      'key-bitting': en ? 'Five cuts at pin positions, numbered from the shoulder toward the tip' : 'ピンが当たる5か所の鍵山をショルダー側から1〜5で示す',
      'key-height': en ? 'Cut height is measured from the back of the key to the bottom of a cut' : '鍵の背中から鍵山の底までを鍵山の高さとして示す',
      key: en ? 'The deeper the cut, the lower the cut height' : '深い刻みほどピンに接する面が低い',
      pitch: en ? 'Pitch is the spacing between adjacent contact centers' : 'ピッチは隣り合うピン接触位置の中心間隔',
      aligned: en ? 'On all five, the break between the two pins lines up with the shear line' : '5本とも、上ピンと下ピンの切れ目がシアラインにそろう',
      wrong: en ? 'Lifted too little, the driver pin is across the shear line; lifted too far, the key pin is' : '上げ足りないと上ピンが、上げすぎると下ピンがシアラインをまたぐ',
      return: en ? 'The key comes out only after the plug is turned back' : '内筒を元の位置に戻すと、鍵を抜ける',
      binding: en ? 'The five holes are slightly out of line, so one driver pin touches first' : '5つの穴は少しずつずれていて、1本の上ピンだけが先に当たる',
      pickgun: en ? 'In a Newton’s cradle only the far ball flies out; a struck key pin stays and the driver pin jumps' : 'ニュートンのゆりかごでは反対の端の球だけが飛び、たたかれた下ピンは動かず上ピンだけが跳ねる',
      tools: en ? 'A tension wrench turns the plug; a pick lifts the pins' : 'テンションレンチは内筒を回し、ピックはピンを押し上げる',
      set: en ? 'Pushed up to the shear line, then the driver pin stays up with a gap below it' : 'シアラインまで押し上げると、上ピンが上に残り、下にすきまができる',
      'no-tension': en ? 'With no tension, a driver pin pushed up to the shear line drops back when the pick is lowered' : 'テンションがないと、シアラインまで押し上げた上ピンも、ピックを下げると元に戻る',
      electric: en ? 'Each shake of the needle strikes the key pins, and the driver pins are thrown up together past the shear line' : '針が震えるたびに下ピンをたたき、上ピンがそろってシアラインの上へはじかれる',
      'key-edges': en ? 'A key blank has a straight cut edge and a back; on the cut bump key, the peaks sit below where the cut edge was' : 'ブランクキーの腹と背中。刻んだバンプキーのピークは、元の腹より低い',
      'bump-tools': en ? 'A bump key with five cuts and five peaks, a thin rubber ring on its shoulder, and a bump hammer' : '切り込みとピークが5つずつのバンプキー、肩の薄いゴムの輪、バンプハンマー',
      'bump-ways': en ? 'A bump key for the minimal-movement method, with its shoulder and tip filed down, and a key with neither filed; both have the same cuts' : 'プッシュ型のバンプキーは肩と先を削り、削らない鍵と切り込みは同じ',
      'bump-principle': en ? 'Each key pin rests on a ramp; struck, the key moves in a little, the ramps push the key pins up at once and only the driver pins jump' : '下ピンは斜面に乗っていて、たたくと鍵が少しだけ進み、斜面が下ピンを同時に突き上げ、上ピンだけが跳ねる',
      'bump-pullout': en ? 'Pulled back one pin, then struck: every key pin rides over the peak in front of it' : '1段引いてからたたくと、どの下ピンも手前のピークを乗り越える',
      bump: en ? 'The struck bump key moves in a little, squeezing the thin rubber ring, and only the driver pins jump' : 'たたかれたバンプキーが薄いゴムの輪をつぶして少しだけ進み、上ピンだけが跳ねる',
      'gun-set': en ?'At the moment of the strike, all five driver pins are above the shear line' : 'たたいた一瞬に、5本の上ピンがすべてシアラインを越えている',
      'security-pins': en ? 'A standard, a spool, and a mushroom driver pin' : 'ふつうの上ピン、スプールピン、マッシュルームピンの形',
      'false-set': en ? 'The waist of a spool pin caught at the shear line, and the plug turned a little' : 'シアラインでくびれが引っかかり、内筒が少し回ったスプールピン',
      'counter-rotation': en ? 'The wide part below the waist pushes the plug back, and another driver pin that had stayed up drops' : 'くびれの下の太い所が内筒を押し戻し、上に残っていたほかの上ピンが落ちる',
      mushroom: en ? 'Below the waist, a spool pin has a step and a mushroom pin has a bevel, shown enlarged below: the step pushes the plug back at once, the bevel little by little' : 'くびれの下は、スプールピンは段、マッシュルームピンは斜めの面（下に拡大）。段は内筒を一度に、斜めの面は少しずつ押し戻す',
      'security-impact': en ? 'Lifted by a pick, the waist is caught at the shear line; struck, the whole driver pin jumps above it' : 'ピックで押し上げるとくびれがシアラインで挟まれ、たたくと上ピン全体がシアラインの上へ跳ねる'
    };
    if (!Object.prototype.hasOwnProperty.call(titles, example)) throw new RangeError('Unknown learning diagram.');
    const heights = { 'key-edges': 300, 'key-bitting': 200, 'key-height': 280, key: 280, pitch: 274, aligned: 308, return: 284, binding: 318, pickgun: 322, tools: 230, set: 262, 'no-tension': 262, 'gun-set': 262, electric: 240, 'bump-tools': 240, 'bump-ways': 326, 'bump-principle': 470, 'bump-pullout': 430, bump: 256, 'security-pins': 222, 'false-set': 216, 'counter-rotation': 344, mushroom: 516, 'security-impact': 340 };
    reset(svg, 400, heights[example] || 250, titles[example], '');
    svg.setAttribute('data-learning-example', example);
    const label = function (x, y, content, extra) {
      return text(svg, x, y, content, Object.assign({ 'font-size': 22, 'text-anchor': 'middle' }, extra));
    };

    if (example === 'parts') {
      el(svg, 'circle', { cx: 200, cy: 125, r: 90, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
      el(svg, 'circle', { cx: 200, cy: 125, r: 65, fill: C.plug, stroke: C.shear, 'stroke-width': 3 });
      el(svg, 'rect', { x: 191, y: 97, width: 18, height: 65, rx: 4, fill: '#c5d2d8', stroke: C.stroke, 'stroke-width': 2 });
      label(84, 30, en ? 'Housing: fixed' : '外筒：動かない', { 'font-size': 21 });
      line(svg, 84, 40, 84, 78, { stroke: C.stroke, 'stroke-width': 1.5 });
      line(svg, 84, 78, 120, 78, { stroke: C.stroke, 'stroke-width': 1.5 });
      label(312, 224, en ? 'Plug: turns' : '内筒：回る', { 'font-size': 21 });
      line(svg, 312, 203, 312, 158, { stroke: C.shear, 'stroke-width': 1.5 });
      line(svg, 312, 158, 248, 158, { stroke: C.shear, 'stroke-width': 1.5 });
    } else if (example === 'pair') {
      el(svg, 'rect', { x: 178, y: 18, width: 44, height: 210, rx: 7, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
      spring(svg, 200, 26, 96, 12);
      el(svg, 'rect', { x: 186, y: 96, width: 28, height: 54, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2 });
      lowerPin(svg, 200, 150, 218, 14);
      label(80, 65, en ? 'Spring' : 'バネ');
      line(svg, 126, 60, 175, 60, { 'stroke-width': 1.5 });
      label(305, 128, en ? 'Driver pin' : '上ピン');
      line(svg, 226, 121, 246, 121, { 'stroke-width': 1.5, stroke: C.upperEdge });
      label(80, 190, en ? 'Key pin' : '下ピン');
      line(svg, 136, 184, 175, 184, { 'stroke-width': 1.5, stroke: C.lowerEdge });
    } else if (example === 'key-bitting') {
      const key = root.PinCore.CORRECT;
      const x = 126, baseline = 150, sx = 1.8, sy = sx * 8 / 3;
      keyShape(svg, key, x, baseline, sx, sy, { small: true });
      const profile = root.PinCore.profile(key);
      label(200, 35, en ? 'Cuts at pin positions' : 'ピンが当たる鍵山', { 'font-size': en ? 24 : 26, 'font-weight': 700 });
      root.PinCore.POSITIONS.forEach(function (position, i) {
        const left = profile[1 + i * 2], right = profile[2 + i * 2];
        const center = x + position * sx;
        const contactY = baseline - left.y * sy;
        line(svg, x + left.x * sx, contactY, x + right.x * sx, contactY, {
          stroke: C.selected, 'stroke-width': 5, 'stroke-linecap': 'round',
          'data-part': 'bitting-contact', 'data-position': i + 1
        });
        label(center, 80, String(i + 1), { 'font-size': 24, fill: C.selected, 'data-part': 'bitting-number', 'data-position': i + 1 });
        line(svg, center, 90, center, contactY - 8, {
          stroke: C.muted, 'stroke-width': 1.5, 'stroke-dasharray': '3 4',
          'data-part': 'bitting-guide', 'data-position': i + 1
        });
      });
    } else if (example === 'key-height') {
      const contactX = 170, contactY = 145, bottom = 230;
      el(svg, 'path', { d: 'M 60 90 H 109 L 150 145 H 190 L 231 90 H 255 V 230 H 60 Z', fill: C.key, stroke: C.keyEdge, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'data-part': 'height-key' });
      const pin = lowerPin(svg, contactX, 40, contactY, 12);
      pin.setAttribute('data-part', 'contact-pin');
      pin.setAttribute('data-tip-x', contactX);
      pin.setAttribute('data-tip-y', contactY);
      line(svg, 150, contactY, 190, contactY, { stroke: C.selected, 'stroke-width': 4, 'data-part': 'height-contact' });
      el(svg, 'circle', { cx: contactX, cy: contactY, r: 3.5, fill: C.selected, 'data-part': 'contact-point' });
      label(63, 58, en ? 'Key pin' : '下ピン', { 'font-size': 24 });
      // Leaders begin beside the text, stop at the arrow base, and leave an
      // eight-pixel gap to the object. The contact leader stays in the notch.
      line(svg, en ? 114 : 107, 50, 138, 50, { stroke: C.lowerEdge, 'stroke-width': 1.5, 'data-part': 'lower-pin-leader' });
      el(svg, 'polygon', { points: '138,46 138,54 150,50', fill: C.lowerEdge, 'data-part': 'lower-pin-arrow' });
      label(236, 58, en ? 'Contact' : '接触面', { 'font-size': 24, 'text-anchor': 'start', fill: C.selected });
      el(svg, 'path', { d: 'M 228 50 H 216 L 188 104 V 125', fill: 'none', stroke: C.selected, 'stroke-width': 1.5, 'data-part': 'contact-leader' });
      el(svg, 'polygon', { points: '183,125 193,125 188,137', fill: C.selected, 'data-part': 'contact-arrow' });
      // Project the cut-root plane to the dimension with a dashed extension,
      // leaving a gap from the contact surface so it is not another leader.
      line(svg, 198, contactY, 282, contactY, { stroke: C.upperEdge, 'stroke-dasharray': '4 5', 'data-part': 'contact-height-reference' });
      line(svg, 35, bottom, 290, bottom, { stroke: C.upperEdge, 'data-part': 'bottom-reference' });
      line(svg, 282, contactY, 282, bottom, { stroke: C.upperEdge, 'stroke-width': 2.5, 'data-part': 'remaining-height' });
      [contactY, bottom].forEach(function (y) { line(svg, 276, y, 288, y, { stroke: C.upperEdge, 'stroke-width': 2.5 }); });
      label(337, 176, en ? 'Cut' : '鍵山の', { 'font-size': 24, fill: C.upperEdge });
      label(337, 214, en ? 'height' : '高さ', { 'font-size': 24, fill: C.upperEdge });
      label(147, 265, en ? 'Back (reference)' : '背中（基準）', { 'font-size': 24, fill: C.muted });
    } else if (example === 'key') {
      const top = 90;
      const bottom = 198;
      const depthColor = '#9c3f43';
      label(en ? 120 : 130, 29, en ? 'Deep cut' : '深い刻み', { 'font-size': 24, 'font-weight': 700 });
      label(en ? 280 : 270, 29, en ? 'Shallow cut' : '浅い刻み', { 'font-size': 24, 'font-weight': 700 });
      label(200, 68, en ? 'Uncut top' : '削る前の上端', { 'font-size': 24 });
      line(svg, 86, top, 314, top, { 'stroke-dasharray': '6 5', 'data-part': 'uncut-top' });
      el(svg, 'path', { d: 'M 100 90 H 118 L 123 160 H 147 L 184 90 H 216 L 253 125 H 277 L 290 90 H 300 V 198 H 100 Z', fill: C.key, stroke: C.keyEdge, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'data-part': 'comparison-key' });
      line(svg, 86, bottom, 314, bottom, { 'data-part': 'bottom-reference' });
      [160, 125].forEach(function (contactY, i) {
        const kind = i === 0 ? 'deep' : 'shallow';
        const x = i ? 265 : 135;
        const dx = i ? 314 : 86;
        line(svg, x - 12, contactY, x + 12, contactY, { stroke: C.selected, 'stroke-width': 5, 'data-part': 'cut-contact', 'data-cut': kind });
        el(svg, 'circle', { cx: x, cy: contactY, r: 4, fill: C.selected });
        line(svg, dx, top, dx, contactY, { stroke: depthColor, 'stroke-width': 2.5, 'data-part': 'cut-depth', 'data-cut': kind });
        [top, contactY].forEach(function (y) { line(svg, dx - 5, y, dx + 5, y, { stroke: depthColor, 'stroke-width': 2.5 }); });
        line(svg, dx, contactY, x + (i ? 16 : -16), contactY, { stroke: depthColor, 'stroke-width': 1.5, 'stroke-dasharray': '3 4' });
        label(i ? 358 : 42, (top + contactY) / 2 - 10, en ? 'Cut' : '削る', { fill: depthColor, 'font-size': 24 });
        label(i ? 358 : 42, (top + contactY) / 2 + 28, en ? 'depth' : '深さ', { fill: depthColor, 'font-size': 24 });
        label(x, 229, en ? (i ? 'Higher' : 'Lower') : (i ? '高い' : '低い'), { 'font-size': 24, fill: C.selected });
        label(x, 267, en ? 'cut' : '接触面', { 'font-size': 24, fill: C.selected });
      });
    } else if (example === 'key-edges') {
      // Top: a key blank, drawn like the keys in the tabs, with its straight
      // cut edge and its back. Bottom: the same blank cut into the bump key;
      // a dotted line shows where the cut edge was, above the peaks.
      const core = root.PinCore, sx = 1.5, sy = 5, shoulder = 132, blankTop = 5;
      const rows = [[92, en ? 'Key blank' : 'ブランクキー'], [236, en ? 'Cut (a bump key)' : '刻んだ鍵（バンプキー）']];
      rows.forEach(function (row, r) {
        const base = row[0], up = function (y) { return base - y * sy; }, at = function (x) { return shoulder + x * sx; };
        label(4, base - 52, row[1], { 'font-size': 18, 'font-weight': 700, 'text-anchor': 'start' });
        if (r === 0) {
          const blank = [{ x: 0, y: blankTop }, { x: core.BUMP_BLANK_TIP - 10, y: blankTop }, { x: core.BUMP_BLANK_TIP, y: 0 }];
          keyShape(svg, core.BUMP_KEY, shoulder, base, sx, sy, { small: true, profile: blank, tip: core.BUMP_BLANK_TIP, part: 'edges-blank' });
          // Names with leaders: the cut edge above, the back below.
          label(at(84), up(blankTop) - 16, en ? 'Cut edge' : '腹（鍵山を刻む側の縁）', { 'font-size': 17 });
          line(svg, at(84), up(blankTop) - 12, at(84), up(blankTop) - 2, { stroke: C.keyEdge, 'stroke-width': 1.5 });
          label(at(84), up(-2.5) + 26, en ? 'Back' : '背中（背）', { 'font-size': 17 });
          line(svg, at(84), up(-2.5) + 10, at(84), up(-2.5) + 2, { stroke: C.keyEdge, 'stroke-width': 1.5 });
        } else {
          keyShape(svg, core.BUMP_KEY, shoulder, base, sx, sy, { small: true, profile: core.bumpProfile(), tip: core.BUMP_TIP, shave: core.BUMP_SHAVE, part: 'edges-cut' });
          // Where the cut edge was, and a peak below it.
          line(svg, at(-core.BUMP_SHAVE), up(blankTop), at(core.BUMP_BLANK_TIP), up(blankTop), { stroke: C.keyEdge, 'stroke-width': 1.5, 'stroke-dasharray': '5 4', 'data-part': 'edges-old-edge' });
          label(396, up(blankTop) - 8, en ? 'Dotted: the cut edge before cutting' : '点線：刻む前の腹', { 'font-size': 16, 'text-anchor': 'end', fill: C.keyEdge });
          const peakX = at(84);
          label(peakX, up(-2.5) + 26, en ? 'Peak (not the cut edge)' : 'ピーク（腹ではない）', { 'font-size': 17 });
          line(svg, peakX, up(-2.5) + 10, peakX, up(core.BUMP_PEAK) + 3, { stroke: C.keyEdge, 'stroke-width': 1.5 });
        }
      });
    } else if (example === 'pitch') {
      const centers = [55, 127.5, 200, 272.5, 345];
      const contacts = [138, 118, 156, 128, 145];
      let profile = 'M 23 90';
      centers.forEach(function (x, i) {
        profile += ' L ' + (x - 11) + ' ' + contacts[i] + ' H ' + (x + 11);
        profile += ' L ' + (i === 4 ? 377 : (x + centers[i + 1]) / 2) + ' 90';
      });
      profile += ' V 195 H 23 Z';
      el(svg, 'path', { d: profile, fill: C.key, stroke: C.keyEdge, 'stroke-width': 2.5, 'stroke-linejoin': 'round', 'data-part': 'pitch-key' });
      label(200, 28, en ? 'Pitch: center to center' : 'ピッチ：中心から中心', { 'font-size': 24, 'font-weight': 700 });
      centers.forEach(function (x, i) {
        line(svg, x, 47, x, 205, { stroke: C.selected, 'stroke-width': 1.5, 'stroke-dasharray': '4 5', 'data-part': 'contact-center', 'data-position': i + 1 });
        line(svg, x - 11, contacts[i], x + 11, contacts[i], { stroke: C.selected, 'stroke-width': 4, 'data-part': 'pitch-contact' });
        el(svg, 'circle', { cx: x, cy: contacts[i], r: 4, fill: C.selected });
        label(x, 230, String(i + 1), { 'font-size': 22 });
        if (i < 4) {
          line(svg, x, 58, centers[i + 1], 58, { stroke: C.selected, 'stroke-width': 2.5, 'data-part': 'pitch-dimension' });
        }
        line(svg, x, 51, x, 65, { stroke: C.selected, 'stroke-width': 2.5 });
      });
      label(200, 264, en ? 'Horizontal spacing, not cut depth' : '縦の刻み深さとは別の、横の間隔', { 'font-size': en ? 21 : 22 });
    } else if (example === 'aligned') {
      // The matching key under all five pins. Each key pin ends at the shear
      // line, and the numbers below show cut height plus key-pin length.
      const shearY = 122, unit = 9, floor = shearY + root.PinCore.H * unit;
      const key = root.PinCore.CORRECT, lengths = root.PinCore.LENGTHS;
      const xs = key.map(function (_, i) { return 72 + 64 * i; });
      const surface = function (i) { return floor - key[i] * unit; };
      label(200, 27, en ? 'All five breaks line up' : '5本の切れ目がそろう', { 'font-weight': 700 });
      let blade = 'M 40 ' + surface(0);
      xs.forEach(function (x, i) { blade += ' L ' + (x - 10) + ' ' + surface(i) + ' H ' + (x + 10); });
      blade += ' L 362 ' + (floor + 6) + ' V ' + (floor + 16) + ' H 40 Z';
      el(svg, 'path', { d: blade, fill: C.key, stroke: C.keyEdge, 'stroke-width': 2, 'stroke-linejoin': 'round', 'data-part': 'aligned-key' });
      xs.forEach(function (x, i) {
        el(svg, 'rect', { x: x - 12, y: shearY - 54, width: 24, height: 54, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 1.5 });
        lowerPin(svg, x, shearY, surface(i), 12);
        label(x, 260, key[i] + (en ? '+' : '＋') + lengths[i], { 'font-size': en ? 21 : 19, 'data-part': 'aligned-sum' });
      });
      line(svg, 22, shearY, 378, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      label(376, 61, en ? 'Shear line' : 'シアライン', { 'font-size': 19, 'text-anchor': 'end', fill: C.shear });
      line(svg, 368, 67, 368, shearY - 3, { stroke: C.shear, 'stroke-width': 1.5 });
      label(200, 296, en ? 'Cut height + key-pin length = 10' : '鍵山の高さ＋下ピンの長さ＝10', { 'font-size': 20 });
    } else if (example === 'wrong') {
      label(100, 32, en ? 'Too low' : '上げ足りない');
      label(300, 32, en ? 'Too high' : '上げすぎ');
      el(svg, 'rect', { x: 84, y: 90, width: 32, height: 62, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2 });
      lowerPin(svg, 100, 152, 215, 16);
      el(svg, 'rect', { x: 284, y: 48, width: 32, height: 62, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2 });
      lowerPin(svg, 300, 110, 173, 16);
      line(svg, 20, 130, 380, 130, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      crossBadge(svg, 136, 130, 12, 'wrong-blocking-mark');
      crossBadge(svg, 336, 130, 12, 'wrong-blocking-mark');
      label(100, 236, en ? 'Driver pin blocks' : '上ピンが止める', { 'font-size': 20 });
      label(300, 236, en ? 'Key pin blocks' : '下ピンが止める', { 'font-size': 20 });
    } else if (example === 'return') {
      // Turned: the housing wall is right above the key pin. Turned back:
      // the hole with the driver pin is above it again.
      [35, 0].forEach(function (angle, i) {
        const x = 104 + i * 192, cy = 132;
        el(svg, 'circle', { cx: x, cy: cy, r: 80, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
        el(svg, 'rect', { x: x - 17, y: 22, width: 34, height: 40, rx: 6, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
        el(svg, 'rect', { x: x - 16, y: 48, width: 32, height: 18, fill: C.housing });
        el(svg, 'rect', { x: x - 10, y: 28, width: 20, height: 46, fill: C.chamber });
        spring(svg, x, 30, 44, 6);
        el(svg, 'rect', { x: x - 9, y: 44, width: 18, height: 28, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 1.6 });
        const plug = el(svg, 'g', { transform: 'rotate(' + angle + ' ' + x + ' ' + cy + ')', 'data-part': 'return-plug' });
        el(plug, 'circle', { cx: x, cy: cy, r: 60, fill: C.plug, stroke: C.shear, 'stroke-width': 2.5 });
        el(plug, 'rect', { x: x - 10, y: cy - 58, width: 20, height: 102, rx: 3, fill: '#d6e0e3' });
        el(plug, 'rect', { x: x - 7, y: cy - 22, width: 14, height: 64, rx: 2, fill: C.key, stroke: C.keyEdge, 'stroke-width': 1.6 });
        lowerPin(plug, x, cy - 58, cy - 22, 9);
        if (angle) crossBadge(svg, x + 43, cy - 61, 10, 'return-blocked');
        label(x - 58, 36, angle + '°', { 'font-weight': 700 });
        label(x, 238, angle ? (en ? 'Key is stuck' : '鍵は抜けない') : (en ? 'Key comes out' : '鍵を抜ける'), { 'font-size': 21, 'font-weight': 700 });
        label(x, 272, angle ? (en ? 'Wall above the pin' : '下ピンの真上が壁') : (en ? 'Hole above the pin' : '下ピンの真上が穴'), { 'font-size': 19, fill: C.muted });
      });
    } else if (example === 'binding') {
      // Seen from above. Each plug hole (dashed) is drawn out of line with its
      // housing hole (solid) by a different amount. Where the two holes are
      // farthest apart, the room left for the driver pin is exactly as wide
      // as the pin: the edge of the plug hole pushes it from one side and the
      // edge of the housing hole holds it from the other. The other four
      // pins still have room on both sides.
      const cy = 128, hole = 32, pinRadius = 22, pinched = 2 * (hole - pinRadius);
      const shift = [5, 9, pinched, 2, 12];
      label(200, 30, en ? 'The five holes from above' : '上から見た5つの穴', { 'font-weight': 700 });
      shift.forEach(function (amount, i) {
        const x = 52 + 70 * i, pinY = cy + amount / 2, touching = amount === pinched;
        el(svg, 'circle', { cx: x, cy: cy, r: hole, fill: 'none', stroke: C.stroke, 'stroke-width': 2.5, 'data-part': 'binding-housing-hole' });
        el(svg, 'circle', { cx: x, cy: cy + amount, r: hole, fill: 'none', stroke: C.selected, 'stroke-width': 2.5, 'stroke-dasharray': '6 5', 'data-part': 'binding-plug-hole' });
        el(svg, 'circle', { cx: x, cy: pinY, r: pinRadius, fill: C.upper, stroke: touching ? C.blocked : C.upperEdge, 'stroke-width': touching ? 3.5 : 2, 'data-part': 'binding-pin', 'data-pinched': touching });
        label(x, pinY + 8, String(i + 1), { 'font-size': 21, 'font-weight': 700, fill: '#ffffff', stroke: C.upperEdge, 'stroke-width': 3.5, 'stroke-linejoin': 'round', 'paint-order': 'stroke' });
        if (touching) {
          [-1, 1].forEach(function (side) {
            el(svg, 'circle', { cx: x, cy: pinY + side * pinRadius, r: 6.5, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5, 'data-part': 'binding-contact' });
          });
          line(svg, x, 73, x, pinY - pinRadius - 8, { stroke: C.blocked, 'stroke-width': 1.5 });
          label(x, 66, en ? 'Pinched' : '挟まれた1本', { 'font-size': 20, 'font-weight': 700, fill: C.blocked });
        }
      });
      line(svg, 378, cy - 22, 378, cy + 8, { stroke: C.shear, 'stroke-width': 4, 'data-part': 'binding-arrow' });
      el(svg, 'polygon', { points: '369,' + (cy + 8) + ' 387,' + (cy + 8) + ' 378,' + (cy + 24), fill: C.shear });
      const notes = en
        ? ['Solid circle: hole in the housing', 'Dashed circle: hole in the plug', 'Blue circle: driver pin', 'Purple arrow: how the plug holes move']
        : ['実線の丸：外筒の穴', '点線の丸：内筒の穴', '青い丸：上ピン', '紫の矢印：内筒の穴が動く向き'];
      notes.forEach(function (content, i) { label(200, 214 + 30 * i, content, { 'font-size': en ? 18 : 20 }); });
    } else if (example === 'pickgun') {
      // Left: a Newton's cradle. The ball at the left end has just struck the
      // row; the middle balls stay, and only the ball at the right end swings
      // out. Right: the same in a pin hole. The needle strikes the key pin,
      // which stays, and only the driver pin jumps.
      const ballY = 130, pivotY = 40, ball = 12, swing = 32 * Math.PI / 180;
      line(svg, 30, pivotY, 150, pivotY, { stroke: C.stroke, 'stroke-width': 4, 'stroke-linecap': 'round' });
      [54, 78, 102].forEach(function (x) {
        line(svg, x, pivotY, x, ballY - ball, { stroke: C.muted, 'stroke-width': 1.5 });
        el(svg, 'circle', { cx: x, cy: ballY, r: ball, fill: '#c5d2d8', stroke: C.stroke, 'stroke-width': 2, 'data-part': 'cradle-ball' });
      });
      el(svg, 'circle', { cx: 126, cy: ballY, r: ball, fill: 'none', stroke: C.muted, 'stroke-width': 1.5, 'stroke-dasharray': '3 3', 'data-part': 'cradle-ball-before' });
      const outX = 126 + 90 * Math.sin(swing), outY = pivotY + 90 * Math.cos(swing);
      line(svg, 126, pivotY, 126 + (90 - ball) * Math.sin(swing), pivotY + (90 - ball) * Math.cos(swing), { stroke: C.muted, 'stroke-width': 1.5 });
      el(svg, 'circle', { cx: n(outX), cy: n(outY), r: ball, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'data-part': 'cradle-ball-out' });
      line(svg, 8, ballY, 32, ballY, { stroke: C.blocked, 'stroke-width': 3 });
      el(svg, 'polygon', { points: '32,123 32,137 42,130', fill: C.blocked, 'data-part': 'cradle-hit-arrow' });
      label(30, 172, en ? 'Hit' : 'たたく', { 'font-size': 19, fill: C.blocked });
      label(180, 172, en ? 'Flies' : '飛ぶ', { 'font-size': 19, fill: C.upperEdge });
      label(100, 199, en ? 'Newton’s cradle' : 'ニュートンのゆりかご', { 'font-size': 19, 'font-weight': 700 });

      const x = 262, shearY = 140;
      el(svg, 'rect', { x: x - 14, y: 20, width: 28, height: 225, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
      spring(svg, x, 26, 70, 8);
      el(svg, 'rect', { x: x - 10, y: 70, width: 20, height: 48, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'data-part': 'pickgun-upper' });
      const keyPin = lowerPin(svg, x, 168, 226, 10);
      keyPin.setAttribute('data-part', 'pickgun-lower');
      line(svg, 226, shearY, 398, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      // The pick gun, the same shape as in the "Open with tools" tab: grip,
      // body, trigger, the clamp that holds the needle, and the needle.
      pickGunShape(svg, 204, 231, 0.17, 80, 'pickgun', 0);
      label(52, 268, en ? 'Pick gun' : 'ピックガン', { 'font-size': 19, 'font-weight': 700 });
      line(svg, 238, 124, 238, 86, { stroke: C.upperEdge, 'stroke-width': 3 });
      el(svg, 'polygon', { points: '231,86 245,86 238,72', fill: C.upperEdge, 'data-part': 'pickgun-jump-arrow' });
      label(228, 96, en ? 'Jumps' : '跳ねる', { 'font-size': 19, 'text-anchor': 'end', fill: C.upperEdge });
      line(svg, x, 270, x, 252, { stroke: C.blocked, 'stroke-width': 3 });
      el(svg, 'polygon', { points: '255,252 269,252 262,243', fill: C.blocked, 'data-part': 'pickgun-hit-arrow' });
      const side = { 'font-size': en ? 18 : 19, 'text-anchor': 'start' };
      label(292, 100, en ? 'Driver pin' : '上ピン', side);
      label(292, 204, en ? 'Key pin' : '下ピン', side);
      label(296, 243, en ? 'Needle' : '針', side);
      label(398, 131, en ? 'Shear line' : 'シアライン', { 'font-size': 18, 'text-anchor': 'end', fill: C.shear });
    } else if (example === 'tools') {
      // The two tools, side by side. Left: the tension wrench, a flat bar
      // bent into an L. Right: the pick, a handle and a thin rod whose tip
      // bends up a little.
      el(svg, 'path', { d: 'M 78 36 V 150 H 116', fill: 'none', stroke: C.shear, 'stroke-width': 8, 'stroke-linejoin': 'round', 'data-part': 'tools-wrench' });
      label(96, 190, en ? 'Tension wrench' : 'テンションレンチ', { 'font-size': 20, 'font-weight': 700, fill: '#5b3c81' });
      label(96, 218, en ? 'Turns the plug' : '内筒を回す', { 'font-size': 18, fill: C.muted });
      el(svg, 'rect', { x: 196, y: 120, width: 100, height: 20, rx: 8, fill: '#798597', stroke: '#414f62', 'stroke-width': 2, 'data-part': 'tools-pick-handle' });
      el(svg, 'path', { d: 'M 296 130 H 356 Q 366 130 368 118 L 370 106', fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linejoin': 'round', 'data-part': 'tools-pick' });
      label(290, 190, en ? 'Pick' : 'ピック', { 'font-size': 20, 'font-weight': 700, fill: C.tool });
      label(290, 218, en ? 'Lifts the pins' : 'ピンを押し上げる', { 'font-size': 18, fill: C.muted });
    } else if (example === 'set') {
      // Left: the pick pushes the pinched pin up until the break reaches the
      // shear line. Right: the pick is lowered; the driver pin stays on the
      // edge of the plug, and a gap opens below it.
      const shearY = 130;
      [120, 280].forEach(function (x, i) {
        const kept = i === 1;
        el(svg, 'rect', { x: x - 15, y: 44, width: 30, height: 186, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
        spring(svg, x, 48, 80, 8);
        el(svg, 'rect', { x: x - 11, y: 80, width: 22, height: 50, rx: 2, fill: kept ? C.good : C.upper, stroke: kept ? C.goodEdge : C.upperEdge, 'stroke-width': 2, 'data-part': kept ? 'set-upper-kept' : 'set-upper' });
        const top = kept ? 166 : shearY;
        lowerPin(svg, x, top, top + 56, 11);
        label(x, 28, kept ? (en ? 'Stays up' : '上に残る') : (en ? 'Push up' : '押し上げる'), { 'font-size': 20, 'font-weight': 700 });
      });
      // The pick under the left pin.
      el(svg, 'path', { d: 'M 40 204 H 108 Q 118 204 119 194 L 120 188', fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linejoin': 'round', 'data-part': 'set-pick' });
      line(svg, 20, shearY, 380, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      label(200, 122, en ? 'Shear line' : 'シアライン', { 'font-size': 18, fill: C.shear });
      // The gap below the driver pin that stayed up.
      line(svg, 304, shearY, 304, 166, { stroke: C.good, 'stroke-width': 1.5, 'data-part': 'set-gap' });
      [shearY, 166].forEach(function (y) { line(svg, 299, y, 309, y, { stroke: C.good, 'stroke-width': 1.5 }); });
      label(314, 154, en ? 'Gap' : 'すきま', { 'font-size': 18, 'text-anchor': 'start', fill: C.good });
      label(200, 252, en ? 'Green: the driver pin that stayed up' : '緑：上に残った上ピン', { 'font-size': 18, fill: C.muted });
    } else if (example === 'no-tension') {
      // Drawn like the card on setting, with no tension. Left: the pick pushes
      // one pin up until the break reaches the shear line. Right: the pick is
      // lowered; no edge of the plug holds the driver pin, so the spring
      // pushes it back down across the shear line.
      const shearY = 130, drop = 36;
      [120, 280].forEach(function (x, i) {
        const back = i === 1, shift = back ? drop : 0;
        el(svg, 'rect', { x: x - 15, y: 44, width: 30, height: 186, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
        spring(svg, x, 48, 80 + shift, 8);
        el(svg, 'rect', { x: x - 11, y: 80 + shift, width: 22, height: 50, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'data-part': back ? 'no-tension-upper-back' : 'no-tension-upper' });
        lowerPin(svg, x, shearY + shift, shearY + shift + 56, 11);
        label(x, 28, back ? (en ? 'Drops back' : '元に戻る') : (en ? 'Push up' : '押し上げる'), { 'font-size': 20, 'font-weight': 700 });
      });
      // The pick under the left pin.
      el(svg, 'path', { d: 'M 40 204 H 108 Q 118 204 119 194 L 120 188', fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linejoin': 'round', 'data-part': 'no-tension-pick' });
      line(svg, 20, shearY, 380, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      label(200, 122, en ? 'Shear line' : 'シアライン', { 'font-size': 18, fill: C.shear });
      // The spring pushes the driver pin back down.
      line(svg, 306, 92, 306, 116, { stroke: C.upperEdge, 'stroke-width': 3 });
      el(svg, 'polygon', { points: '299,116 313,116 306,128', fill: C.upperEdge, 'data-part': 'no-tension-drop-arrow' });
      label(200, 252, en ? 'No tension: the plug does not turn' : 'テンションなし：内筒は回らない', { 'font-size': 18, fill: C.muted });
    } else if (example === 'bump-tools' || example === 'bump') {
      // The bump key as in the "Open with tools" tab, at a smaller scale: the
      // head of the key in "Open with a key", five cuts and five peaks of
      // one shape at equal spacing, a straight back, the shoulder and the tip
      // filed down, and a thin rubber ring on
      // the filed shoulder. A bump hammer at the head.
      const tools = example === 'bump-tools';
      const core = root.PinCore, ringDark = BUMP_RING_COLOR, sx = 1.5, sy = 5.2, base = tools ? 128 : 196, face = 176;
      // tools: the key on its own. bump: in the lock at the moment of the strike.
      const offset = tools ? 0 : core.BUMP_HOLD + core.BUMP_CRUSH, shoulder = tools ? 140 : face + offset * sx;
      const at = function (x) { return shoulder + x * sx; }, up = function (y) { return base - y * sy; };
      if (!tools) {
        // The lock: housing, chambers, and five pins whose driver pins jumped.
        el(svg, 'rect', { x: face, y: 34, width: 400 - face + 8, height: base + 22 - 34, rx: 8, fill: C.housing, stroke: C.stroke, 'stroke-width': 1.5 });
        el(svg, 'rect', { x: face, y: up(10), width: 400 - face + 8, height: base + 22 - up(10), fill: C.plug, stroke: C.stroke, 'stroke-width': 1 });
        const struck = core.bumpSample(1, 1).pins;
        core.POSITIONS.forEach(function (x, i) {
          const px = face + x * sx, keyPinTop = up(struck[i].boundary), upperBottom = up(12.5), upperTop = up(18.5);
          el(svg, 'rect', { x: px - 8, y: 38, width: 16, height: up(struck[i].lift) - 38, fill: C.chamber, stroke: '#9aaeb7', 'stroke-width': 1 });
          spring(svg, px, 40, upperTop, 5);
          el(svg, 'rect', { x: px - 6, y: upperTop, width: 12, height: upperBottom - upperTop, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 1.4 });
          lowerPin(svg, px, keyPinTop, up(struck[i].lift), 6);
        });
        line(svg, 8, up(10), 394, up(10), { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
        label(8, up(10) - 8, en ? 'Shear line' : 'シアライン', { 'font-size': 18, 'text-anchor': 'start', fill: C.shear });
        // The driver pins have jumped.
        line(svg, 392, up(13), 392, up(18), { stroke: C.upperEdge, 'stroke-width': 3 });
        el(svg, 'polygon', { points: '385,' + n(up(18)) + ' 399,' + n(up(18)) + ' 392,' + n(up(20)), fill: C.upperEdge });
      }
      const key = keyShape(svg, core.BUMP_KEY, shoulder, base, sx, sy, { small: true, profile: core.bumpProfile(), tip: core.BUMP_TIP, shave: core.BUMP_SHAVE, part: 'bump-learning-key' });
      key.setAttribute('data-part', 'bump-learning-key');
      // The thin rubber ring on the filed shoulder: as it is off the lock, and
      // squeezed against the face of the lock at the moment of the strike.
      const filed = at(-core.BUMP_SHAVE), ringWidth = tools ? (core.BUMP_SHAVE - core.BUMP_HOLD + 1) * sx : Math.max(2.5, face - filed), ringX = filed + ringWidth / 2;
      el(svg, 'rect', { x: n(filed), y: up(6.1), width: n(ringWidth), height: up(-3.1) - up(6.1), rx: n(Math.min(4, ringWidth / 2)), fill: ringDark, 'fill-opacity': .55, stroke: ringDark, 'stroke-width': 1.6, 'data-part': 'bump-learning-ring' });
      // The bump hammer at the back of the head, the same shape as in the
      // "Open with tools" tab: touching the head at the moment of the strike,
      // a little apart before it.
      const bowLeft = shoulder - 62 * sx, cy = up(1.4), hs = tools ? .4 : .34, strikeFace = bowLeft - (tools ? 4 : 1), handle = tools ? 96 : 56;
      bumpHammer(svg, strikeFace, cy, hs, 0, 'bump-learning-hammer', handle);
      // Names, each with a leader to its own part.
      const name = function (x, y, content, anchor, color, toX, toY, fromY) {
        label(x, y, content, { 'font-size': 18, 'text-anchor': anchor, fill: color });
        line(svg, toX, fromY, toX, toY, { stroke: color, 'stroke-width': 1.5 });
      };
      const below = base + 2.5 * sy;
      if (tools) {
        const peakX = at(84), cutX = at(120);
        name(ringX, 40, en ? 'Rubber ring' : 'ゴムの輪', 'middle', ringDark, ringX, up(6.1) - 3, 46);
        name(peakX, 40, en ? 'Peak' : 'ピーク', 'middle', C.keyEdge, peakX, up(core.BUMP_PEAK) - 3, 46);
        name(cutX + 18, 40, en ? 'Cut' : '切り込み', 'middle', C.keyEdge, cutX, up(1) - 3, 46);
        name(4, 232, en ? 'Bump hammer' : 'バンプハンマー', 'start', '#414f62', strikeFace - 80 * hs + 6 * hs, cy + handle + 3, 214);
        name(at(40), 206, en ? 'Bump key' : 'バンプキー', 'middle', C.keyEdge, at(40), below + 3, 188);
        name(396, 232, en ? 'Filed tip' : '削った先', 'end', C.keyEdge, at(core.BUMP_TIP - 6), below + 3, 214);
      } else {
        name(ringX, 246, en ? 'Rubber ring' : 'ゴムの輪', 'middle', ringDark, ringX, up(-3.1) + 3, 228);
        name(at(96), 246, en ? 'Bump key' : 'バンプキー', 'middle', C.keyEdge, at(96), below + 3, 228);
      }
    } else if (example === 'bump-ways') {
      // Two keys with the same cuts and peaks, drawn like the bump key on
      // card 13. Top: filed for the minimal-movement method (shoulder and
      // tip). Bottom: neither filed. Dotted lines show where the shoulder and
      // the tip were before filing; the filed key goes in further by as much.
      const core = root.PinCore, sx = 1.5, sy = 5, shoulder = 140;
      const at = function (x) { return shoulder + x * sx; };
      const unfiled = core.bumpProfile('tipless').map(function (p, i) { return i ? p : { x: 0, y: p.y }; });
      const rows = [[124, true, en ? 'Minimal movement: filed' : 'プッシュ型：肩と先を削る'], [258, false, en ? 'Not filed' : '削らない鍵']];
      rows.forEach(function (row) {
        const base = row[0], filed = row[1], up = function (y) { return base - y * sy; };
        label(4, base - 76, row[2], { 'font-size': 18, 'font-weight': 700, 'text-anchor': 'start' });
        keyShape(svg, core.BUMP_KEY, shoulder, base, sx, sy, filed ?
          { small: true, profile: core.bumpProfile(), tip: core.BUMP_TIP, shave: core.BUMP_SHAVE, part: 'ways-filed-key' } :
          { small: true, profile: unfiled, tip: core.BUMP_BLANK_TIP, part: 'ways-unfiled-key' });
        if (filed) {
          // Names with leaders: the filed shoulder above, the filed tip below.
          const sh = at(-core.BUMP_SHAVE) + 1, y = up(5) - 22;
          label(sh + 12, y + 6, en ? 'Filed shoulder' : '削った肩', { 'font-size': 17, 'text-anchor': 'start', fill: C.keyEdge });
          line(svg, sh, up(5) - 2, sh, y, { stroke: C.keyEdge, 'stroke-width': 1.5 });
          line(svg, sh, y, sh + 8, y, { stroke: C.keyEdge, 'stroke-width': 1.5 });
          label(at(core.BUMP_BLANK_TIP) - 6, up(-2.5) + 26, en ? 'Filed tip' : '削った先', { 'font-size': 17, 'text-anchor': 'end', fill: C.keyEdge });
          line(svg, at(core.BUMP_TIP - 3), up(-2.5) + 10, at(core.BUMP_TIP - 3), up(-1) + 2, { stroke: C.keyEdge, 'stroke-width': 1.5 });
        }
      });
      // Where the shoulder and the tip were before filing, across both keys.
      [0, core.BUMP_BLANK_TIP].forEach(function (x, i) {
        line(svg, at(x), rows[0][0] - 5 * sy - 4, at(x), rows[1][0] + 2.5 * sy + 4, { stroke: C.keyEdge, 'stroke-width': 1.5, 'stroke-dasharray': '5 4', 'data-part': i ? 'ways-old-tip' : 'ways-old-shoulder' });
      });
      label(200, 312, en ? 'Dotted: the shoulder and the tip before filing' : '点線：削る前の肩と先', { 'font-size': 16, fill: C.keyEdge });
    } else if (example === 'bump-principle' || example === 'bump-pullout') {
      // A close view of three pins over the bump key, before and at the
      // moment of the strike. bump-principle: the minimal-movement method of
      // this model; each key pin rests a little way up the ramp of its own
      // cut, and the key moves in only a little. bump-pullout: the other
      // method; the key, pulled back one pin, moves in by one pin, and every
      // key pin rides over the peak in front of it.
      const pull = example === 'bump-pullout';
      const core = root.PinCore, sx = 4, sy = pull ? 7 : 9, pins = [24, 48, 72];
      const screenX = function (lockX) { return 64 + (lockX - 24) * sx; };
      const rows = pull ?
        [[170, 24, en ? 'Pulled back one pin' : '1段引いた所'], [380, 12, en ? 'The moment of the strike' : 'たたいた瞬間']] :
        [[186, -core.BUMP_HOLD, en ? 'Before the strike' : 'たたく前'], [420, -(core.BUMP_HOLD + core.BUMP_CRUSH), en ? 'The moment of the strike' : 'たたいた瞬間']];
      const heightOn = function (k) {
        const all = core.bumpProfile();
        if (k < all[0].x) return all[0].y;
        for (let i = 1; i < all.length; i += 1) if (k <= all[i].x) return all[i - 1].y + (all[i].y - all[i - 1].y) * (k - all[i - 1].x) / (all[i].x - all[i - 1].x);
        return 0;
      };
      rows.forEach(function (row, r) {
        const base = row[0], shift = row[1], up = function (y) { return base - y * sy; }, struck = r === 1;
        label(8, base - (pull ? 124 : 165), row[2], { 'font-size': 18, 'font-weight': 700, 'text-anchor': 'start' });
        // The key edge under the pins, from the bump key profile, and a
        // straight back. (Key position k sits at lock position k - shift.)
        const left = 0, right = 400, from = (left - 64) / sx + 24 + shift, to = (right - 64) / sx + 24 + shift;
        const points = core.bumpProfile().filter(function (point) { return point.x > from && point.x < to; });
        const sx0 = function (k) { return n(64 + (k - shift - 24) * sx); };
        let d = 'M ' + n(left) + ' ' + n(up(heightOn(from)));
        points.forEach(function (point) { d += ' L ' + sx0(point.x) + ' ' + n(up(point.y)); });
        d += ' L ' + n(right) + ' ' + n(up(heightOn(to))) + ' L ' + n(right) + ' ' + n(up(-2.5)) + ' L ' + n(left) + ' ' + n(up(-2.5)) + ' Z';
        el(svg, 'path', { d: d, fill: C.key, stroke: C.keyEdge, 'stroke-width': 2, 'stroke-linejoin': 'round', 'data-part': 'bump-principle-key' });
        line(svg, 4, up(9.5), 396, up(9.5), { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '7 4' });
        pins.forEach(function (x) {
          const px = screenX(x), lift = heightOn(x + shift), keyTop = up(lift + 4.5), upperBottom = struck ? up(12.5) : keyTop, upperTop = upperBottom - 4.5 * sy;
          el(svg, 'rect', { x: px - 9, y: upperTop, width: 18, height: upperBottom - upperTop, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 1.5 });
          lowerPin(svg, px, keyTop, up(lift), 9);
          if (struck) {
            line(svg, px + 18, upperBottom - 4, px + 18, upperTop + 8, { stroke: C.upperEdge, 'stroke-width': 2.5 });
            el(svg, 'polygon', { points: n(px + 12) + ',' + n(upperTop + 10) + ' ' + n(px + 24) + ',' + n(upperTop + 10) + ' ' + n(px + 18) + ',' + n(upperTop), fill: C.upperEdge });
          }
        });
        if (!struck) {
          // The peak right in front of pin 1.
          const peakX = Number(sx0(pull ? 36 : 12));
          label(4, base + 40, en ? 'Peak' : 'ピーク', { 'font-size': 18, 'text-anchor': 'start', fill: C.keyEdge });
          line(svg, peakX, base + 24, peakX, up(core.BUMP_PEAK) + 3, { stroke: C.keyEdge, 'stroke-width': 1.5 });
          if (pull) label(360, base + 40, en ? 'Strike →' : 'たたく →', { 'font-size': 18, fill: C.blocked, 'text-anchor': 'end' });
          else {
            // Each key pin rests a little way up the ramp of its own cut.
            const tipX = screenX(48);
            label(396, base + 40, en ? 'Key pin on the ramp' : '斜面に乗った下ピン', { 'font-size': 18, fill: C.keyEdge, 'text-anchor': 'end' });
            line(svg, 396 - (en ? 150 : 150), base + 23, tipX + 2, up(heightOn(48 + shift)) + 3, { stroke: C.keyEdge, 'stroke-width': 1.5 });
          }
        } else {
          const rampX = pull ? screenX(48) - 6 * sx : screenX(48), rampY = pull ? up(2) : up(heightOn(48 + shift));
          label(396, base + 40, en ? 'The ramp pushes the key pin up' : '斜面が下ピンを突き上げる', { 'font-size': 18, fill: C.keyEdge, 'text-anchor': 'end' });
          line(svg, 396 - (en ? 284 : 212), base + 23, rampX + 2, rampY + 3, { stroke: C.keyEdge, 'stroke-width': 1.5 });
        }
      });
    } else if (example === 'electric') {
      // The electric pick gun on its side, its needle under three key pins.
      // In the instant of a shake, the key pins hardly move and the three
      // driver pins are thrown up together past the shear line, as with the
      // pick gun.
      const shearY = 110, needleY = 170, dark = '#2f3640', edge = '#151a20';
      line(svg, 8, shearY, 396, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      label(8, 102, en ? 'Shear line' : 'シアライン', { 'font-size': 18, 'text-anchor': 'start', fill: C.shear });
      [[210, 120], [280, 128], [350, 124]].forEach(function (column) {
        const x = column[0], keyTop = column[1], upperBottom = shearY - 8;
        el(svg, 'rect', { x: x - 14, y: 22, width: 28, height: 150, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
        spring(svg, x, 26, upperBottom - 40, 7);
        el(svg, 'rect', { x: x - 10, y: upperBottom - 40, width: 20, height: 40, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'data-part': 'electric-upper' });
        lowerPin(svg, x, keyTop, needleY - 1, 10);
        // The driver pin has been thrown up.
        line(svg, x + 22, upperBottom - 6, x + 22, upperBottom - 30, { stroke: C.upperEdge, 'stroke-width': 2.5, 'data-part': 'electric-jump' });
        el(svg, 'polygon', { points: n(x + 16) + ',' + n(upperBottom - 28) + ' ' + n(x + 28) + ',' + n(upperBottom - 28) + ' ' + n(x + 22) + ',' + n(upperBottom - 40), fill: C.upperEdge, 'data-part': 'electric-jump' });
      });
      // The gun: bottom cap, tube, head, two red knobs, the clamp, the needle.
      const cy = needleY + 2;
      el(svg, 'rect', { x: 24, y: cy - 15, width: 14, height: 30, rx: 5, fill: dark, stroke: edge, 'stroke-width': 1.6 });
      el(svg, 'rect', { x: 36, y: cy - 14, width: 84, height: 28, rx: 3, fill: dark, stroke: edge, 'stroke-width': 1.6, 'data-part': 'electric-tube' });
      el(svg, 'rect', { x: 118, y: cy - 16, width: 22, height: 32, rx: 7, fill: dark, stroke: edge, 'stroke-width': 1.6 });
      el(svg, 'rect', { x: 86, y: cy - 21, width: 8, height: 7, rx: 2, fill: '#c0392b' });
      el(svg, 'rect', { x: 100, y: cy - 24, width: 12, height: 10, rx: 2, fill: '#c0392b' });
      el(svg, 'rect', { x: 140, y: cy - 8, width: 14, height: 16, rx: 2, fill: '#c6ced8', stroke: '#6b7685', 'stroke-width': 1.2 });
      el(svg, 'path', { d: 'M 154 ' + (needleY - 3) + ' Q 164 ' + (needleY - 3) + ' 172 ' + needleY + ' L 384 ' + needleY + ' L 390 ' + (needleY + 2) + ' L 384 ' + (needleY + 4) + ' L 154 ' + (needleY + 4) + ' Z', fill: C.tool, stroke: '#414f62', 'stroke-width': 1, 'data-part': 'electric-needle' });
      [0, 1, 2].forEach(function (i) { line(svg, 162 + i * 9, needleY - 7, 168 + i * 9, needleY - 14, { stroke: C.selected, 'stroke-width': 2 }); });
      label(80, 214, en ? 'Electric pick gun' : '電動ピックガン', { 'font-size': 18, 'font-weight': 700 });
      label(398, 194, en ? 'Needle' : '針', { 'font-size': 18, 'text-anchor': 'end' });
      label(280, 230, en ? 'Thrown up together' : 'そろってはじかれる', { 'font-size': 18, fill: C.muted });
    } else if (example === 'gun-set') {
      // The moment of the strike: every driver pin has jumped the same
      // height, and all five are above the shear line. The key pins stay.
      const shearY = 130, unit = 8, lengths = root.PinCore.LENGTHS, H = root.PinCore.H, jump = root.PinCore.GUN_JUMPS.strong;
      label(200, 26, en ? 'The moment all five pass the shear line' : '5本とも、シアラインを越えた一瞬', { 'font-size': en ? 17 : 20, 'font-weight': 700 });
      lengths.forEach(function (length, i) {
        const x = 122 + 56 * i, keyTop = shearY + (H - length) * unit, upperBottom = keyTop - jump * unit;
        spring(svg, x, 40, upperBottom - 44, 7);
        el(svg, 'rect', { x: x - 11, y: upperBottom - 44, width: 22, height: 44, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'data-part': 'gun-set-upper' });
        lowerPin(svg, x, keyTop, shearY + H * unit, 11);
      });
      el(svg, 'rect', { x: 96, y: shearY + H * unit + 2, width: 268, height: 6, fill: C.tool, 'data-part': 'gun-set-needle' });
      label(86, shearY + H * unit + 10, en ? 'Needle' : '針', { 'font-size': 18, 'text-anchor': 'end' });
      line(svg, 20, shearY, 380, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      label(14, 122, en ? 'Shear line' : 'シアライン', { 'font-size': 17, 'text-anchor': 'start', fill: C.shear });
      line(svg, 388, 104, 388, 140, { stroke: C.shear, 'stroke-width': 4, 'data-part': 'gun-set-arrow' });
      el(svg, 'polygon', { points: '379,140 397,140 388,156', fill: C.shear });
      label(200, 252, en ? 'Purple arrow: the force that turns the plug' : '紫の矢印：内筒を回す力', { 'font-size': 18, fill: C.muted });
    } else if (example === 'security-pins' || example === 'false-set' || example === 'counter-rotation' || example === 'mushroom' || example === 'security-impact') {
      // The edge of the plug reaching into the waist at the shear line, as
      // in the "Open with tools" tab.
      const wedges = function (x, y, reach, outer) {
        [-1, 1].forEach(function (side) {
          el(svg, 'polygon', { points: n(x + side * outer) + ',' + n(y - 7) + ' ' + n(x + side * outer) + ',' + n(y + 7) + ' ' + n(x + side * reach) + ',' + n(y), fill: C.blocked, 'data-part': 'learning-false-set-mark' });
        });
      };
      const waist = root.PinCore.SECURITY_SHAPES.spool;
      if (example === 'security-pins') {
        // The three shapes.
        [[75, null, en ? 'Standard' : 'ふつう'], [200, 'spool', en ? 'Spool' : 'スプール'], [325, 'mushroom', en ? 'Mushroom' : 'マッシュルーム']].forEach(function (pin) {
          driverPin(svg, pin[0], 170, 50, 20, pin[1], { fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'data-part': 'learning-pin-shape' });
          label(pin[0], 206, pin[2], { 'font-size': 19, 'font-weight': 700 });
        });
        const waistY = 170 - (waist.lip + waist.neck) / 2 * 20;
        label(258, waistY + 7, en ? 'Waist' : 'くびれ', { 'font-size': 18, 'text-anchor': 'middle', fill: C.upperEdge });
        line(svg, 233, waistY, 213, waistY, { stroke: C.upperEdge, 'stroke-width': 1.5 });
      } else if (example === 'false-set') {
        // A spool pin lifted by the pick until its waist is at the shear line.
        const x = 110, shearY = 116, unit = 14, bottom = shearY + waist.neck * unit, top = bottom - 6 * unit;
        el(svg, 'rect', { x: x - 17, y: 24, width: 34, height: 186, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
        spring(svg, x, 28, top, 8);
        driverPin(svg, x, bottom, top, 13, 'spool', { fill: C.upper, stroke: C.blocked, 'stroke-width': 2.5, 'data-part': 'learning-false-set-pin' });
        lowerPin(svg, x, bottom, 204, 13);
        line(svg, 20, shearY, 380, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
        wedges(x, shearY, 13 * waist.waist + 1.5, 32);
        label(200, shearY - 10, en ? 'Shear line' : 'シアライン', { 'font-size': 17, 'text-anchor': 'start', fill: C.shear });
        label(200, 60, en ? 'False set' : 'フォールスセット', { 'font-size': 20, 'font-weight': 700, 'text-anchor': 'start' });
        (en ? ['The waist is caught,', 'and the plug turns', 'a few degrees'] : ['くびれが引っかかり、', '内筒が数度回る']).forEach(function (content, i) {
          label(200, 154 + i * 24, content, { 'font-size': 18, 'text-anchor': 'start', fill: C.muted });
        });
      } else if (example === 'mushroom') {
        // A spool pin and a mushroom pin, each pushed up until the part below
        // the waist is at the shear line. The spool has a step there, so the
        // edge of the plug is pushed all the way back at once (long arrows);
        // the mushroom has a bevel, so the edge meets a slope and is pushed
        // back only part of the way so far (short arrows).
        const shearY = 170, unit = 15, core = root.PinCore;
        const s0 = function (kind) { return core.SECURITY_SHAPES[kind].waist; };
        [[110, 'spool', 1.3], [290, 'mushroom', 1.0]].forEach(function (column) {
          const x = column[0], kind = column[1], r = column[2];
          const bottom = shearY + r * unit, top = bottom - 6 * unit, width = core.securityWidth(kind, r);
          el(svg, 'rect', { x: x - 17, y: 44, width: 34, height: 232, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
          spring(svg, x, 48, top, 8);
          driverPin(svg, x, bottom, top, 13, kind, { fill: C.upper, stroke: C.blocked, 'stroke-width': 2.5, 'data-part': 'learning-' + kind + '-pin' });
          lowerPin(svg, x, bottom, 274, 13);
          label(x, 20, kind === 'spool' ? (en ? 'Spool' : 'スプール') : (en ? 'Mushroom' : 'マッシュルーム'), { 'font-size': 18, 'font-weight': 700 });
          label(x, 39, kind === 'spool' ? (en ? 'a step below the waist' : 'くびれの下が段') : (en ? 'a bevel below the waist' : 'くびれの下が斜めの面'), { 'font-size': 15, fill: C.muted });
          // The edge of the plug at the part below the waist.
          wedges(x, shearY, 13 * width + 1.5, 32);
          const push = kind === 'spool' ? 30 : 12;
          [-1, 1].forEach(function (side) {
            const from = x + side * 36, to = x + side * (36 + push);
            line(svg, from, shearY + 18, to - side * 8, shearY + 18, { stroke: C.shear, 'stroke-width': 3, 'data-part': 'learning-push-arrow' });
            el(svg, 'polygon', { points: n(to - side * 10) + ',' + n(shearY + 11) + ' ' + n(to - side * 10) + ',' + n(shearY + 25) + ' ' + n(to) + ',' + n(shearY + 18), fill: C.shear, 'data-part': 'learning-push-arrow' });
          });
          (kind === 'spool' ? (en ? ['Pushes the plug', 'back at once'] : ['内筒を', '一度に押し戻す']) : (en ? ['Pushes the plug back', 'little by little'] : ['内筒を', '少しずつ押し戻す'])).forEach(function (content, i) {
            label(x, 316 + i * 22, content, { 'font-size': 17, fill: C.muted });
          });
          // Below: the part from the bottom of the driver pin to the waist,
          // enlarged. A dashed frame on the pin above marks the same part.
          const zoomTop = 2.6, z = 40, frameTop = 372, frameBottom = 504, zb = 492, zx = x, zw = 13 * 2.6;
          el(svg, 'rect', { x: x - 20, y: n(bottom - zoomTop * unit), width: 40, height: n(zoomTop * unit + 4), rx: 3, fill: 'none', stroke: C.muted, 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'data-part': 'learning-zoom-mark' });
          el(svg, 'rect', { x: x - 78, y: frameTop, width: 156, height: frameBottom - frameTop, rx: 6, fill: C.plug, stroke: C.muted, 'stroke-width': 1.5, 'stroke-dasharray': '4 3', 'data-part': 'learning-zoom' });
          const outline = core.securityOutline(kind).filter(function (p) { return p.y <= zoomTop; }).concat([{ y: zoomTop, w: s0(kind) }]);
          const left = outline.map(function (p) { return n(zx - zw * p.w) + ' ' + n(zb - p.y * z); });
          const right = outline.slice().reverse().map(function (p) { return n(zx + zw * p.w) + ' ' + n(zb - p.y * z); });
          el(svg, 'path', { d: 'M ' + left.concat(right).join(' L ') + ' Z', fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2, 'stroke-linejoin': 'round', 'data-part': 'learning-zoom-' + kind });
          // The shear line and the edge of the plug at the same height as above.
          const zy = zb - r * z, reach = zw * width + 2;
          line(svg, x - 74, zy, x + 74, zy, { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '6 4' });
          [-1, 1].forEach(function (side) {
            el(svg, 'polygon', { points: n(x + side * 74) + ',' + n(zy - 8) + ' ' + n(x + side * 74) + ',' + n(zy + 8) + ' ' + n(x + side * reach) + ',' + n(zy), fill: C.blocked, 'data-part': 'learning-zoom-edge' });
          });
          label(x, frameTop - 6, kind === 'spool' ? (en ? 'Enlarged: a step' : '拡大：段') : (en ? 'Enlarged: a bevel' : '拡大：斜めの面'), { 'font-size': 15, 'font-weight': 700 });
        });
        line(svg, 8, shearY, 392, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
        label(200, shearY - 10, en ? 'Shear line' : 'シアライン', { 'font-size': 16, fill: C.shear });
      } else if (example === 'counter-rotation') {
        // Left: lifted further, the wide part below the waist reaches the
        // shear line and pushes the edge of the plug back (purple arrows).
        // Right: the plug went back, so a driver pin that had stayed up drops
        // across the shear line.
        const shearY = 170, unit = 15;
        [[110, true], [290, false]].forEach(function (column) {
          const x = column[0], spool = column[1];
          const bottom = spool ? shearY + waist.lip * unit / 2 : shearY + 2.5 * unit, top = bottom - 6 * unit;
          el(svg, 'rect', { x: x - 17, y: 44, width: 34, height: 232, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
          spring(svg, x, 48, top, 8);
          driverPin(svg, x, bottom, top, 13, spool ? 'spool' : null, { fill: C.upper, stroke: spool ? C.blocked : C.upperEdge, 'stroke-width': spool ? 2.5 : 2, 'data-part': spool ? 'learning-counter-pin' : 'learning-dropped-pin' });
          lowerPin(svg, x, bottom, 274, 13);
          label(x, 28, spool ? (en ? 'Pushed up further' : 'さらに押し上げる') : (en ? 'Another driver pin' : 'ほかの上ピン'), { 'font-size': 19, 'font-weight': 700 });
          if (spool) {
            // The edge of the plug sits against the wide part, and is pushed back.
            wedges(x, shearY, 13 + 1.5, 32);
            [-1, 1].forEach(function (side) {
              const from = x + side * 36, to = x + side * 62;
              line(svg, from, shearY + 18, to - side * 8, shearY + 18, { stroke: C.shear, 'stroke-width': 3, 'data-part': 'learning-counter-arrow' });
              el(svg, 'polygon', { points: n(to - side * 10) + ',' + n(shearY + 11) + ' ' + n(to - side * 10) + ',' + n(shearY + 25) + ' ' + n(to) + ',' + n(shearY + 18), fill: C.shear, 'data-part': 'learning-counter-arrow' });
            });
            el(svg, 'path', { d: 'M ' + (x - 70) + ' 300 H ' + (x - 12) + ' Q ' + (x - 2) + ' 300 ' + (x - 1) + ' 290 L ' + x + ' 278', fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linejoin': 'round', 'data-part': 'learning-pick' });
          } else {
            // The driver pin drops back across the shear line.
            line(svg, x + 30, top + 10, x + 30, bottom - 16, { stroke: C.upperEdge, 'stroke-width': 2.5 });
            el(svg, 'polygon', { points: n(x + 23) + ',' + n(bottom - 18) + ' ' + n(x + 37) + ',' + n(bottom - 18) + ' ' + n(x + 30) + ',' + n(bottom - 4), fill: C.upperEdge, 'data-part': 'learning-drop-arrow' });
          }
          (spool ? (en ? ['The wide part', 'pushes the plug back'] : ['太い所が', '内筒を押し戻す']) : (en ? ['It had stayed up,', 'and now drops'] : ['上に残っていたのが', '落ちる'])).forEach(function (content, i) {
            label(x, 316 + i * 22, content, { 'font-size': 17, fill: C.muted });
          });
        });
        line(svg, 8, shearY, 392, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
        label(200, shearY - 10, en ? 'Shear line' : 'シアライン', { 'font-size': 16, fill: C.shear });
      } else {
        // Left: lifted by a pick, the waist is caught at the shear line.
        // Right: struck, the whole driver pin jumps above the shear line.
        const shearY = 170, unit = 15;
        [[110, false], [290, true]].forEach(function (column) {
          const x = column[0], struck = column[1];
          const bottom = struck ? shearY - 12 : shearY + waist.neck * unit, top = bottom - 6 * unit;
          el(svg, 'rect', { x: x - 17, y: 44, width: 34, height: 232, rx: 5, fill: C.plug, stroke: '#9aaeb7', 'stroke-width': 1 });
          spring(svg, x, 48, top, 8);
          driverPin(svg, x, bottom, top, 13, 'spool', { fill: C.upper, stroke: struck ? C.upperEdge : C.blocked, 'stroke-width': struck ? 2 : 2.5, 'data-part': struck ? 'learning-jumped-pin' : 'learning-caught-pin' });
          const keyTop = struck ? 238 : bottom + 2;
          lowerPin(svg, x, keyTop, 274, 13);
          label(x, 28, struck ? (en ? 'Struck at once' : 'たたいて一度に') : (en ? 'Pick, one at a time' : 'ピックで1本ずつ'), { 'font-size': 19, 'font-weight': 700 });
          if (struck) {
            // The driver pin has jumped away from the key pin.
            line(svg, x + 28, bottom - 6, x + 28, top + 14, { stroke: C.upperEdge, 'stroke-width': 2.5 });
            el(svg, 'polygon', { points: n(x + 21) + ',' + n(top + 16) + ' ' + n(x + 35) + ',' + n(top + 16) + ' ' + n(x + 28) + ',' + n(top + 2), fill: C.upperEdge });
          } else {
            wedges(x, shearY, 13 * waist.waist + 1.5, 32);
            el(svg, 'path', { d: 'M ' + (x - 70) + ' 300 H ' + (x - 12) + ' Q ' + (x - 2) + ' 300 ' + (x - 1) + ' 290 L ' + x + ' 278', fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linejoin': 'round', 'data-part': 'learning-pick' });
          }
          label(x, 330, struck ? (en ? 'Whole pin above' : 'くびれごと越える') : (en ? 'Waist caught' : 'くびれが挟まれる'), { 'font-size': 18, fill: C.muted });
        });
        line(svg, 8, shearY, 392, shearY, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
        label(200, shearY - 10, en ? 'Shear line' : 'シアライン', { 'font-size': 16, fill: C.shear });
      }
    }
  }

  root.PinDiagrams = Object.freeze({ renderSide: renderSide, renderFront: renderFront, renderTop: renderTop, renderKey: renderKey, renderLearning: renderLearning });
}(globalThis));
