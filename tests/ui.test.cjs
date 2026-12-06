'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');

// app.js reads elements by id without null checks, so an id that is missing
// from the template stops the whole page. This runs the real script against
// a stand-in document, records every id it asks for, and compares that list
// with the ids in the markup it produced.
function standIn(extra) {
  const target = function () {};
  const node = new Proxy(target, {
    get(_, key) {
      if (extra && key in extra) return extra[key];
      if (key === Symbol.toPrimitive) return () => '';
      if (key === Symbol.iterator) return undefined;
      return node;
    },
    set(_, key, value) { if (extra && key in extra) extra[key] = value; return true; },
    apply() { return node; },
    construct() { return node; }
  });
  return node;
}

function boot(lang) {
  const requested = new Set();
  const listeners = new Map();
  let markup = '';
  const element = id => {
    const own = {
      addEventListener(type, handler) { listeners.set(id + ':' + type, handler); },
      contains() { return false; },
      get innerHTML() { return id === 'app' ? markup : ''; },
      set innerHTML(value) { if (id === 'app') markup = String(value); },
      textContent: '', dataset: {}
    };
    return standIn(own);
  };
  const elements = new Map();
  const document = standIn({
    getElementById(id) {
      requested.add(id);
      if (!elements.has(id)) elements.set(id, element(id));
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    addEventListener() {},
    hidden: false
  });
  const context = {
    document, URLSearchParams,
    location: { search: '?lang=' + lang },
    localStorage: { getItem() { return null; }, setItem() {} },
    matchMedia() { return { matches: false, addEventListener() {} }; },
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {},
    addEventListener() {}, scrollTo() {}, scrollY: 0, DOMPoint: standIn()
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['core.js', 'content.js']) vm.runInContext(read(name), context, { filename: name });
  // Drawing is not under test here; the diagram functions only need to exist.
  context.PinDiagrams = { renderSide() {}, renderFront() {}, renderTop() {}, renderKey() {}, renderLearning() {} };
  vm.runInContext(read('app.js'), context, { filename: 'app.js' });
  return { requested, listeners, elements, markup: () => markup };
}

const idsIn = markup => [...markup.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);

for (const lang of ['ja', 'en']) {
  test('every element id used by app.js exists in the ' + lang + ' template', () => {
    const page = boot(lang);
    // Visit each tab and press the main controls so the handlers run too.
    for (const tab of ['tool', 'compare', 'learn', 'key']) page.listeners.get('tab-' + tab + ':click')();
    for (const id of ['key-A', 'key-action', 'key-action', 'turn-action', 'reset', 'tool-turn', 'tool-release', 'tool-reset', 'tool-view-toggle', 'cut-lower', 'cut-correct', 'transfer', 'help-open', 'theme']) {
      const handler = page.listeners.get(id + ':click');
      assert.equal(typeof handler, 'function', id + ' has no click handler');
      handler({ target: { closest() { return null; } } });
    }
    const ids = idsIn(page.markup());
    assert.ok(ids.length > 40, 'the template was not captured');
    const known = new Set(ids);
    const missing = [...page.requested].filter(id => id !== 'app' && !known.has(id));
    assert.deepEqual(missing, []);
  });

  test('the ' + lang + ' template has no repeated ids and keeps the key and pick tabs to a few controls', () => {
    const page = boot(lang);
    const ids = idsIn(page.markup());
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
    const markup = page.markup();
    for (const [from, to] of [['panel-key', 'panel-tool'], ['panel-tool', 'panel-compare']]) {
      const panel = markup.slice(markup.indexOf('<section id="' + from + '"'), markup.indexOf('<section id="' + to + '"'));
      // Controls inside <details> are folded away; count what is always shown.
      const shown = panel.replace(/<details[\s\S]*?<\/details>/g, match => match.slice(match.indexOf('<summary'), match.indexOf('</summary>')));
      const controls = (shown.match(/<(button|input|select|summary)\b/g) || []).length;
      // The diagram adds two more: the draggable key or pick, and the row of
      // pin numbers.
      assert.ok(controls + 2 <= 10, from + ': ' + controls + ' controls outside the diagram');
    }
  });
}

test('the page keeps a strict CSP: no style attributes or inline style elements in the template', () => {
  const page = boot('ja');
  assert.doesNotMatch(page.markup(), /\sstyle=|<style\b|\son[a-z]+=/i);
});

test('the view switch flips on a key press, where the event target is the button itself', () => {
  const page = boot('ja');
  const stage = page.elements.get('stage');
  // A key press reports the button as the target. Its nearest ancestor with
  // data-view is the stage, which must not be mistaken for one of the labels.
  const press = { target: { closest: selector => selector === '[data-view]' ? stage : null } };
  const label = view => ({ target: { closest: () => ({ dataset: { view } }) } });
  const click = page.listeners.get('view-toggle:click');
  assert.equal(stage.dataset.view, 'side');
  click(press);
  assert.equal(stage.dataset.view, 'front');
  click(press);
  assert.equal(stage.dataset.view, 'side');
  click(label('front'));
  assert.equal(stage.dataset.view, 'front');
  click(label('front'));
  assert.equal(stage.dataset.view, 'front');
});

test('the pick tab uses the plain words and has one status area', () => {
  const page = boot('ja');
  const markup = page.markup();
  const panel = markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
  assert.doesNotMatch(panel, /拘束|保持|自由|過剰|ツール|配置A|模式図/);
  assert.equal((panel.match(/role="status"/g) || []).length, 1);
  // The diagrams keep their listeners, so the template creates each one once.
  for (const id of ['tool-side', 'tool-front', 'tool-top']) assert.equal(panel.split('id="' + id + '"').length, 2, id);
});

test('the pick tab button does nothing while driver pins still block the plug', () => {
  const page = boot('ja');
  page.listeners.get('tab-tool:click')();
  const panel = page.elements.get('panel-tool');
  page.listeners.get('tool-turn:click')();
  assert.equal(panel.dataset.phase, 'toolInsert');
  assert.equal(panel.dataset.playing, false);
  page.listeners.get('tool-tension:change')({ target: { checked: true } });
  assert.equal(panel.dataset.tension, true);
  assert.equal(panel.dataset.binding, 3);
});
