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
      textContent: '', dataset: {}, hidden: false, disabled: false,
      // What setRich() draws: strings, spans that do not break, and <wbr>.
      parts: [], replaceChildren(...nodes) { own.parts = nodes; }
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
    createElement(tag) { return { tag, className: '', textContent: '' }; },
    addEventListener() {},
    hidden: false
  });
  const context = {
    document, URLSearchParams,
    location: { search: '?lang=' + lang },
    localStorage: { getItem() { return null; }, setItem() {} },
    matchMedia() { return { matches: false, addEventListener() {} }; },
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {}, setTimeout() { return 0; },
    addEventListener() {}, scrollTo() {}, scrollBy() {}, scrollY: 0, innerHeight: 700, DOMPoint: standIn()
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
    for (const id of ['key-A', 'key-action', 'key-action', 'turn-action', 'reset', 'tool-turn', 'tool-release', 'tool-reset', 'tool-view-toggle', 'compare-pin-3', 'cut-lower', 'cut-higher', 'cut-correct', 'transfer', 'quiz-opt-0-1', 'quiz-opt-0-0', 'quiz-reset', 'help-open', 'theme']) {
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

test('the comparison tab changes one cut at a time and says when a change is put back', () => {
  const page = boot('ja');
  const click = id => page.listeners.get(id + ':click')({ target: { closest() { return null; } } });
  const panel = page.elements.get('panel-compare');
  const text = id => page.elements.get(id).textContent;
  click('tab-compare');
  assert.equal(panel.dataset.changed, false);
  assert.equal(text('compare-title'), 'そろったピン：5/5本');
  click('cut-lower');
  assert.deepEqual([panel.dataset.pin, panel.dataset.value, panel.dataset.changed], [3, 1, true]);
  assert.equal(text('compare-title'), '変えた鍵でそろったピン：4/5本');
  assert.match(text('compare-aha-text'), /1＋下ピンの長さ8＝9。10に1足りません。/);
  // Choosing another number puts cut 3 back and tells the user.
  click('compare-pin-3');
  assert.deepEqual([panel.dataset.pin, panel.dataset.value, panel.dataset.changed], [4, 4, false]);
  assert.match(text('compare-body'), /^3番の鍵山は元に戻しました。変えられるのは1か所だけです。/);
  click('cut-higher');
  assert.match(text('compare-aha-text'), /5＋下ピンの長さ6＝11。10を1超えています。/);
  assert.doesNotMatch(text('compare-body'), /元に戻しました/);
  // The changed key arrives in the key tab under the name it had here, and
  // the status says which key it is and what to do with it.
  click('transfer');
  assert.equal(page.elements.get('key-custom').hidden, false);
  assert.equal(text('key-custom-name'), '変えた鍵');
  assert.equal(text('key-custom-cuts'), '3・5・2・5・3');
  assert.equal(text('reason'), '「鍵を比べる」で4番の鍵山を1段高くした鍵です。図の鍵を右へ動かすか、「鍵を入れる」を押してください。');
  assert.equal(page.elements.get('panel-key').hidden, false);
  click('key-B');
  assert.equal(page.elements.get('key-custom').hidden, true);
  assert.match(text('reason'), /^鍵がないとき、青い上ピン5本が紫の点線（シアライン）をまたいでいます。/);
  // A key made with the number boxes is called a key the user made.
  page.listeners.get('cut-0:change')({ target: { value: '4' } });
  assert.equal(text('key-custom-name'), '作った鍵');
  assert.equal(text('key-custom-cuts'), '4・5・2・4・3');
});

test('switching the turning force off after a pin went too far says that the pins dropped back', () => {
  const page = boot('ja');
  const text = id => page.elements.get(id).textContent;
  const panel = page.elements.get('panel-tool');
  page.listeners.get('tab-tool:click')();
  assert.match(text('tool-body'), /^まず、上のスイッチでテンション（回す力）をかけてください。/);
  assert.equal(text('tool-why'), '上ピンが5本ともシアラインの上に残ると、回せます。');
  page.listeners.get('tool-tension:change')({ target: { checked: true } });
  page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: '2' } } : null } });
  assert.equal(panel.dataset.pick, 3);
  const lift = value => page.listeners.get('tool-lift:input')({ target: { value: String(value) } });
  lift(2);
  assert.equal(panel.dataset.setCount, 1);
  lift(3);
  assert.equal(text('tool-title'), '上げすぎです');
  page.listeners.get('tool-tension:change')({ target: { checked: false } });
  assert.equal(panel.dataset.setCount, 0);
  assert.equal(text('tool-body'), '回す力を切ったので、ピンはすべて元に戻りました。もう一度スイッチを入れて、最初からやり直してください。');
  // The note is shown once: the next move of the pick replaces it.
  page.listeners.get('tool-release:click')();
  assert.doesNotMatch(text('tool-body'), /回す力を切ったので/);
});

