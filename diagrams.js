(function (root) {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const C = Object.freeze({
    bg: 'var(--diagram-bg, #ffffff)', text: 'var(--diagram-text, #172e36)',
    muted: 'var(--diagram-muted, #4b6169)', housing: 'var(--diagram-housing, #dce5e9)',
    plug: 'var(--diagram-plug, #f2f6f7)', chamber: 'var(--diagram-chamber, #ffffff)',
    stroke: 'var(--diagram-stroke, #637b86)', upper: '#4788c2', upperEdge: '#245578',
    lower: '#e49a4b', lowerEdge: '#81501d', key: '#e6be5b', keyEdge: '#826016',
    shear: '#7753a3', good: '#087767', selected: '#075f76', tool: '#515e73', blocked: '#a94025'
  });
  // Visible windows of the key-insertion side view: the lock with the end of
  // the blade for narrow layouts, and the whole key for wide ones.
  const KEY_VIEW = Object.freeze({ crop: '362 27 562 373', full: '-110 60 1110 340' });
  const KEY_LABEL = 23;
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
    if (preserved) {
      Array.from(svg.childNodes).forEach(function (node) { if (node !== preserved) node.remove(); });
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
    const shape = options.existing || el(parent, 'g', { 'data-part': 'key-shape' });
    const part = function (tag, name, attributes) {
      const existing = shape.querySelector('[data-part="' + name + '"]');
      if (!existing) return el(shape, tag, Object.assign({ 'data-part': name }, attributes));
      Object.keys(attributes).forEach(function (key) { existing.setAttribute(key, String(attributes[key])); });
      return existing;
    };
    const profile = root.PinCore.profile(key);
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
      ' L ' + xAt(root.PinCore.TIP) + ' ' + yAt(-1.2) +
      ' L ' + xAt(root.PinCore.TIP - 2.5) + ' ' + yAt(-2.5) +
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
      ' Q ' + xAt(-10) + ' ' + yAt(5) + ' ' + xAt(-7) + ' ' + yAt(5) +
      ' L ' + xAt(-3) + ' ' + yAt(5) +
      ' L ' + xAt(-3) + ' ' + yAt(5.5) +
      ' L ' + xAt(0) + ' ' + yAt(5.5) + ' Z';
    part('path', 'key-blade', {
      d: outline,
      fill: C.key, stroke: C.keyEdge, 'stroke-width': options.small ? 1.1 : 2, 'stroke-linejoin': 'round', 'data-part': 'key-blade',
      'data-shoulder-x': xAt(0), 'data-tip-x': xAt(root.PinCore.TIP), 'data-tip-y': yAt(0)
    });
    part('circle', 'key-bow-hole', { cx: xAt(-48), cy: bowCenterY, r: 7 * sx, fill: C.bg, stroke: C.keyEdge, 'stroke-width': options.small ? .8 : 1.5 });
    [-.7, -1.6].forEach(function (height, i) {
      part('line', 'key-groove-' + (i + 1), { x1: xAt(2), y1: yAt(height), x2: xAt(122), y2: yAt(height), stroke: '#b48b32', 'stroke-width': options.small ? .65 : 1.3 });
    });
    if (options.draggable) {
      shape.setAttribute('class', 'key-drag-target');
      shape.setAttribute('data-key-drag', 'true');
      shape.setAttribute('data-key-interactive', String(Boolean(options.interactive)));
      shape.setAttribute('aria-disabled', String(!options.interactive));
      part('path', 'key-hit-path', { d: outline, fill: 'transparent', stroke: 'transparent', 'stroke-width': 26, 'stroke-linejoin': 'round', 'pointer-events': 'all', 'data-key-drag': 'true', 'data-key-interactive': String(Boolean(options.interactive)), 'aria-hidden': 'true' });
    }
  }

  function crossBadge(parent, x, y, radius, part) {
    const badge = el(parent, 'g', { 'data-part': part, 'aria-hidden': 'true' });
    const arm = radius * .45;
    el(badge, 'circle', { cx: n(x), cy: n(y), r: radius, fill: C.blocked, stroke: '#ffffff', 'stroke-width': 1.5 });
    line(badge, x - arm, y - arm, x + arm, y + arm, { stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    line(badge, x - arm, y + arm, x + arm, y - arm, { stroke: '#ffffff', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
    return badge;
  }

  function renderSide(svg, state) {
    const m = model(state);
    const en = state.lang === 'en';
    const isTool = state.mode === 'tool';
    const previousTool = isTool ? svg.querySelector('[data-part="tool-assembly"]') : null;
    const previousKey = !isTool ? svg.querySelector('[data-part="key-shape"]') : null;
    const rotated = (isTool ? Math.abs(clamp(state.angle, -35, 35)) : clamp(state.angle, 0, 35)) > 0;
    const x0 = 492, base = 300, sx = 3, sy = 8;
    const pinLabelY = isTool ? 422 : 367;
    const selected = Number(state.selected || 0);
    // The key tab frames the chosen pin only while that choice is on screen.
    const marked = state.markSelected !== false;
    const X = function (x) { return x0 + x * sx; };
    const Y = function (y) { return base - y * sy; };
    reset(svg, 1000, isTool ? 480 : 430,
      en ? 'Five pin pairs seen from the side' : '5組のピンを横から見た図',
      isTool
        ? (en ? 'The tool keeps its shape as it moves upward. The selected pin follows the tip, with its upper pin and spring.' : '形を変えずにツール全体が上がります。先端に接する下ピンと、その上の上ピン・バネが追従します。')
        : (en ? 'The key enters from the left. Each lower pin follows the moving key profile. Upper pins and springs move with it.' : '左から鍵が入ります。下ピンの先が鍵山をたどり、上ピンとバネも上下します。'), previousTool || previousKey);
    svg.setAttribute('role', 'group');
    if (isTool) {
      ['scale-x', 'travel'].forEach(function (name) { svg.removeAttribute('data-key-' + name); });
      svg.setAttribute('data-tool-origin-x', x0);
      svg.setAttribute('data-tool-origin-y', base);
      svg.setAttribute('data-tool-scale-x', sx);
      svg.setAttribute('data-tool-scale-y', sy);
      text(svg, 24, 32, en ? 'SIDE CUTAWAY' : '真横から見た断面', { 'font-size': 20, 'font-weight': 700 });
      if (rotated) {
        el(svg, 'rect', { x: 500, y: 10, width: 470, height: 35, rx: 7, fill: '#f3e9ff' });
        text(svg, 735, 34, en ? 'Pin positions before turning (reference)' : '回す前のピン位置（参考）', { 'text-anchor': 'middle', fill: '#5b3c81', 'font-size': 18 });
      }
      text(svg, 24, 76, en ? 'Housing — fixed' : '外筒：動かない部分', { fill: C.muted });
      const legends = [[112, C.upper, en ? 'Upper pin' : '上ピン'], [148, C.lower, en ? 'Lower pin' : '下ピン'], [184, C.stroke, en ? 'Spring' : 'バネ']];
      legends.forEach(function (item) {
        el(svg, 'rect', { x: 24, y: item[0] - 15, width: 18, height: 18, rx: 3, fill: item[1] });
        text(svg, 54, item[0], item[2]);
      });
    } else {
      ['origin-x', 'origin-y', 'scale-x', 'scale-y'].forEach(function (name) { svg.removeAttribute('data-tool-' + name); });
      svg.setAttribute('data-key-scale-x', sx);
      svg.setAttribute('data-key-travel', m.core.TIP);
      // Narrow layouts show the lock and the last part of the blade, so the
      // pins stay large. The whole key, bow included, is drawn in both cases;
      // only the visible window differs. Mechanical coordinates are shared.
      const cropped = state.crop !== false;
      svg.setAttribute('viewBox', cropped ? KEY_VIEW.crop : KEY_VIEW.full);
      svg.setAttribute('data-window', cropped ? 'crop' : 'full');
      const background = svg.querySelector('rect');
      background.setAttribute('x', '-110');
      background.setAttribute('width', '1110');
    }
    el(svg, 'rect', { x: X(0), y: 96, width: 420, height: isTool ? 300 : 244, rx: 12, fill: C.housing, stroke: C.stroke, 'stroke-width': 2, 'data-part': 'housing-side' });
    el(svg, 'rect', { x: X(0), y: Y(10), width: 420, height: isTool ? 164 : 108, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.4, 'data-part': 'plug-side' });
    // Open chambers are drawn before the moving components. Pin widths and
    // lengths do not change during insertion; only their y positions change.
    m.pins.forEach(function (pin, i) {
      const x = X(pin.x);
      el(svg, 'rect', { x: x - 13, y: Y(24) - 2, width: 26, height: 208, rx: 3, fill: C.chamber, stroke: '#9aaeb7', 'stroke-width': 1 });
      if (i === selected && marked) el(svg, 'rect', { x: x - 20, y: 101, width: 40, height: isTool ? 283 : 231, rx: 7, fill: 'none', stroke: C.selected, 'stroke-width': 2, 'stroke-dasharray': '4 4' });
    });
    const keywayFloor = Y(isTool ? -8.8 : -2.9);
    el(svg, 'rect', { x: X(0), y: Y(5.5), width: 412, height: isTool ? keywayFloor - Y(5.5) : 66, fill: C.chamber, 'data-part': 'keyway-side' });
    line(svg, X(0), keywayFloor, X(140), keywayFloor, { stroke: C.stroke, 'stroke-width': 2, 'data-part': 'keyway-floor' });
    if (!isTool) {
      // The few labels left inside the drawing use one size, large enough to
      // stay legible when the cropped window is shown on a 320px screen.
      text(svg, 496, 86, en ? 'Housing' : '外筒', { 'font-size': KEY_LABEL, fill: C.muted });
      text(svg, 496, 248, en ? 'Plug' : '内筒', { 'font-size': KEY_LABEL });
      text(svg, 366, 206, en ? 'Shear line' : 'シアライン', { 'font-size': KEY_LABEL, fill: C.shear, 'font-weight': en ? 400 : 700 });
      if (rotated) {
        (en ? ['Pins shown', 'before turning'] : ['回す前の', 'ピンの位置']).forEach(function (content, i) {
          text(svg, 366, 124 + i * 30, content, { 'font-size': KEY_LABEL, fill: '#5b3c81', 'data-part': 'before-turning-note' });
        });
      }
      if (state.hint) {
        const hint = el(svg, 'g', { 'data-part': 'drag-hint', 'aria-hidden': 'true' });
        text(hint, 420, 247, en ? 'Drag' : '右へ', { 'font-size': KEY_LABEL, 'text-anchor': 'end', fill: C.selected, 'font-weight': 700 });
        line(hint, 428, 239, 462, 239, { stroke: C.selected, 'stroke-width': 4 });
        el(hint, 'polygon', { points: '462,230 462,248 480,239', fill: C.selected });
      }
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
        Array.from(svg.childNodes).forEach(function (node) { if (node !== tool) svg.insertBefore(node, tool); });
      } else {
        const toolPath = 'M -405 48 L -20 48 Q -6 48 -3 20 L 0 3 L 0 0';
        el(tool, 'path', { d: toolPath, fill: 'none', stroke: C.tool, 'stroke-width': 5, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round', 'data-part': 'tool' });
        el(tool, 'rect', { x: -445, y: 39, width: 80, height: 18, rx: 7, fill: '#798597', stroke: '#414f62', 'stroke-width': 2, 'data-part': 'tool-handle' });
        el(tool, 'path', { d: toolPath, fill: 'none', stroke: 'transparent', 'stroke-width': 24, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'pointer-events': 'stroke', 'data-tool-drag': 'true', 'data-part': 'tool-hit-path', 'aria-hidden': 'true' });
        el(tool, 'rect', { x: -445, y: 26, width: 80, height: 44, rx: 7, fill: 'transparent', 'pointer-events': 'all', 'data-tool-drag': 'true', 'data-part': 'tool-handle-hit', 'aria-hidden': 'true' });
      }
      if (state.tension) {
        // The short inserted leg ends before the first pin chamber. Its
        // outside leg stays below the pick, clear of the keyway floor.
        el(svg, 'path', { d: 'M 470 402 V ' + n(Y(-7.8)) + ' H 522', fill: 'none', stroke: C.shear, 'stroke-width': 6, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round', 'data-part': 'tension-wrench-side' });
        text(svg, 455, 399, en ? 'Wrench' : 'レンチ', { 'font-size': 17, 'text-anchor': 'end', fill: C.shear });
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
      const group = el(svg, 'g', { 'data-pin': i + 1 });
      // A pin is marked as blocking only once the key has stopped at the back.
      const blocked = !isTool && Boolean(state.showBlockers) && !pin.aligned;
      const aligned = !isTool && Boolean(pin.aligned);
      if (isTool) {
        group.setAttribute('data-set', String(Boolean(pin.set)));
        group.setAttribute('data-binding', String(Boolean(pin.binding)));
      } else {
        group.setAttribute('data-aligned', String(aligned));
        group.setAttribute('data-blocked', String(blocked));
      }
      spring(group, x, Y(m.core.CEILING), Y(pin.upperTop), 7);
      el(group, 'rect', { x: x - 9, y: Y(pin.upperTop), width: 18, height: m.core.TOP_LENGTH * sy, rx: 2, fill: isTool && pin.set ? '#b8d8ee' : C.upper, stroke: isTool && pin.set ? C.good : C.upperEdge, 'stroke-width': 1.6, 'data-part': 'upper-pin' });
      const lower = lowerPin(group, x, Y(pin.boundary), Y(pin.lift), 9);
      lower.setAttribute('data-part', 'lower-pin');
      lower.setAttribute('data-tip-x', n(x));
      lower.setAttribute('data-tip-y', n(Y(pin.lift)));
      if (isTool) {
        const pinTarget = el(group, 'g', {
          'data-tool-pin': i, role: 'button', tabindex: rotated ? -1 : 0,
          'aria-pressed': String(i === selected), 'aria-disabled': String(rotated),
          'aria-label': en ? 'Align the pick tip with pin ' + (i + 1) : 'ピン ' + (i + 1) + ' にピック先端を合わせる',
          class: 'tool-pin-target'
        });
        el(pinTarget, 'circle', { cx: x, cy: pinLabelY, r: 22, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'tool-pin-hit', 'aria-hidden': 'true' });
        el(pinTarget, 'circle', { cx: x, cy: pinLabelY, r: 15, fill: i === selected ? C.selected : C.bg, stroke: C.selected, 'stroke-width': i === selected ? 3 : 1.2 });
        text(pinTarget, x, pinLabelY + 6, String(i + 1), { 'text-anchor': 'middle', 'font-size': 18, 'font-weight': 700, fill: i === selected ? '#ffffff' : C.text });
      } else {
        const note = aligned ? (en ? ' (lined up)' : '（そろっている）') : blocked ? (en ? ' (stopping the plug)' : '（内筒を止めている）') : '';
        const pinTarget = el(group, 'g', {
          'data-pin-select': i, role: 'button', tabindex: 0, 'aria-pressed': String(i === selected),
          'aria-label': (en ? 'View pin ' + (i + 1) + ' from the front' : (i + 1) + '番のピンを正面から見る') + note,
          class: 'pin-select-target'
        });
        // The tap area fills the strip between the bottom of the blade and
        // the bottom edge, one pin pitch wide.
        el(pinTarget, 'rect', { x: x - 36, y: 320, width: 72, height: 80, fill: 'transparent', 'pointer-events': 'all', 'data-part': 'pin-select-hit', 'aria-hidden': 'true' });
        el(pinTarget, 'circle', { cx: x, cy: pinLabelY, r: 17, fill: aligned ? C.good : C.bg, stroke: blocked ? C.blocked : aligned ? C.good : C.selected, 'stroke-width': blocked ? 3.5 : i === selected && marked ? 3 : 1.4, 'data-part': 'pin-number' });
        text(pinTarget, x, pinLabelY + 8, String(i + 1), { 'text-anchor': 'middle', 'font-size': KEY_LABEL, 'font-weight': 700, fill: aligned ? '#ffffff' : blocked ? C.blocked : C.text });
        if (blocked) crossBadge(pinTarget, x + 15, pinLabelY - 15, 9, 'pin-number-blocked');
      }
      if (pin.aligned) {
        line(group, x - 13, Y(10) + 1, x + 13, Y(10) + 1, { stroke: C.good, 'stroke-width': 4 });
      }
      if (blocked) crossBadge(group, x + 23, Y(10), 10, 'blocking-mark');
      if (isTool && pin.set && !pin.aligned) line(group, x - 13, Y(10), x + 13, Y(10), { stroke: C.good, 'stroke-width': 3, 'data-part': 'held-upper-boundary' });
      if (isTool && pin.gap > 0) {
        const upperBottom = pin.upperTop - m.core.TOP_LENGTH;
        line(group, x + 18, Y(upperBottom), x + 18, Y(pin.boundary), { stroke: C.good, 'stroke-width': 1.5, 'data-part': 'pin-gap' });
        [upperBottom, pin.boundary].forEach(function (height) { line(group, x + 14, Y(height), x + 22, Y(height), { stroke: C.good, 'stroke-width': 1.5 }); });
      }
    });
    if (!isTool) {
      line(svg, -110, Y(10), 1000, Y(10), { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '7 5', opacity: .9, 'data-part': 'shear-line-guide' });
      return;
    }
    text(svg, 24, 224, en ? 'Shear line' : 'シアライン', { fill: C.shear, 'font-weight': 700 });
    line(svg, 155, Y(10), 938, Y(10), { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '7 5', opacity: .9 });
    text(svg, 933, 297, en ? 'Plug' : '内筒', { 'font-size': 18 });
    text(svg, X(0), 464, en ? 'Entrance' : '入口', { fill: C.muted, 'font-size': 17 });
    text(svg, X(140), 464, en ? 'Back' : '奥', { 'text-anchor': 'end', fill: C.muted, 'font-size': 17 });
    text(svg, 24, 456, en ? 'Pin length stays constant.' : 'ピンの長さは変わりません。', { fill: C.muted, 'font-size': 17 });
  }

  function renderFront(svg, state) {
    const m = model(state);
    const en = state.lang === 'en';
    const isTool = state.mode === 'tool';
    const selected = Math.round(clamp(state.selected, 0, 4));
    const pin = m.pins[selected];
    const angle = isTool ? clamp(state.angle, -35, 35) : clamp(state.angle, 0, 35);
    const cx = 250, cy = 260, radius = 100, scale = 10;
    const Y = function (height) { return cy - height * scale; };
    reset(svg, 500, 440,
      en ? 'Front cross-section of pin pair ' + (selected + 1) : (selected + 1) + '番のピンを正面から見た断面',
      en ? 'The plug, key, and lower pin turn together. The housing, upper pin, and spring stay fixed.' : '内筒・鍵・下ピンが一緒に回り、外筒・上ピン・バネは固定されたままです。');
    // The key-insertion stage shares one frame with the side view, so its
    // labels are larger and the top-right corner is left free.
    const large = Boolean(state.large);
    const labelSize = large ? 23 : 17;
    const labelWidth = function (content) { return content.length * labelSize * (en ? .56 : 1); };
    if (large) {
      text(svg, 20, 32, en ? 'Pin ' + (selected + 1) + ' · ' + Math.round(angle) + '°' : (selected + 1) + '番のピン　' + Math.round(angle) + '°', { 'font-size': labelSize, 'font-weight': 700, 'data-part': 'front-heading' });
    } else {
      text(svg, 20, 30, en ? 'FRONT · ' + (selected + 1) : '正面断面 · ' + (selected + 1) + '番', { 'font-size': 20, 'font-weight': 700 });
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
    if (!isTool) line(moving, cx, cy + 63, cx, cy + 86, { stroke: C.selected, 'stroke-width': 6, 'stroke-linecap': 'round' });
    const reached = m.core.TIP * m.insertion >= pin.x;
    if (isTool) {
      // This cross-section is at the selected chamber. The hook reaches that
      // plane only at full insertion, and its cross-section then translates
      // as a whole instead of stretching a triangular shape.
      if (clamp(state.toolInserted, 0, 1) === 1) {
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
    el(svg, 'rect', { x: cx - 9, y: Y(pin.upperTop), width: 18, height: m.core.TOP_LENGTH * scale, rx: 2, fill: isTool && pin.set ? '#b8d8ee' : C.upper, stroke: isTool && pin.set ? C.good : C.upperEdge, 'stroke-width': 1.6, 'data-part': 'upper-pin' });
    const shearY = Y(m.core.H);
    // Extend the fixed height through the pin chamber as a dotted reference.
    // The label points to this reference, separately from the pin junction.
    line(svg, cx - 104, shearY, cx + 104, shearY, { stroke: C.shear, 'stroke-width': 2, 'stroke-dasharray': '2 5', 'stroke-linecap': 'round', 'data-part': 'shear-reference-front' });
    if (!angle && pin.aligned) line(svg, cx - 13, shearY, cx + 13, shearY, { stroke: C.good, 'stroke-width': 3, 'data-part': 'aligned-pin-boundary' });
    else if (isTool && pin.set && !pin.aligned) line(svg, cx - 13, shearY, cx + 13, shearY, { stroke: C.good, 'stroke-width': 3, 'data-part': 'held-upper-boundary' });
    if (isTool && pin.gap > 0 && !angle) {
      const upperBottom = pin.upperTop - m.core.TOP_LENGTH;
      line(svg, cx + 26, Y(upperBottom), cx + 26, Y(pin.boundary), { stroke: C.good, 'stroke-width': 1.5, 'data-part': 'pin-gap' });
      [upperBottom, pin.boundary].forEach(function (height) { line(svg, cx + 22, Y(height), cx + 30, Y(height), { stroke: C.good, 'stroke-width': 1.5 }); });
      text(svg, cx + 39, Y((upperBottom + pin.boundary) / 2) + 5, en ? 'Gap' : '隙間', { 'font-size': 16, fill: C.good });
    }
    if (state.showBlockers && !pin.aligned && !angle) crossBadge(svg, cx + 27, shearY, 11, 'blocking-mark');
    const springLabel = en ? 'Spring' : 'バネ';
    text(svg, 22, large ? 73 : 65, springLabel, { 'font-size': labelSize });
    line(svg, large ? 30 + labelWidth(springLabel) : 92, large ? 65 : 60, 226, large ? 65 : 60, { stroke: C.stroke, 'stroke-width': 1.4 });
    const upperMiddle = Y(pin.upperTop - m.core.TOP_LENGTH / 2);
    text(svg, 322, upperMiddle + (large ? 8 : 6), en ? 'Upper pin' : '上ピン', { 'font-size': labelSize });
    line(svg, 271, upperMiddle, 311, upperMiddle, { stroke: C.upperEdge, 'stroke-width': 1.4 });
    const shearLabel = en ? 'Shear line' : 'シアライン';
    text(svg, 22, large ? 147 : 149, shearLabel, { 'font-size': labelSize, fill: C.shear });
    el(svg, 'path', { d: 'M ' + (large ? n(28 + labelWidth(shearLabel)) : 126) + ' ' + (large ? 139 : 145) + ' H 174 V ' + n(shearY), fill: 'none', stroke: C.shear, 'stroke-width': 1.5, 'data-part': 'shear-guide-front' });
    text(svg, large ? 381 : 385, 217, en ? 'Housing' : '外筒', { 'font-size': labelSize });
    text(svg, 287, 312, en ? 'Plug' : '内筒', { 'font-size': large ? labelSize : 18, 'font-weight': 700 });
    if (isTool && state.tension) {
      // The selected chamber's plane is deeper than the short wrench leg.
      // Keep this entrance sketch separate from that cross-section.
      const inset = el(svg, 'g', { 'data-part': 'tension-wrench-front-inset' });
      el(inset, 'rect', { x: 12, y: 264, width: 92, height: 142, rx: 6, fill: C.bg, stroke: C.stroke, 'stroke-width': 1 });
      text(inset, 58, 287, en ? 'Entrance' : '入口の', { 'font-size': 16, 'text-anchor': 'middle' });
      text(inset, 58, 315, en ? 'wrench' : 'レンチ', { 'font-size': 16, 'text-anchor': 'middle' });
      el(inset, 'circle', { cx: 57, cy: 346, r: 18, fill: C.plug, stroke: C.stroke, 'stroke-width': 1.5 });
      const entry = el(inset, 'g', { transform: 'rotate(' + n(angle) + ' 57 346)' });
      el(entry, 'rect', { x: 53, y: 334, width: 8, height: 22, rx: 2, fill: '#d6e0e3', stroke: C.stroke, 'stroke-width': 1 });
      el(entry, 'path', { d: 'M 57 346 V 382 H 77', fill: 'none', stroke: C.shear, 'stroke-width': 5, 'stroke-linecap': 'butt', 'stroke-linejoin': 'round', 'data-part': 'tension-wrench-front' });
    }
    text(svg, 250, 426, en ? 'Viewed from the key entrance' : '鍵を入れる側から見た図', { 'font-size': large ? 22 : 17, 'text-anchor': 'middle', fill: C.muted });
  }

  function renderTop(svg, state) {
    const en = state.lang === 'en';
    const tm = state.toolModel;
    const pins = tm.pins;
    const direction = tm.direction === 'ccw' ? -1 : 1;
    const travel = Number(tm.travel) || 0;
    const cy = 205, outerRadius = 43, pinRadius = 25, displacementScale = 18;
    const bindingColor = '#a94025';
    reset(svg, 900, 420,
      en ? 'Unwrapped hole alignment near the shear line' : 'シアライン付近の穴の中心ずれを展開した模式図',
      en ? 'Fixed housing holes and displaced plug holes are overlaid. Blue upper pins stay at the housing centers. An overlifted lower pin follows the plug hole. Upper pins held or supported above this plane are shown faintly for reference.' : '固定された外筒の穴と、ずれた内筒の穴を重ねています。青い上ピンの中心は外筒側に固定され、上げすぎた下ピンは内筒側にあります。この面より上に保持、または支えられた上ピンは、淡色の参考像で示します。');
    text(svg, 24, 30, en ? 'HOLE ALIGNMENT · UNWRAPPED VIEW' : '穴の中心ずれ · 展開した模式図', { 'font-size': 22, 'font-weight': 700 });
    text(svg, 876, 30, tm.canTurn ? (en ? 'Can turn' : '回転可能') : (en ? 'Blocked' : '回転できない'), { 'font-size': 20, 'text-anchor': 'end', fill: tm.canTurn ? C.good : C.muted, 'data-part': 'top-turn-state' });
    text(svg, 24, 62, en ? 'Near the shear line; this is not a full-lock top cutaway.' : 'シアライン付近の関係です。錠全体を上から透視した図ではありません。', { 'font-size': 18, fill: C.muted });
    el(svg, 'circle', { cx: 34, cy: 96, r: 9, fill: 'none', stroke: C.stroke, 'stroke-width': 2.5 });
    text(svg, 51, 102, en ? 'Housing hole: fixed' : '外筒の穴：固定', { 'font-size': 17 });
    el(svg, 'circle', { cx: 300, cy: 96, r: 9, fill: 'none', stroke: C.selected, 'stroke-width': 2.5, 'stroke-dasharray': '4 3' });
    text(svg, 317, 102, en ? 'Plug hole: dashed' : '内筒の穴：破線', { 'font-size': 17 });
    el(svg, 'circle', { cx: 550, cy: 96, r: 8, fill: C.upper, stroke: C.upperEdge });
    text(svg, 567, 102, en ? 'Upper pin' : '上ピン', { 'font-size': 17 });
    el(svg, 'circle', { cx: 700, cy: 96, r: 8, fill: C.lower, stroke: C.lowerEdge });
    text(svg, 717, 102, en ? 'Overlifted lower' : '過剰な下ピン', { 'font-size': 17 });
    line(svg, 80, cy, 830, cy, { stroke: C.muted, 'stroke-width': 1.5, 'stroke-dasharray': '7 6', 'data-part': 'common-centerline' });
    text(svg, 43, 188, en ? 'Center' : '共通', { 'font-size': 17, 'text-anchor': 'middle', fill: C.muted });
    text(svg, 43, 219, en ? 'line' : '中心線', { 'font-size': 17, 'text-anchor': 'middle', fill: C.muted });
    pins.forEach(function (pin, i) {
      const x = 130 + 160 * i;
      const delta = Number(tm.offsets[i]) + direction * travel;
      const innerY = cy + delta * displacementScale;
      const overset = Boolean(pin.overset);
      const held = Boolean(pin.set) && !overset;
      const above = !overset && pin.upperBottom >= root.PinCore.H;
      const binding = Boolean(pin.binding);
      const pinY = overset ? innerY : cy;
      const group = el(svg, 'g', { 'data-pin': i + 1, 'data-set': held, 'data-binding': binding, 'data-overset': overset, 'data-retained-overset': Boolean(pin.retainedOverset), 'data-offset': n(delta), 'data-selected': i === Number(state.selected || 0) });
      el(group, 'circle', { cx: x, cy: cy, r: outerRadius, fill: 'none', stroke: C.stroke, 'stroke-width': 2.5, 'data-part': 'outer-hole' });
      el(group, 'circle', { cx: x, cy: innerY, r: outerRadius, fill: 'none', stroke: C.selected, 'stroke-width': 2.5, 'stroke-dasharray': '7 5', 'data-part': 'inner-hole' });
      el(group, 'circle', { cx: x, cy: pinY, r: pinRadius, fill: overset ? C.lower : above ? '#d9eae6' : C.upper, stroke: overset ? C.lowerEdge : above ? C.good : C.upperEdge, 'stroke-width': binding ? 3.5 : 2, 'stroke-dasharray': above ? '4 3' : 'none', 'data-part': 'top-pin', 'data-pin-kind': overset ? 'lower' : 'upper', 'data-reference-only': above });
      text(group, x, pinY + 7, String(i + 1), { 'font-size': 21, 'text-anchor': 'middle', 'font-weight': 700, fill: above ? C.good : overset ? C.text : '#ffffff' });
      if (binding && !above) {
        el(group, 'circle', { cx: x, cy: overset ? pinY + direction * pinRadius : cy - direction * pinRadius, r: 5, fill: bindingColor, 'data-part': 'binding-contact' });
      }
      const status = overset ? (pin.retainedOverset ? (en ? 'Held too high' : '上げすぎで拘束') : (en ? 'Lifted too high' : '上げすぎ・支え中')) : held ? (en ? 'Held above' : '上に保持済') : above ? (en ? 'Aligned, not held' : '整列・未保持') : binding ? (en ? 'Binding' : '拘束中') : (en ? 'Free' : '未拘束');
      text(group, x, 313, status, { 'font-size': overset || above && !held ? 18 : 20, 'text-anchor': 'middle', 'font-weight': binding || held || overset ? 700 : 400, fill: overset || binding ? bindingColor : held ? C.good : C.muted, 'data-part': 'top-pin-state' });
    });
    if (tm.tension) {
      if (direction === 1) {
        line(svg, 857, 170, 857, 215, { stroke: C.shear, 'stroke-width': 2.5 });
        el(svg, 'polygon', { points: '851,215 863,215 857,227', fill: C.shear });
      } else {
        line(svg, 857, 230, 857, 185, { stroke: C.shear, 'stroke-width': 2.5 });
        el(svg, 'polygon', { points: '851,185 863,185 857,173', fill: C.shear });
      }
      text(svg, 857, 257, en ? 'Shift' : 'ずれ', { 'font-size': 17, 'text-anchor': 'middle', fill: C.shear });
    }
    text(svg, 130, 345, en ? 'Entrance' : '入口', { 'font-size': 18, 'text-anchor': 'middle', fill: C.muted });
    text(svg, 770, 345, en ? 'Back' : '奥', { 'font-size': 18, 'text-anchor': 'middle', fill: C.muted });
    text(svg, 450, 345, !tm.tension ? (en ? 'Tension off' : 'テンションOFF') : direction === 1 ? (en ? 'Clockwise: downward shift here' : '時計回り：図では下方向へずれる') : (en ? 'Counterclockwise: upward shift here' : '反時計回り：図では上方向へずれる'), { 'font-size': 18, 'text-anchor': 'middle', fill: C.shear });
    text(svg, 450, 376, en ? 'Transverse shifts are drawn vertically. Offsets and gaps are exaggerated model values.' : '横方向のずれを上下に展開。ずれと隙間は、誇張した架空の寸法です。', { 'font-size': 17, 'text-anchor': 'middle', fill: C.muted });
    text(svg, 450, 404, en ? 'Faint upper-pin circles show reference positions above this plane, held or supported there.' : '淡色の上ピンはこの面より上の参考像です（保持済み、または支え中）。', { 'font-size': 17, 'text-anchor': 'middle', fill: C.muted });
  }

  function renderKey(svg, key) {
    reset(svg, 208, 72, 'Key profile', '');
    // Same proportions as the side view (sx:sy = 3:8), with generous margins.
    keyShape(svg, key, 68, 40, 1, 8 / 3, { small: true });
  }

  function renderLearning(svg, example, lang) {
    const en = lang === 'en';
    const titles = {
      parts: en ? 'Fixed housing around the rotating plug' : '回る内筒と、その周囲の固定された外筒',
      pair: en ? 'A spring, upper pin and lower pin' : 'バネ・上ピン・下ピンの1組',
      'key-bitting': en ? 'Five cuts at pin positions, numbered from the shoulder toward the tip' : 'ピンが当たる5か所の鍵山をショルダー側から1〜5で示す',
      'key-height': en ? 'Root depth is measured from the back of the key to the bottom of a cut' : '鍵の背中から鍵山の底までを鍵山の高さとして示す',
      key: en ? 'A deeper cut has a lower contact surface' : '深い刻みほどピンに接する面が低い',
      pitch: en ? 'Pitch is the spacing between adjacent contact centers' : 'ピッチは隣り合うピン接触位置の中心間隔',
      aligned: en ? 'All five pin boundaries align at the shear line' : '5組すべての上下ピンの境目がシアラインで一致',
      wrong: en ? 'Underlifting and overlifting both block turning' : '不足では上ピン、過剰では下ピンが境界をまたぐ',
      return: en ? 'Return the plug to its starting angle before withdrawal' : '内筒を元の角度へ戻してから鍵を抜く'
    };
    if (!Object.prototype.hasOwnProperty.call(titles, example)) throw new RangeError('Unknown learning diagram.');
    const heights = { 'key-bitting': 200, 'key-height': 280, key: 280, pitch: 270 };
    reset(svg, 400, heights[example] || 250, titles[example], '');
    svg.setAttribute('data-learning-example', example);
    const label = function (x, y, content, extra) {
      return text(svg, x, y, content, Object.assign({ 'font-size': 22, 'text-anchor': 'middle' }, extra));
    };

    if (example === 'parts') {
      el(svg, 'circle', { cx: 200, cy: 125, r: 90, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
      el(svg, 'circle', { cx: 200, cy: 125, r: 65, fill: C.plug, stroke: C.shear, 'stroke-width': 3 });
      el(svg, 'rect', { x: 191, y: 97, width: 18, height: 65, rx: 4, fill: '#c5d2d8', stroke: C.stroke, 'stroke-width': 2 });
      label(84, 30, en ? 'Housing: fixed' : '外筒：固定', { 'font-size': 21 });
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
      label(305, 128, en ? 'Upper pin' : '上ピン');
      line(svg, 226, 121, 246, 121, { 'stroke-width': 1.5, stroke: C.upperEdge });
      label(80, 190, en ? 'Lower pin' : '下ピン');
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
      label(63, 58, en ? 'Lower pin' : '下ピン', { 'font-size': 24 });
      // Leaders begin beside the text, stop at the arrow base, and leave an
      // eight-pixel gap to the object. The contact leader stays in the notch.
      line(svg, en ? 129 : 107, 50, 138, 50, { stroke: C.lowerEdge, 'stroke-width': 1.5, 'data-part': 'lower-pin-leader' });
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
      label(337, 176, en ? 'Root' : '鍵山の', { 'font-size': 24, fill: C.upperEdge });
      label(337, 214, en ? 'depth' : '高さ', { 'font-size': 24, fill: C.upperEdge });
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
        label(x, 267, en ? 'contact' : '接触面', { 'font-size': 24, fill: C.selected });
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
      label(200, 257, en ? 'Horizontal spacing, not cut depth' : '縦の刻み深さとは別の、横の間隔', { 'font-size': en ? 21 : 22 });
    } else if (example === 'aligned') {
      label(200, 33, en ? 'All five boundaries align' : '5組の境目がそろう', { 'font-weight': 700 });
      for (let i = 0; i < 5; i += 1) {
        const x = 70 + 65 * i;
        el(svg, 'rect', { x: x - 12, y: 65, width: 24, height: 64, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 1.5 });
        lowerPin(svg, x, 129, 180, 12);
        label(x, 204, String(i + 1), { 'font-size': 20 });
      }
      line(svg, 25, 129, 375, 129, { stroke: C.good, 'stroke-width': 3, 'stroke-dasharray': '7 4' });
      label(200, 235, en ? 'Shear line' : 'シアライン', { 'font-size': 20, fill: C.good });
    } else if (example === 'wrong') {
      label(100, 32, en ? 'Too low' : '持ち上げ不足');
      label(300, 32, en ? 'Too high' : '持ち上げすぎ');
      el(svg, 'rect', { x: 84, y: 90, width: 32, height: 62, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2 });
      lowerPin(svg, 100, 152, 215, 16);
      el(svg, 'rect', { x: 284, y: 48, width: 32, height: 62, rx: 2, fill: C.upper, stroke: C.upperEdge, 'stroke-width': 2 });
      lowerPin(svg, 300, 110, 173, 16);
      line(svg, 20, 130, 380, 130, { stroke: C.shear, 'stroke-width': 2.5, 'stroke-dasharray': '7 4' });
      el(svg, 'circle', { cx: 100, cy: 130, r: 23, fill: 'none', stroke: C.upperEdge, 'stroke-width': 2.5 });
      el(svg, 'circle', { cx: 300, cy: 130, r: 23, fill: 'none', stroke: C.lowerEdge, 'stroke-width': 2.5 });
      label(100, 236, en ? 'Upper pin blocks' : '上ピンが止める', { 'font-size': 20 });
      label(300, 236, en ? 'Lower pin blocks' : '下ピンが止める', { 'font-size': 20 });
    } else if (example === 'return') {
      [35, 0].forEach(function (angle, i) {
        const x = 104 + i * 192;
        el(svg, 'circle', { cx: x, cy: 127, r: 80, fill: C.housing, stroke: C.stroke, 'stroke-width': 2 });
        const plug = el(svg, 'g', { transform: 'rotate(' + angle + ' ' + x + ' 127)' });
        el(plug, 'circle', { cx: x, cy: 127, r: 60, fill: C.plug, stroke: C.shear, 'stroke-width': 2.5 });
        el(plug, 'rect', { x: x - 9, y: 102, width: 18, height: 60, rx: 2, fill: C.key, stroke: C.keyEdge, 'stroke-width': 2 });
        line(plug, x, 171, x, 179, { stroke: C.selected, 'stroke-width': 5, 'stroke-linecap': 'round' });
        label(x, 29, angle + '°', { 'font-weight': 700 });
      });
      label(200, 234, en ? 'Return to 0°, then withdraw' : '元の角度に戻してから抜く', { 'font-size': 21 });
    }
  }

  root.PinDiagrams = Object.freeze({ renderSide: renderSide, renderFront: renderFront, renderTop: renderTop, renderKey: renderKey, renderLearning: renderLearning });
}(globalThis));