test('under a finger the pick slider rests where the driver pin stays up; arrow keys move it freely', () => {
  const page = boot('ja');
  const panel = page.elements.get('panel-tool');
  const lift = value => page.listeners.get('tool-lift:input')({ target: { value: String(value) } });
  page.listeners.get('tab-tool:click')();
  page.listeners.get('tool-tension:change')({ target: { checked: true } });
  page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: '2' } } : null } });
  page.listeners.get('tool-lift:pointerdown')();
  lift(1.9);
  assert.deepEqual([panel.dataset.lift, panel.dataset.setCount], [2, 1]);
  lift(2.5);
  assert.deepEqual([panel.dataset.lift, panel.dataset.setCount], [2, 1]);
  lift(2.7);
  assert.equal(page.elements.get('tool-title').textContent, '上げすぎです');
  // With the keyboard, one step past the height is already too far.
  page.listeners.get('tool-tension:change')({ target: { checked: false } });
  page.listeners.get('tool-tension:change')({ target: { checked: true } });
  page.listeners.get('tool-lift:change')();
  lift(2);
  assert.equal(panel.dataset.setCount, 1);
  lift(2.05);
  assert.equal(page.elements.get('tool-title').textContent, '上げすぎです');
});

test('a wrong answer points to a card, can be tried again, and only first tries count', () => {
  const page = boot('ja');
  const click = id => page.listeners.get(id + ':click')({ target: { closest() { return null; } }, preventDefault() {} });
  const item = q => page.elements.get('quiz-q-' + q).dataset.result;
  assert.equal(item(0), 'none');
  assert.equal(page.elements.get('quiz-score').textContent, '正解した問題：0/5問');
  click('quiz-opt-0-1');
  assert.equal(item(0), 'wrong');
  assert.equal(page.elements.get('quiz-mark-0-1').textContent, '×');
  assert.equal(page.elements.get('quiz-mark-0-0').textContent, '');
  click('quiz-review-0');
  assert.equal(page.elements.get('theory-back-03').hidden, false);
  assert.equal(page.elements.get('theory-back-03').textContent, '問1に戻る');
  assert.equal(page.elements.get('theory-back-04').hidden, true);
  click('quiz-opt-0-0');
  assert.equal(item(0), 'right');
  assert.equal(page.elements.get('quiz-mark-0-0').textContent, '○');
  // A solved question ignores further choices.
  click('quiz-opt-0-2');
  assert.equal(page.elements.get('quiz-mark-0-2').textContent, '');
  for (const id of ['quiz-opt-1-1', 'quiz-opt-2-2', 'quiz-opt-3-1', 'quiz-opt-4-2']) click(id);
  assert.equal(page.elements.get('quiz-score').textContent, '1回目の答えで正解：5問中4問');
  click('quiz-reset');
  assert.equal(item(0), 'none');
  assert.equal(page.elements.get('quiz-score').textContent, '正解した問題：0/5問');
});

test('a link from one card to another leaves a way back to the first card', () => {
  const page = boot('ja');
  const link = (href, back, card) => ({ target: { closest() {
    return { classList: { contains: name => name === (back ? 'quiz-back' : '') }, getAttribute() { return href; }, closest() { return card ? { id: card } : null; } };
  } }, preventDefault() {} });
  const panel = page.listeners.get('panel-learn:click');
  panel(link('#theory-07', false, 'theory-03'));
  assert.equal(page.elements.get('theory-back-07').hidden, false);
  assert.equal(page.elements.get('theory-back-07').textContent, 'カード03に戻る');
  panel(link('#quiz-title', true));
  assert.equal(page.elements.get('theory-back-07').hidden, true);
});

test('the tool tab names the tension wrench and the speed has three steps', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const tool = markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
    assert.match(tool, lang === 'en' ? /Use a tension wrench to apply tension \(a turning force\) and lift each pin with a pick/ : /テンションレンチを使ってテンション（回す力）をかけ/);
    assert.match(tool, lang === 'en' ? /Purple bar: tension wrench</ : /紫の棒：テンションレンチ</);
    assert.deepEqual([...markup.matchAll(/<option value="(slow|normal|fast)">/g)].map(match => match[1]), ['slow', 'normal', 'fast']);
  }
});

test('the comparison tab and the cards on how the lock opens use the plain words', () => {
  const page = boot('ja');
  const markup = page.markup();
  const compare = markup.slice(markup.indexOf('<section id="panel-compare"'), markup.indexOf('<section id="panel-learn"'));
  const opening = markup.slice(markup.indexOf('id="theory-01"'), markup.indexOf('aria-labelledby="theory-group-2"'));
  const quiz = markup.slice(markup.indexOf('id="quiz-title"'), markup.indexOf('id="sources-title"'));
  const help = markup.slice(markup.indexOf('<dialog id="help"'));
  for (const part of [compare, opening, quiz, help]) {
    assert.ok(part.length > 200);
    assert.doesNotMatch(part, /揃|一致|境界|持ち上げ|接触面|拘束|保持|抜去|回転を戻す|元の角度|側面図|断面|上面図|模式図|ばね|キーウェイ|参考表示|追従|解除|過剰|おすすめ/);
  }
  assert.equal((compare.match(/role="status"/g) || []).length, 1);
});

test('the key tab uses the plain words and has one status area', () => {
  const markup = boot('ja').markup();
  const panel = markup.slice(markup.indexOf('<section id="panel-key"'), markup.indexOf('<section id="panel-tool"'));
  assert.ok(panel.length > 200);
  assert.doesNotMatch(panel, /揃|一致|境界|持ち上げ|接触面|抜去|回転を戻す|元の角度|側面図|断面|ばね|キーウェイ|参考表示|追従|過剰|図を拡大|おすすめ/);
  assert.equal((panel.match(/role="status"/g) || []).length, 1);
  // The diagrams keep their listeners, so the template creates each one once.
  for (const id of ['side', 'front']) assert.equal(panel.split('id="' + id + '"').length, 2, id);
});

test('only the matching key all the way in lets the plug turn, and the screen says why not', () => {
  const page = boot('ja');
  const click = id => page.listeners.get(id + ':click')({ target: { closest() { return null; } } });
  const text = id => page.elements.get(id).textContent;
  const insert = () => page.listeners.get('insertion:input')({ target: { value: '1000' } });
  const turn = page.elements.get('turn-action');
  // Which key fits is not shown until a key has been tried.
  for (const name of ['A', 'B', 'C']) assert.equal(text('key-result-' + name).replace(/​/g, ''), 'まだ試していません');
  assert.equal(text('alignment'), 'そろったピン：0/5本');
  // The button stays focusable while it cannot be used; it is marked as
  // unavailable and tied to the line that gives the reason.
  assert.equal(turn.dataset.locked, true);
  assert.match(page.markup(), /<button type="button" id="turn-action" aria-describedby="key-why">/);
  assert.match(page.markup(), /<button type="button" id="tool-turn" aria-describedby="tool-why">/);
  assert.equal(text('key-why'), '鍵を奥まで入れると回せます。');
  insert();
  assert.equal(text('alignment'), 'そろったピン：5/5本');
  assert.equal(turn.dataset.locked, false);
  assert.equal(text('key-why'), '');
  assert.equal(text('key-action'), '鍵を抜く');
  assert.equal(text('key-result-B'), '合う鍵');
  for (const [name, result] of [['A', '3番が低い'], ['C', '3番が高い']]) {
    click('key-' + name);
    assert.equal(page.elements.get('panel-key').dataset.insertion, 0);
    insert();
    assert.equal(text('alignment'), 'そろったピン：4/5本');
    assert.equal(turn.dataset.locked, true);
    assert.equal(text('key-why'), 'ピンがそろっていないので回せません。');
    assert.equal(text('key-result-' + name), result);
    // Pressing the button anyway leaves the plug where it is.
    click('turn-action');
    assert.equal(page.elements.get('panel-key').dataset.angle, 0);
  }
});

test('the English page keeps one word for each thing', () => {
  const markup = boot('en').markup();
  // "Gap" is only the space that opens under a driver pin that stayed up.
  assert.doesNotMatch(markup, /gap between|gap lined up|gaps line up/i);
  assert.doesNotMatch(read('app.js') + read('diagrams.js'), /The driver pin of|Lower pin|Kagiyama|Root depth is measured/);
  assert.doesNotMatch(markup, /cutting depth|cut surface|turning force off once/i);
  assert.match(markup, /Explore how keys, pins, and a lock work together/);
});

test('the style sheet covers forced colors and print, and has no rules for parts that are gone', () => {
  const css = read('style.css');
  assert.match(css, /@media\(forced-colors:active\)\{[\s\S]*Highlight/);
  assert.match(css, /@media print\{[\s\S]*color-scheme:light/);
  // Focus inside the white diagram frame keeps the color that shows on white.
  assert.match(css, /\.stage\{[^}]*--focus:#005eae/);
  for (const name of ['card-head', 'controls', 'front-svg', 'section-gap', 'unpublished']) {
    assert.ok(!css.includes('.' + name), name + ' is still in style.css');
  }
});

test('folded sections stay open across a language change', () => {
  const page = boot('ja');
  const folds = ['key-edit', 'key-slow', 'tool-slow', 'tool-top-fold'];
  for (const id of folds) {
    assert.ok(page.markup().includes('<details id="' + id + '">'), id);
    page.listeners.get(id + ':toggle')({ target: { open: true } });
  }
  page.listeners.get('language:click')();
  for (const id of folds) assert.ok(page.markup().includes('<details id="' + id + '" open>'), id);
});

test('the screenshot script only uses ids and attributes that the page still has', () => {
  const script = read('scripts/capture-screenshots.py');
  const markup = boot('ja').markup();
  const ids = new Set([...script.matchAll(/#([a-z][\w-]*)/gi)].map(match => match[1]));
  assert.ok(ids.size >= 10, 'no selectors were found in the script');
  for (const id of ids) assert.ok(markup.includes(' id="' + id + '"'), id);
  for (const [, name] of script.matchAll(/\[(data-[a-z-]+)[=\]]/g)) assert.ok(read('diagrams.js').includes("'" + name + "'"), name);
  for (const [, name] of script.matchAll(/to_have_attribute\('(data-[a-z-]+)'/g)) {
    const property = name.slice(5).replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
    assert.ok(read('app.js').includes('dataset.' + property + '='), name);
  }
  assert.match(script, /label\[for="tool-tension"\] \.switch-track/);
  assert.match(markup, /<label class="tension-switch" for="tool-tension">.*?class="switch-track"/);
});

test('a sum in the status text is kept on one line', () => {
  const formulas = (page, id) => page.elements.get(id).parts.filter(part => part.className === 'nowrap').map(part => part.textContent);
  const joined = (page, id) => page.elements.get(id).parts.map(part => typeof part === 'string' ? part : part.tag === 'wbr' ? '' : part.textContent).join('');
  for (const [lang, one, list, compare] of [
    ['ja', ['1＋8＝9'], ['3＋7', '5＋5', '2＋8', '4＋6', '3＋7'], ['鍵山の高さ1', '＋下ピンの長さ8', '＝9。']],
    ['en', ['1+8=9'], ['3+7', '5+5', '2+8', '4+6', '3+7'], ['Cut height 1', '+ key-pin length 8', '= 9.']]
  ]) {
    const page = boot(lang);
    const click = id => page.listeners.get(id + ':click')({ target: { closest() { return null; } } });
    const insert = () => page.listeners.get('insertion:input')({ target: { value: '1000' } });
    // Key A is low at pin 3: the sum for that pin is one unbreakable part.
    click('key-A'); insert();
    assert.deepEqual(formulas(page, 'aha-text'), one);
    // What is read aloud and what is drawn are the same words.
    assert.equal(joined(page, 'aha-text'), page.elements.get('aha-text').textContent);
    assert.doesNotMatch(page.elements.get('aha-text').textContent, /[]/);
    // The matching key lists five sums.
    click('key-B'); insert();
    assert.deepEqual(formulas(page, 'aha-text'), list);
    // The longer sum in the comparison may break only between its parts.
    click('tab-compare'); click('cut-lower');
    const parts = page.elements.get('compare-aha-text').parts;
    assert.deepEqual(formulas(page, 'compare-aha-text'), compare);
    if (lang === 'ja') assert.deepEqual(parts.slice(0, 5).map(part => part.tag), ['span', 'wbr', 'span', 'wbr', 'span']);
    assert.equal(joined(page, 'compare-aha-text'), page.elements.get('compare-aha-text').textContent);
  }
  assert.match(read('style.css'), /\.nowrap\{white-space:nowrap\}/);
});

test('the pick tab keeps asking for the turning force while it is off', () => {
  for (const [lang, ask] of [['ja', /上のスイッチで(テンション（回す力）|回す力)をかけ/], ['en', /[Ss]witch on the (tension|turning force)/]]) {
    const page = boot(lang);
    const text = id => page.elements.get(id).textContent;
    const pin = i => page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: String(i) } } : null } });
    const lift = value => page.listeners.get('tool-lift:input')({ target: { value: String(value) } });
    const tension = on => page.listeners.get('tool-tension:change')({ target: { checked: on } });
    const panel = page.elements.get('panel-tool');
    page.listeners.get('tab-tool:click')();
    assert.match(text('tool-body'), ask);
    // Before the switch is on: pick in, pin lifted, pick lowered.
    pin(2); assert.match(text('tool-body'), ask);
    lift(2); assert.match(text('tool-body'), ask);
    page.listeners.get('tool-release:click')(); assert.match(text('tool-body'), ask);
    // Leave a driver pin up, then switch the turning force off.
    tension(true); pin(2); lift(2); page.listeners.get('tool-release:click')();
    assert.equal(panel.dataset.setCount, 1);
    assert.doesNotMatch(text('tool-body'), ask);
    tension(false);
    assert.equal(panel.dataset.setCount, 0);
    assert.match(text('tool-body'), lang === 'ja' ? /もう一度スイッチを入れて/ : /Switch it on again/);
    // Selecting a numbered circle or lifting a pin does not drop the request.
    for (const i of [0, 2, 4]) { pin(i); assert.equal(panel.dataset.tension, false); assert.match(text('tool-body'), ask, 'pin ' + (i + 1)); }
    lift(1.5); assert.match(text('tool-body'), ask);
    page.listeners.get('tool-release:click')(); assert.match(text('tool-body'), ask);
    tension(true);
    assert.doesNotMatch(text('tool-body'), ask);
  }
});
