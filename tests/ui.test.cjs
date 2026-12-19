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

function boot(lang, options = {}) {
  const requested = new Set();
  const listeners = new Map();
  let markup = '';
  const element = id => {
    const own = {
      addEventListener(type, handler) { listeners.set(id + ':' + type, handler); },
      contains() { return false; },
      get innerHTML() { return id === 'app' ? markup : ''; },
      set innerHTML(value) { if (id === 'app') markup = String(value); },
      textContent: '', dataset: {}, hidden: false, disabled: false, attributes: {},
      setAttribute(name, value) { own.attributes[name] = String(value); },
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
    // With reduce, movements jump straight to where they end.
    matchMedia(query) { return { matches: Boolean(options.reduce) && query.includes('reduced-motion'), addEventListener() {} }; },
    requestAnimationFrame() { return 0; }, cancelAnimationFrame() {}, setTimeout() { return 0; },
    addEventListener() {}, scrollTo() {}, scrollBy() {}, scrollY: 0, innerHeight: 700, DOMPoint: standIn()
  };
  context.window = context;
  vm.createContext(context);
  for (const name of ['core.js', 'content.js']) vm.runInContext(read(name), context, { filename: name });
  // Drawing is not under test here; the diagram functions only need to exist.
  // What the side view was last asked to draw is kept, to check what is passed.
  const drawn = [];
  context.PinDiagrams = { renderSide(svg, state) { drawn.push(state); }, renderFront() {}, renderTop() {}, renderKey() {}, renderLearning() {} };
  vm.runInContext(read('app.js'), context, { filename: 'app.js' });
  return { requested, listeners, elements, markup: () => markup, drawn, content: context.PinContent };
}

const idsIn = markup => [...markup.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);

for (const lang of ['ja', 'en']) {
  test('every element id used by app.js exists in the ' + lang + ' template', () => {
    const page = boot(lang);
    // Visit each tab and press the main controls so the handlers run too.
    for (const tab of ['tool', 'compare', 'learn', 'key']) page.listeners.get('tab-' + tab + ':click')();
    for (const id of ['key-A', 'key-action', 'key-action', 'turn-action', 'reset', 'tool-turn', 'tool-release', 'tool-reset', 'tool-view-toggle', 'tool-mode-gun', 'gun-strong', 'gun-fire', 'gun-reset', 'tool-mode-pick', 'compare-pin-3', 'cut-lower', 'cut-higher', 'cut-correct', 'transfer', 'quiz-opt-0-1', 'quiz-opt-0-0', 'quiz-reset', 'help-open', 'theme']) {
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
    // The tool tab shows the parts of one tool at a time: the pick, the pick
    // gun, or the electric pick gun. Parts marked only for other tools are
    // hidden.
    const only = (panel, mode) => panel
      .replace(/<details\b[^>]*data-tool-mode="([^"]+)"[\s\S]*?<\/details>/g, (match, modes) => modes.split(' ').includes(mode) ? match : '')
      .replace(/<(div|button|p|span|label)\b[^>]*data-tool-mode="([^"]+)"[^>]*>[\s\S]*?<\/\1>/g, (match, tag, modes) => modes.split(' ').includes(mode) ? match : '');
    // Controls inside <details> are folded away; count what is always shown.
    // A fold counts once for its summary when it holds controls. A fold that
    // holds only text (the legend, and the notes on how to operate and what
    // the model simplifies) replaces text that was always shown, and is not
    // counted.
    // A radio group is one stop for the Tab key, like the row of numbered
    // circles, so it counts once.
    const controls = /<(button|input|select)\b/;
    const count = panel => {
      const shown = panel.replace(/<details[\s\S]*?<\/details>/g, match => controls.test(match.slice(match.indexOf('</summary>'))) ? match.slice(match.indexOf('<summary'), match.indexOf('</summary>')) : '')
        .replace(/<div\b[^>]*role="radiogroup"[^>]*>[\s\S]*?<\/div>/g, '<button>');
      return (shown.match(/<(button|input|select|summary)\b/g) || []).length;
    };
    const key = markup.slice(markup.indexOf('<section id="panel-key"'), markup.indexOf('<section id="panel-tool"'));
    const tool = markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
    // The diagram adds: the key or the pick to drag and the row of numbers
    // (2); the pick gun's numbers are only labels (0); the electric pick gun
    // to drag (1).
    const totals = [count(key) + 2, count(only(tool, 'pick')) + 2, count(only(tool, 'gun')), count(only(tool, 'electric')) + 1, count(only(tool, 'bump')) + 1];
    for (const total of totals) assert.ok(total <= 10, totals.join(' '));
    // Pick: tools, tension, hint, view switch, pin, turn, 2 folds, + 2 = 10.
    // Pick gun: tools, tension, view switch, strengths, trigger, turn, 1 fold = 7.
    // Electric: tools, tension, view switch, in/out, switch, turn, 1 fold, + 1 = 8.
    // Bump key: tools, tension, view switch, key to compare, strengths, in/out, strike, turn, 1 fold, + 1 (the key) = 10.
    assert.deepEqual(totals.slice(1), [10, 7, 8, 10]);
    // The fold of notes is shown with every tool and holds no controls.
    const notes = (tool.match(/<details id="tool-notes"[\s\S]*?<\/details>/) || [''])[0];
    assert.ok(notes, 'no fold of notes');
    assert.doesNotMatch(notes, /data-tool-mode="[^"]*"[^>]*><summary/);
    assert.doesNotMatch(notes.slice(notes.indexOf('</summary>')), controls);
    for (const mode of ['pick', 'gun', 'electric', 'bump']) assert.match(only(tool, mode), /<details id="tool-notes"/, mode);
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

test('a wrong answer points to a card in the Learn tab, the card leads back to the question, and only first tries count', () => {
  const page = boot('ja');
  const click = id => page.listeners.get(id + ':click')({ target: { closest() { return null; } }, preventDefault() {} });
  const item = q => page.elements.get('quiz-q-' + q).dataset.result;
  const shown = tab => page.elements.get('panel-' + tab).hidden === false;
  const link = (href, back) => ({ target: { closest() {
    return { classList: { contains: name => name === (back ? 'quiz-back' : '') }, getAttribute() { return href; }, closest() { return null; } };
  } }, preventDefault() {} });
  click('tab-quiz');
  assert.ok(shown('quiz') && !shown('learn'));
  assert.equal(item(0), 'none');
  assert.equal(page.elements.get('quiz-score').textContent, '正解した問題：0/22問');
  click('quiz-opt-0-1');
  assert.equal(item(0), 'wrong');
  assert.equal(page.elements.get('quiz-mark-0-1').textContent, '×');
  assert.equal(page.elements.get('quiz-mark-0-0').textContent, '');
  // The card to read is in the Learn tab, with a way back to the question.
  click('quiz-review-0');
  assert.ok(shown('learn') && !shown('quiz'));
  assert.equal(page.elements.get('theory-back-01').hidden, false);
  assert.equal(page.elements.get('theory-back-01').textContent, '問1に戻る');
  assert.equal(page.elements.get('theory-back-04').hidden, true);
  page.listeners.get('panel-learn:click')(link('#panel-quiz', true));
  assert.ok(shown('quiz') && !shown('learn'));
  assert.equal(page.elements.get('theory-back-01').hidden, true);
  click('quiz-opt-0-0');
  assert.equal(item(0), 'right');
  assert.equal(page.elements.get('quiz-mark-0-0').textContent, '○');
  // A solved question ignores further choices.
  click('quiz-opt-0-2');
  assert.equal(page.elements.get('quiz-mark-0-2').textContent, '');
  const answers = page.content.quiz('ja');
  answers.slice(1).forEach((answer, i) => click('quiz-opt-' + (i + 1) + '-' + answer.correct));
  assert.equal(page.elements.get('quiz-score').textContent, '1回目の答えで正解：22問中21問');
  click('quiz-reset');
  assert.equal(item(0), 'none');
  assert.equal(page.elements.get('quiz-score').textContent, '正解した問題：0/22問');
  // The guide of the Learn tab leads to the quiz tab.
  click('tab-learn');
  page.listeners.get('panel-learn:click')(link('#panel-quiz', false));
  assert.ok(shown('quiz'));
});

test('five tabs: the quiz is right of Learn, the arrow keys, Home and End move along them, and a language change keeps the tab', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang);
    const ja = lang === 'ja';
    const markup = page.markup();
    const nav = markup.slice(markup.indexOf('<nav class="tabs"'), markup.indexOf('</nav>'));
    assert.deepEqual([...nav.matchAll(/id="tab-([a-z]+)"/g)].map(m => m[1]), ['key', 'tool', 'compare', 'learn', 'quiz']);
    // The accessible name is the full name; the short name is only shown below 360px.
    assert.deepEqual([...nav.matchAll(/aria-label="([^"]+)"><span class="tab-long" aria-hidden="true">/g)].map(m => m[1]),
      ja ? ['鍵で開ける', '道具で開ける', '鍵を比べる', '座学', '確認問題'] : ['Open with a key', 'Open with tools', 'Compare keys', 'Learn', 'Quiz']);
    assert.deepEqual([...nav.matchAll(/<span class="tab-short" aria-hidden="true">([^<]+)<\/span>/g)].map(m => m[1]),
      ja ? ['鍵', '道具', '比べる', '座学', '問題'] : ['Key', 'Tools', 'Compare', 'Learn', 'Quiz']);
    assert.match(markup, /<section id="panel-quiz" class="panel" role="tabpanel" aria-labelledby="tab-quiz">/);
    const shown = () => ['key', 'tool', 'compare', 'learn', 'quiz'].filter(tab => page.elements.get('panel-' + tab).hidden === false);
    const key = (tab, name) => page.listeners.get('tab-' + tab + ':keydown')({ key: name, preventDefault() {} });
    key('learn', 'ArrowRight'); assert.deepEqual(shown(), ['quiz']);
    key('quiz', 'ArrowRight'); assert.deepEqual(shown(), ['key']);
    key('key', 'ArrowLeft'); assert.deepEqual(shown(), ['quiz']);
    key('quiz', 'Home'); assert.deepEqual(shown(), ['key']);
    key('key', 'End'); assert.deepEqual(shown(), ['quiz']);
    page.listeners.get('language:click')();
    assert.deepEqual(shown(), ['quiz']);
  }
  const css = read('style.css');
  assert.match(css, /\.tab-short\{display:none\}/);
  assert.match(css, /@media\(max-width:359px\)\{\.tab-long\{display:none\}\.tab-short\{display:inline\}\}/);
  // The switch is CSS only: the template writes both names for every width.
  assert.ok(read('app.js').includes('<span class="tab-long" aria-hidden="true">${U(ja,en)}</span><span class="tab-short" aria-hidden="true">${U(shortJa,shortEn)}</span>'));
});

test('following related cards keeps the path back to the original question across languages', () => {
  const page = boot('ja');
  const click = id => page.listeners.get(id + ':click')({ preventDefault() {} });
  const follow = (from, to) => page.listeners.get('panel-learn:click')({
    target: { closest() { return {
      classList: { contains: name => name === 'quiz-back' && !to },
      getAttribute() { return to ? '#theory-' + to : '#panel-quiz'; },
      closest() { return { id: 'theory-' + from }; }
    }; } },
    preventDefault() {}
  });
  const back = number => page.elements.get('theory-back-' + number);
  click('tab-quiz');
  click('quiz-review-3');
  assert.equal(back('03').textContent, '問4に戻る');
  follow('03', '24');
  assert.equal(back('03').hidden, true);
  assert.equal(back('24').textContent, 'カード03に戻る');
  click('language');
  follow('24');
  assert.equal(back('24').hidden, true);
  assert.equal(back('03').hidden, false);
  assert.equal(back('03').textContent, 'Back to question 4');
  follow('03');
  assert.equal(page.elements.get('panel-quiz').hidden, false);
  assert.equal(back('03').hidden, true);

  // The reciprocal links should not make the user retrace the loop.
  click('quiz-review-12');
  follow('11', '22');
  follow('22', '11');
  assert.equal(back('11').textContent, 'Back to question 13');
  follow('11', '12');
  follow('12', '10');
  follow('10');
  assert.equal(back('12').hidden, false);
  assert.equal(back('12').textContent, 'Back to card 11');
  follow('12');
  assert.equal(back('11').hidden, false);
  assert.equal(back('11').textContent, 'Back to question 13');
  // A link in a different card starts a new path.
  follow('03', '24');
  follow('24');
  assert.equal(back('11').hidden, true);
  assert.equal(back('03').hidden, true);
});

test('all choices are unavailable once solved, only the right answer is pressed, and starting over unlocks them', () => {
  const page = boot('ja');
  const click = id => page.listeners.get(id + ':click')({ preventDefault() {} });
  const states = name => [0, 1, 2].map(i => page.elements.get('quiz-opt-0-' + i).attributes[name]);
  click('tab-quiz');
  click('quiz-opt-0-1');
  assert.deepEqual(states('aria-disabled'), ['false', 'true', 'false']);
  click('quiz-opt-0-0');
  assert.deepEqual(states('aria-disabled'), ['true', 'true', 'true']);
  assert.deepEqual(states('aria-pressed'), ['true', 'false', 'false']);
  click('quiz-reset');
  assert.deepEqual(states('aria-disabled'), ['false', 'false', 'false']);
  assert.deepEqual(states('aria-pressed'), ['false', 'false', 'false']);
});

test('starting over clears answer announcements and the review path', () => {
  const page = boot('en');
  const click = id => page.listeners.get(id + ':click')({ preventDefault() {} });
  click('tab-quiz');
  click('quiz-opt-0-0');
  const feedback = page.elements.get('quiz-feedback-0');
  feedback.textContent = 'Previous result';
  click('quiz-review-3');
  click('tab-quiz');
  click('quiz-reset');
  assert.equal(feedback.textContent, '');
  assert.equal(page.elements.get('theory-back-03').hidden, true);
  assert.equal(page.elements.get('quiz-q-0').dataset.result, 'none');
});

test('a link from one card to another leaves a way back to the first card', () => {
  const page = boot('ja');
  const link = (href, back, card) => ({ target: { closest() {
    return { classList: { contains: name => name === (back ? 'quiz-back' : '') }, getAttribute() { return href; }, closest() { return card ? { id: card } : null; } };
  } }, preventDefault() {} });
  const panel = page.listeners.get('panel-learn:click');
  panel(link('#theory-22', false, 'theory-03'));
  assert.equal(page.elements.get('theory-back-22').hidden, false);
  assert.equal(page.elements.get('theory-back-22').textContent, 'カード03に戻る');
  panel(link('#panel-quiz', true));
  assert.equal(page.elements.get('theory-back-22').hidden, true);
  // The last card has a way back too.
  panel(link('#theory-27', false, 'theory-03'));
  assert.equal(page.elements.get('theory-back-27').hidden, false);
});

test('the tool tab names the tension wrench and the speed has three steps', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const tool = markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
    assert.match(tool, lang === 'en' ? /Use a tension wrench to apply tension \(a turning force\) and lift each pin with a pick/ : /テンションレンチを使ってテンション（回す力）をかけ/);
    assert.match(tool, lang === 'en' ? /Purple bar: tension wrench</ : /紫の棒：テンションレンチ</);
    // One speed setting, offered in the key tab and with the pick gun.
    for (const id of ['speed', 'gun-speed']) {
      const select = markup.slice(markup.indexOf('<select id="' + id + '">'), markup.indexOf('</select>', markup.indexOf('<select id="' + id + '">')));
      assert.deepEqual([...select.matchAll(/<option value="(slow|normal|fast)">/g)].map(match => match[1]), ['slow', 'normal', 'fast'], id);
    }
  }
});

test('the comparison tab and the cards on how the lock opens use the plain words', () => {
  const page = boot('ja');
  const markup = page.markup();
  const compare = markup.slice(markup.indexOf('<section id="panel-compare"'), markup.indexOf('<section id="panel-learn"'));
  const opening = markup.slice(markup.indexOf('id="theory-01"'), markup.indexOf('aria-labelledby="theory-group-3"'));
  const quiz = markup.slice(markup.indexOf('<section id="panel-quiz"'), markup.indexOf('</main>'));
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
  assert.match(markup, /Simulate how a lock works and how it is opened/);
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
  const folds = ['key-edit', 'key-slow', 'tool-slow', 'tool-top-fold', 'gun-slow', 'tool-notes', 'tool-legend'];
  const tag = id => (page.markup().match(new RegExp('<details id="' + id + '"[^>]*>')) || [''])[0];
  for (const id of folds) {
    assert.doesNotMatch(tag(id), /\sopen>/, id);
    page.listeners.get(id + ':toggle')({ target: { open: true } });
  }
  page.listeners.get('language:click')();
  for (const id of folds) assert.match(tag(id), /\sopen>/, id);
});

test('the tool tab folds the notes on how to operate each tool and what the model simplifies, closed at first and not saved', () => {
  for (const lang of ['ja', 'en']) {
    const page = boot(lang);
    const ja = lang === 'ja';
    const markup = page.markup();
    const legend = markup.indexOf('<div class="legend">', markup.indexOf('<section id="panel-tool"'));
    const fold = (markup.match(/<details id="tool-notes">[\s\S]*?<\/details>/) || [''])[0];
    // Closed at first, right after the legend, made like the other folds.
    assert.ok(fold, lang);
    assert.ok(markup.indexOf(fold) > legend && markup.indexOf(fold) < markup.indexOf('<section id="panel-compare"'));
    assert.ok(fold.startsWith('<details id="tool-notes"><summary>' + (ja ? '操作と、この模型で簡単にした所' : 'How to operate, and what this model simplifies') + '</summary><div class="fold">'), fold.slice(0, 120));
    // Every paragraph of notes is inside, with its tool kept.
    const paragraphs = [...fold.matchAll(/<p\b([^>]*)>/g)].map(match => match[1]);
    assert.deepEqual(paragraphs.map(attrs => (attrs.match(/data-tool-mode="([^"]+)"/) || [])[1]), ['pick', 'gun', 'bump', 'bump', 'electric', 'electric', 'pick', 'pick', 'gun']);
    assert.equal(paragraphs.filter(attrs => attrs.includes('tool-warning')).length, 4);
    // The tool tab has no paragraph of notes outside the fold.
    const panel = markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
    assert.doesNotMatch(panel.replace(fold, ''), /tool-warning|-hint" class="small"/);
    // The diagram still names each tool's paragraph with aria-describedby.
    // Text inside a closed <details> is not read as a description, so the
    // ids sit on hidden copies outside the fold, with the same text.
    const app = read('app.js');
    const copies = (panel.match(/<div id="tool-desc" hidden>[\s\S]*?<\/div>/) || [''])[0];
    assert.ok(copies && panel.indexOf(copies) < panel.indexOf(fold), 'no hidden copies before the fold');
    for (const [id, mode] of [['tool-drag-hint', 'pick'], ['gun-hint', 'gun'], ['elec-hint', 'electric'], ['bump-hint', 'bump']]) {
      assert.ok(app.includes("'" + id + "'"), id);
      const copy = (copies.match(new RegExp('<p id="' + id + '">([\\s\\S]*?)</p>')) || [])[1];
      assert.ok(copy, id);
      assert.ok(fold.includes('<p class="small" data-tool-mode="' + mode + '">' + copy + '</p>'), id);
      assert.doesNotMatch(fold, new RegExp('id="' + id + '"'), id);
    }
    assert.match(app, /svg\.setAttribute\('aria-describedby','tool-drag-hint'\)/);
    // The other tabs keep their notes as they were.
    const key = markup.slice(markup.indexOf('<section id="panel-key"'), markup.indexOf('<section id="panel-tool"'));
    const compare = markup.slice(markup.indexOf('<section id="panel-compare"'), markup.indexOf('<section id="panel-learn"'));
    assert.doesNotMatch(key + compare, /tool-notes/);
    assert.match(compare, ja ? /<p class="small">2つの図は、選んだ番号のピンを正面から見た図です。/ : /<p class="small">Both diagrams show the pin with the chosen number/);
  }
  // The open state is kept in state.open like the other folds, and not saved.
  assert.doesNotMatch(read('app.js'), /save\('(open|notes)'/);
});

test('the tool tab folds its legend right below the turn button and its reason, above the other folds, closed at first and not saved', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const ja = lang === 'ja';
    const panel = markup.slice(markup.indexOf('<section id="panel-tool"'), markup.indexOf('<section id="panel-compare"'));
    const fold = (panel.match(/<details id="tool-legend">[\s\S]*?<\/details>/) || [''])[0];
    assert.ok(fold, lang);
    assert.ok(fold.startsWith('<details id="tool-legend"><summary>' + (ja ? '凡例（色と印）' : 'Legend (colors and marks)') + '</summary><div class="fold">'), fold.slice(0, 120));
    // Right after the line that says why the plug cannot turn, and before the other folds.
    assert.match(panel, /<p id="tool-why" class="why"><\/p>\s*<details id="tool-legend">/);
    for (const id of ['gun-slow', 'tool-slow', 'tool-top-fold', 'tool-notes']) {
      assert.ok(panel.indexOf(fold) < panel.indexOf('<details id="' + id + '"'), id);
    }
    // The whole legend is inside, with each tool's lines kept; no legend outside.
    assert.equal((panel.match(/<div class="legend">/g) || []).length, 1);
    assert.match(fold, /<div class="legend">/);
    assert.match(fold, /<span id="legend-binding" class="binding-mark" data-tool-mode="pick">/);
    assert.equal((fold.match(/data-tool-mode="/g) || []).length, 8);
    assert.doesNotMatch(fold.slice(fold.indexOf('</summary>')), /<(button|input|select)\b/);
  }
  assert.doesNotMatch(read('app.js'), /save\('legend'/);
});

test('the key tab and the compare tab fold their legends too, below their buttons and reason lines, closed at first and not saved', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const ja = lang === 'ja';
    const summary = '<summary>' + (ja ? '凡例（色と印）' : 'Legend (colors and marks)') + '</summary><div class="fold">';
    const key = markup.slice(markup.indexOf('<section id="panel-key"'), markup.indexOf('<section id="panel-tool"'));
    const compare = markup.slice(markup.indexOf('<section id="panel-compare"'), markup.indexOf('<section id="panel-learn"'));
    // Key tab: right below the reason line, above the other folds.
    assert.match(key, new RegExp('<p id="key-why" class="why"></p>\\s*<details id="key-legend">' + summary.replace(/[()]/g, '\\$&') + '\\s*<div class="legend"><span class="upper">'));
    for (const id of ['key-slow', 'key-edit']) assert.ok(key.indexOf('id="key-legend"') < key.indexOf('id="' + id + '"'), id);
    // Compare tab: below its buttons and the line under them.
    assert.match(compare, new RegExp('<p class="why">[^<]+</p>\\s*<details id="compare-legend">' + summary.replace(/[()]/g, '\\$&') + '\\s*<div class="legend"><span class="shear">'));
    for (const part of [key, compare]) {
      assert.equal((part.match(/<div class="legend">/g) || []).length, 1);
      const fold = part.match(/<details id="(key|compare)-legend">[\s\S]*?<\/details>/)[0];
      assert.match(fold, /<div class="legend">/);
      assert.doesNotMatch(fold.slice(fold.indexOf('</summary>')), /<(button|input|select)\b/);
    }
  }
  // The open state is kept like the other folds across a language change.
  const page = boot('ja');
  const tag = id => (page.markup().match(new RegExp('<details id="' + id + '"[^>]*>')) || [''])[0];
  for (const id of ['key-legend', 'compare-legend']) {
    page.listeners.get(id + ':toggle')({ target: { open: true } });
  }
  page.listeners.get('language:click')();
  for (const id of ['key-legend', 'compare-legend']) assert.match(tag(id), /\sopen>/, id);
  assert.doesNotMatch(read('app.js'), /save\('(keyLegend|compareLegend)'/);
});

test('the note on the fictional lock is only in the help, not at the bottom of every tab', () => {
  for (const lang of ['ja', 'en']) {
    const markup = boot(lang).markup();
    const ja = lang === 'ja';
    // Between the last tab panel and the footer there is nothing but the end of main.
    const tail = markup.slice(markup.indexOf('<section id="panel-learn"'));
    assert.match(tail, /<\/section>\s*<\/main><footer>/);
    const help = markup.slice(markup.indexOf('<dialog id="help"'));
    const note = ja
      ? '5組のピンを持つ架空の錠前です。寸法は実在の製品のものではありません。ピンの当たり方と内筒の回り方は、簡単にして描いています。'
      : 'This is a fictional lock with five pairs of pins. Its dimensions do not come from any real product. How the pins touch and how the plug turns are drawn in a simplified way.';
    assert.ok(help.includes('<p>' + note + '</p>'), lang);
    assert.equal(markup.split(ja ? '簡単にして描いています' : 'drawn in a simplified way').length - 1, 1, lang);
  }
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

// The pick gun, with movements that end at once.
function gunPage(lang) {
  const page = boot(lang, { reduce: true });
  const click = id => page.listeners.get(id + ':click')({ target: { closest() { return null; } } });
  const text = id => page.elements.get(id).textContent;
  const tension = on => page.listeners.get('tool-tension:change')({ target: { checked: on } });
  click('tab-tool');
  return { page, click, text, tension, panel: page.elements.get('panel-tool') };
}

test('the tool tab switches between the pick and the pick gun, and the choice is not saved', () => {
  const { page, click, text, panel } = gunPage('ja');
  assert.equal(panel.dataset.mode, 'pick');
  // One row: the tool choice, named "道具", then a rule, then the switch for
  // the turning force of the wrench.
  assert.match(page.markup(), /<div class="tool-head">\s*<div class="mode-switch" role="radiogroup" aria-labelledby="tool-mode-label"><span id="tool-mode-label" class="mode-label">道具<\/span><button type="button" role="radio" id="tool-mode-pick" aria-checked="false" tabindex="-1">ピック<\/button><button type="button" role="radio" id="tool-mode-gun" aria-checked="false" tabindex="-1">ピックガン<\/button><button type="button" role="radio" id="tool-mode-electric" aria-checked="false" tabindex="-1" aria-label="電動ピックガン">電動<span class="mode-tail">ピックガン<\/span><\/button><button type="button" role="radio" id="tool-mode-bump" aria-checked="false" tabindex="-1" aria-label="バンプキー">バンプ<span class="mode-tail">キー<\/span><\/button><\/div>\s*<span class="tool-head-rule" aria-hidden="true"><\/span>\s*<label class="tension-switch" for="tool-tension">.*?<span class="tension-label" data-tool-mode="pick gun electric">レンチで<wbr>回す力を<wbr>かける<\/span><span class="tension-label" data-tool-mode="bump" hidden>鍵を<wbr>軽く回す<\/span><\/label>\s*<label class="tension-switch hint-switch" for="tool-hint" data-tool-mode="pick"><input type="checkbox" role="switch" id="tool-hint"><span class="switch-track" aria-hidden="true"><\/span><span class="tension-label">ヒント<\/span><\/label>\s*<\/div>/);
  click('tool-mode-gun');
  assert.equal(panel.dataset.mode, 'gun');
  assert.equal(text('tool-guide'), 'テンション（回す力）をかけて引き金を引くと、ピックガンの針が5本のピンを一度にたたきます。');
  assert.match(text('tool-body'), /^まず、上のスイッチでテンション（回す力）をかけてください。/);
  assert.equal(page.elements.get('gun-fire').dataset.locked, false);
  // The choice survives a change of language, but is never written to storage.
  click('language');
  assert.equal(panel.dataset.mode, 'gun');
  assert.doesNotMatch(read('app.js'), /save\('toolMode'\)|save\('gunStrength'\)/);
  click('tool-mode-pick');
  assert.equal(panel.dataset.mode, 'pick');
});

test('pressing the pick gun in the diagram pulls the trigger, and does nothing while it cannot', () => {
  const { page, click, tension, panel } = gunPage('ja');
  const pressGun = () => page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-gun-trigger]' ? {} : null } });
  // With the pick, the same place does nothing.
  pressGun();
  assert.equal(panel.dataset.gunResult, '');
  click('tool-mode-gun'); tension(true); click('gun-strong');
  pressGun();
  assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount], ['set', 5]);
  click('tool-turn');
  assert.equal(panel.dataset.angle, 35);
  pressGun();
  assert.equal(panel.dataset.angle, 35);
  assert.equal(panel.dataset.gunResult, 'set');
  assert.match(read('diagrams.js'), /'data-gun-trigger': 'true'[^}]*'aria-hidden': 'true'/);
  // Seen from the key side, the wrench in the front view is one straight bar.
  assert.match(read('diagrams.js'), /d: 'M 52 326 V 366'[^}]*'data-part': 'tension-wrench-front'/);
  assert.doesNotMatch(read('diagrams.js'), /V 358 H 72/);
});

test('the pick gun gives the expected result for each strength, with and without tension', () => {
  for (const lang of ['ja', 'en']) {
    for (const [strength, on, result, count, short] of [
      ['weak', false, 'dropped', 0, '2 4'], ['normal', false, 'dropped', 0, '2'], ['strong', false, 'dropped', 0, ''],
      ['weak', true, 'blocked', 0, '2 4'], ['normal', true, 'blocked', 0, '2'], ['strong', true, 'set', 5, '']
    ]) {
      const { click, text, tension, panel, page } = gunPage(lang);
      click('tool-mode-gun');
      if (on) tension(true);
      click('gun-' + strength);
      click('gun-fire');
      const name = lang + ' ' + strength + (on ? ' with tension' : '');
      assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount, panel.dataset.short], [result, count, short], name);
      if (!on) assert.match(text('tool-body'), lang === 'ja' ? /回す力がないので、バネに押されて元に戻りました。上のスイッチでテンション（回す力）をかけ/ : /with no turning force the springs pushed them back down\. Switch on the tension/, name);
      if (result === 'set') {
        assert.match(text('tool-body'), lang === 'ja' ? /^上ピンが6段跳ね、5本とも一度にシアラインを越えました。/ : /^The driver pins jumped 6 steps, and all five passed the shear line/, name);
        assert.equal(text('tool-aha-text'), lang === 'ja' ? '上ピンが越えるのに要る高さ3・5・2・4・3は、合う鍵の鍵山の高さと同じです。' : 'The heights the driver pins must rise, 3, 5, 2, 4, 3, are the cut heights of the matching key.');
        assert.equal(page.elements.get('tool-turn').dataset.locked, false);
      }
      if (result === 'blocked') {
        assert.equal(text('tool-title'), lang === 'ja' ? (strength === 'weak' ? '越えきれなかった上ピン：2番と4番' : '越えきれなかった上ピン：2番') : (strength === 'weak' ? 'Driver pins that fell short: 2, 4' : 'Driver pin that fell short: 2'));
        assert.match(text('tool-body'), lang === 'ja' ? new RegExp('^上ピンは' + (strength === 'weak' ? 3 : 4) + '段跳ねましたが、' + (strength === 'weak' ? '2番と4番' : '2番') + 'はシアラインに届かず、内筒と外筒をまたいだままでした。そのため内筒は回れず、越えた上ピンも上に残らずに、5本とも戻りました。$') : /all five dropped back\.$/);
        assert.equal(text('tool-aha-text'), lang === 'ja' ? (strength === 'weak' ? '上ピンの下端は、2番が5＋3＝8、4番が6＋3＝9で、シアラインの10に届きません。' : '上ピンの下端は、2番が5＋4＝9で、シアラインの10に届きません。') :
          (strength === 'weak' ? 'Bottom of the driver pins: pin 2: 5+3=8; pin 4: 6+3=9. That is short of the shear line at 10.' : 'Bottom of the driver pin: pin 2: 5+4=9. That is short of the shear line at 10.'));
        assert.equal(page.elements.get('tool-turn').dataset.locked, true);
        // The trigger can be pulled again.
        assert.equal(page.elements.get('gun-fire').dataset.locked, false);
      }
    }
  }
});

test('with the pick gun, the plug opens after a strong shot, and pins that stayed up drop back on every reset', () => {
  const { click, text, tension, panel } = gunPage('ja');
  const success = () => { tension(true); click('gun-strong'); click('gun-fire'); assert.equal(panel.dataset.setCount, 5); };
  click('tool-mode-gun');
  success();
  // Pulling the trigger again does not reach driver pins that already stayed up.
  click('gun-fire');
  assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount], ['kept', 5]);
  click('tool-turn');
  assert.equal(panel.dataset.angle, 35);
  assert.equal(text('tool-title'), '開きました');
  // While the plug is turned, the trigger, the strengths and the switch cannot be used.
  click('gun-fire');
  assert.equal(panel.dataset.gunResult, 'kept');
  click('tool-turn');
  assert.deepEqual([panel.dataset.angle, panel.dataset.setCount, panel.dataset.tension], [0, 0, false]);
  // Turning the force off drops the pins back.
  success(); tension(false);
  assert.equal(panel.dataset.setCount, 0);
  assert.equal(text('tool-body'), '回す力を切ったので、ピンはすべて元に戻りました。もう一度スイッチを入れて、最初からやり直してください。');
  // Changing the strength drops them back and says so.
  success(); click('gun-weak');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.strength], [0, 'weak']);
  assert.match(text('tool-body'), /^強さを変えたので、上に残っていた上ピンは元に戻りました。/);
  // Start over: the turning force goes off and the strength goes back to normal.
  click('gun-strong'); success(); click('gun-reset');
  assert.deepEqual([panel.dataset.setCount, panel.dataset.tension, panel.dataset.strength, panel.dataset.mode], [0, false, 'normal', 'gun']);
  // Switching to the pick drops them back, and the pick works as before.
  success(); click('tool-mode-pick');
  assert.deepEqual([panel.dataset.mode, panel.dataset.setCount, panel.dataset.tension, panel.dataset.binding], ['pick', 0, true, 3]);
});

test('with the pick gun, the pick cannot be put in or moved', () => {
  const { page, click, panel } = gunPage('ja');
  click('tool-mode-gun');
  page.listeners.get('tool-tension:change')({ target: { checked: true } });
  page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: '2' } } : null } });
  page.listeners.get('tool-lift:input')({ target: { value: '2' } });
  assert.deepEqual([panel.dataset.pick, panel.dataset.lift, panel.dataset.setCount], ['', 0, 0]);
});

test('the electric pick gun goes in first, then switches on; a shaking needle cannot go in', () => {
  for (const lang of ['ja', 'en']) {
    const { page, click, text, tension, panel } = gunPage(lang);
    // The arrow keys move between the tools, as in a radio group.
    page.listeners.get('tool-mode-gun:keydown')({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(panel.dataset.mode, 'electric');
    assert.match(text('tool-body'), lang === 'ja' ? /^まず、先を鍵穴に入れます。/ : /^First, put the tip in the lock\./);
    // Switched on before going in: it will not go in, and the status says why.
    click('elec-switch');
    assert.equal(panel.dataset.elecOn, true);
    assert.equal(text('elec-switch'), lang === 'ja' ? 'スイッチを切る' : 'Switch off');
    click('elec-insert');
    assert.equal(panel.dataset.inserted, 0);
    assert.equal(text('tool-title'), lang === 'ja' ? '震えていて入れられません' : 'It is shaking and will not go in');
    assert.match(text('tool-aha-text'), lang === 'ja' ? /ふつうは、先を鍵穴に入れてからスイッチを入れます。/ : /Usually the tip goes in first/);
    // Switched off, the tip goes partly in; switched on again, it goes on in
    // while it shakes, and back out a little too.
    const gunKey = k => page.listeners.get('tool-side:keydown')({ key: k, target: { closest: selector => selector === '[data-elec-body]' ? {} : null }, preventDefault() {} });
    click('elec-switch'); gunKey('ArrowRight');
    assert.equal(panel.dataset.inserted, 0.25);
    click('elec-switch');
    assert.equal(panel.dataset.elecOn, true);
    gunKey('ArrowRight');
    assert.equal(panel.dataset.inserted, 0.5);
    assert.doesNotMatch(text('tool-title'), /入れられません|will not go in/);
    gunKey('ArrowLeft');
    assert.equal(panel.dataset.inserted, 0.25);
    click('elec-insert');
    assert.equal(panel.dataset.inserted, 1);
    click('elec-switch');
    assert.equal(panel.dataset.elecOn, false);
    assert.equal(text('elec-insert'), lang === 'ja' ? '鍵穴から出す' : 'Take the needle out');
    assert.match(text('tool-body'), lang === 'ja' ? /上のスイッチでテンション（回す力）をかけてから/ : /Switch on the tension \(a turning force\) above/);
    tension(true);
    // The keyboard on the gun in the diagram: up raises the needle, Enter switches.
    const key = k => page.listeners.get('tool-side:keydown')({ key: k, target: { closest: selector => selector === '[data-elec-body]' ? {} : null }, preventDefault() {} });
    key('ArrowUp'); key('ArrowUp');
    assert.equal(panel.dataset.lift, 0.5);
    key('Enter');
    assert.equal(panel.dataset.elecOn, true);
    // Raised too far: key pin 3 crosses the shear line.
    for (let i = 0; i < 10; i += 1) key('ArrowUp');
    assert.equal(panel.dataset.lift, 3);
    assert.equal(text('tool-title'), lang === 'ja' ? '上げすぎです' : 'Lifted too far');
    // Changing the tool switches it off and drops everything.
    click('tool-mode-pick');
    assert.deepEqual([panel.dataset.mode, panel.dataset.elecOn, panel.dataset.setCount], ['pick', false, 0]);
  }
});

test('the electric pick gun is told as a pick gun that strikes by itself: the five pass together, and no pin is said to be pinched', () => {
  for (const lang of ['ja', 'en']) {
    const ja = lang === 'ja';
    const { page, click, text, tension } = gunPage(lang);
    const aha = () => page.elements.get('tool-aha-text').textContent;
    const key = k => page.listeners.get('tool-side:keydown')({ key: k, target: { closest: selector => selector === '[data-elec-body]' ? {} : null }, preventDefault() {} });
    click('tool-mode-electric');
    click('elec-insert');
    tension(true);
    assert.match(aha(), ja ? /手動のピックガンのたたく動きを、震えで自動でくり返します。/ : /repeats the strike of a manual pick gun by itself/);
    // At height 0, pin 2 falls short, so the five never pass together.
    click('elec-switch');
    assert.match(text('tool-body'), ja ? /2番の上ピンが届かないので、5本がそろいません。/ : /driver pin 2 to pass the shear line, so the five never pass together/);
    // Raised a little, the shake throws all five past the shear line together.
    key('ArrowUp'); key('ArrowUp');
    assert.match(text('tool-body'), ja ? /5本がそろってシアラインを越えた一瞬に、内筒がわずかに回って上に残ります。/ : /when all five pass the shear line at once, the plug turns a tiny bit and they stay up/);
    assert.match(aha(), ja ? /仕組みは手動のピックガンと同じです。/ : /It works the same way as a manual pick gun\./);
    for (const said of [text('tool-body'), aha()]) assert.doesNotMatch(said, /挟まれ|1本ずつ|pinched|one at a time/);
  }
  assert.doesNotMatch(read('app.js'), /挟まれた順に1本ずつ|one at a time, in the order they get pinched/);
  assert.doesNotMatch(read('content.js'), /挟まれた上ピンから順に1本ずつ|starting with the pinched one/);
});

test('the strength and the tool are radio groups: one stop for the Tab key each', () => {
  const { page, click } = gunPage('ja');
  const markup = page.markup();
  assert.match(markup, /<div class="mode-switch" role="radiogroup"/);
  assert.match(markup, /<div id="gun-strength" class="gun-strength" role="radiogroup"/);
  // Each choice starts out of the Tab order; renderTool() puts the chosen one in.
  assert.equal((markup.match(/role="radio"[^>]*tabindex="-1"/g) || []).length, 13);
  assert.match(read('app.js'), /node\.setAttribute\('aria-checked',chosen\);node\.tabIndex=chosen\?0:-1;/);
  click('tool-mode-gun');
  const panel = page.elements.get('panel-tool');
  page.listeners.get('gun-normal:keydown')({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(panel.dataset.strength, 'strong');
  page.listeners.get('gun-strong:keydown')({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(panel.dataset.strength, 'weak');
  page.listeners.get('tool-mode-gun:keydown')({ key: 'End', preventDefault() {} });
  assert.equal(panel.dataset.mode, 'bump');
});

test('the bump key goes all the way in and rests there, a strike works from there, and the key turns the plug', () => {
  for (const lang of ['ja', 'en']) {
    const { page, click, text, tension, panel } = gunPage(lang);
    page.listeners.get('tool-mode-electric:keydown')({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(panel.dataset.mode, 'bump');
    // No wrench with the bump key: the switch turns the key itself.
    assert.match(text('tool-body'), lang === 'ja' ? /^まず、バンプキーを鍵穴に入れます。/ : /^First, put the bump key in the lock\./);
    click('bump-strike');
    assert.equal(text('tool-body'), lang === 'ja' ? 'バンプキーが鍵穴に入っていないので、たたいても何も起きません。先に「鍵を入れる」を押してください。' : 'The bump key is not in the lock, so striking does nothing. Press “Insert key” first.');
    click('bump-insert');
    assert.equal(panel.dataset.bump, 'in');
    assert.equal(text('bump-insert'), lang === 'ja' ? '鍵を抜く' : 'Pull key out');
    assert.match(text('tool-body'), lang === 'ja' ? /^鍵が奥まで入り、バネに押されて少しだけ戻っています。/ : /^The key has gone all the way in, and the springs have pushed it back a little\./);
    // No turning force: the driver pins jump and drop back.
    click('bump-strike');
    assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount], ['dropped', 0]);
    assert.match(text('tool-body'), lang === 'ja' ? /上のスイッチで鍵を軽く回してから、もう一度たたいてください。$/ : /Turn the key lightly with the switch above, then strike again\.$/);
    tension(true);
    // The driver pins jump from the tops of the key pins the strike has lifted (5 + 1.875 for pin 2).
    click('gun-weak'); click('bump-strike');
    assert.deepEqual([panel.dataset.gunResult, panel.dataset.short], ['blocked', '2']);
    assert.equal(text('tool-aha-text'), lang === 'ja' ? '上ピンの下端（下ピンの長さ＋鍵に押し上げられた分＋跳ねた高さ）は、2番が5＋1.875＋3＝9.875で、シアラインの10に届きません。' : 'Bottom of the driver pin (key pin length + lift from the key + jump): pin 2: 5+1.875+3=9.875. That is short of the shear line at 10.');
    click('gun-normal'); click('bump-strike');
    // The ring pushes the key back: it is still resting in the lock and can be struck again.
    assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount, panel.dataset.bump], ['set', 5, 'in']);
    click('tool-turn');
    assert.equal(panel.dataset.angle, 35);
    click('tool-turn');
    assert.deepEqual([panel.dataset.angle, panel.dataset.setCount], [0, 0]);
  }
});

test('the bump key has no ring switch and no pull-back step; the keyboard moves it in and out, and pulling it out drops the pins', () => {
  const { page, click, tension, panel } = gunPage('ja');
  click('tool-mode-bump');
  assert.equal(page.elements.has('bump-ring'), false);
  assert.doesNotMatch(page.markup(), /id="bump-ring"|1段手前/);
  const key = k => page.listeners.get('tool-side:keydown')({ key: k, target: { closest: selector => selector === '[data-bump-body]' ? {} : null }, preventDefault() {} });
  key('ArrowRight');
  assert.equal(panel.dataset.bump, 'in');
  tension(true); click('gun-strong');
  key('Enter');
  assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount, panel.dataset.bump], ['set', 5, 'in']);
  // Pulling the key out takes the turning force away: every pin drops back.
  key('ArrowLeft');
  assert.deepEqual([panel.dataset.bump, panel.dataset.setCount, panel.dataset.tension], ['out', 0, false]);
  key('End');
  assert.equal(panel.dataset.bump, 'in');
  key('Home');
  assert.equal(panel.dataset.bump, 'out');
});

test('with the bump key out of the lock there is no key to turn: no turning force, and the switch is off', () => {
  const { page, click, tension, panel } = gunPage('ja');
  // Tension on with the pick, then switch to the bump key: it starts out of the lock.
  tension(true);
  assert.equal(panel.dataset.tension, true);
  click('tool-mode-bump');
  assert.deepEqual([panel.dataset.bump, panel.dataset.tension, page.elements.get('tool-tension').disabled], ['out', false, true]);
  // The switch cannot turn it on while the key is out.
  tension(true);
  assert.equal(panel.dataset.tension, false);
  click('bump-insert');
  assert.equal(page.elements.get('tool-tension').disabled, false);
  tension(true);
  assert.equal(panel.dataset.tension, true);
  // Back to the pick: the switch works without a key.
  click('bump-insert');
  click('tool-mode-pick');
  assert.equal(page.elements.get('tool-tension').disabled, false);
  tension(true);
  assert.equal(panel.dataset.tension, true);
});

test('the three keys to compare: only the filed key with a thin ring opens; the thick ring and the unfiled tip say why not', () => {
  for (const lang of ['ja', 'en']) {
    const { page, click, text, tension, panel } = gunPage(lang);
    click('tool-mode-bump');
    assert.equal(panel.dataset.variant, 'filed');
    const results = {};
    for (const variant of ['filed', 'thick', 'tipless']) {
      click('bump-' + variant);
      // Switching takes the key out of the lock.
      assert.deepEqual([panel.dataset.variant, panel.dataset.bump, panel.dataset.setCount], [variant, 'out', 0]);
      click('bump-insert');
      const node = page.elements.get('tool-aha-text');
      const aha = (node.parts || []).map(part => typeof part === 'string' ? part : part.tag === 'wbr' ? '' : part.textContent).join('') || node.textContent || '';
      if (variant !== 'filed') assert.match(aha, variant === 'thick' ? (lang === 'ja' ? /ゴムの輪が厚いので、鍵が奥まで入りません。/ : /The rubber ring is thick/) : (lang === 'ja' ? /先を削っていないので、先が奥に当たって止まります。/ : /The tip is not filed/));
      tension(true); click('gun-strong'); click('bump-strike');
      results[variant] = [panel.dataset.gunResult, panel.dataset.setCount];
      if (variant !== 'filed') assert.match(text('tool-body'), lang === 'ja' ? /上ピンは跳ねません。$/ : /the driver pins do not jump\.$/i);
    }
    assert.deepEqual(results, { filed: ['set', 5], thick: ['nopush', 0], tipless: ['nopush', 0] });
    // The arrow keys move along the three.
    page.listeners.get('bump-tipless:keydown')({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(panel.dataset.variant, 'filed');
  }
});

test('with the pick only, the lock can have an anti-picking pin: a false set, then counter-rotation, and the other tools use standard pins', () => {
  for (const lang of ['ja', 'en']) {
    const { page, click, text, tension, panel } = gunPage(lang);
    const ja = lang === 'ja';
    const pin = i => page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: String(i) } } : null } });
    const lift = value => page.listeners.get('tool-lift:input')({ target: { value: String(value) } });
    const lower = () => page.listeners.get('tool-release:click')();
    const markup = page.markup();
    // The row of locks is shown with the pick only.
    assert.match(markup, /<div id="lock-type" class="gun-strength lock-type" role="radiogroup" aria-labelledby="lock-type-label" data-tool-mode="pick">/);
    assert.match(markup, ja ? />ピン<\/span>.*>ふつう<.*>スプール<.*>マッシュルーム</ : />Pin<\/span>.*>Standard<.*>Spool<.*>Mushroom</);
    assert.equal(panel.dataset.lock, 'normal');
    page.listeners.get('tool-hint:change')({ target: { checked: true } });
    tension(true);
    click('lock-spool');
    // Changing the lock takes the pick out; the tension stays on.
    assert.deepEqual([panel.dataset.lock, panel.dataset.tension, panel.dataset.pick, panel.dataset.setCount], ['spool', true, '', 0]);
    for (const i of [2, 4]) { pin(i); lift(10 - [7, 5, 8, 6, 7][i]); lower(); }
    assert.equal(panel.dataset.binding, 2);
    pin(1); lift(2);
    assert.equal(panel.dataset.caught, 'waist');
    assert.equal(panel.dataset.binding, 1);
    assert.match(text('tool-body'), ja ? /^2番のくびれがシアラインに来て、内筒がわずかに回りました（フォールスセット）。/ : /^The waist of driver pin 2 reached the shear line, and the plug turned a tiny bit \(a false set\)\./);
    lower();
    for (const i of [0, 3]) { pin(i); lift(10 - [7, 5, 8, 6, 7][i]); lower(); }
    assert.deepEqual([panel.dataset.setCount, panel.dataset.binding, panel.dataset.caught], [4, 2, 'waist']);
    assert.match(text('tool-body'), ja ? /^2番はスプールピンで、くびれがシアラインに引っかかっています（フォールスセット）。/ : /^Pin 2 is a spool pin, and its waist is caught at the shear line \(a false set\)\./);
    assert.equal(page.elements.get('tool-turn').dataset.locked, true);
    pin(1); lift(4);
    assert.equal(panel.dataset.caught, 'counter');
    assert.equal(text('tool-title'), ja ? '内筒が押し戻されています' : 'The plug is being pushed back');
    assert.match(text('tool-body'), ja ? /（カウンターローテーション）。1番と4番の上ピンが落ちました。/ : /\(counter-rotation\)\. Driver pins 1 and 4 dropped\./);
    assert.equal(panel.dataset.setCount, 2);
    lift(5);
    assert.deepEqual([panel.dataset.caught, panel.dataset.setCount, panel.dataset.binding], ['', 3, 1]);
    lower();
    for (const i of [0, 3]) { pin(i); lift(10 - [7, 5, 8, 6, 7][i]); lower(); }
    assert.equal(page.elements.get('tool-turn').dataset.locked, false);
    // The other tools pick a lock with standard pins, and the pick gets its lock back.
    click('tool-mode-gun'); tension(true); click('gun-strong'); click('gun-fire');
    assert.deepEqual([panel.dataset.gunResult, panel.dataset.setCount], ['set', 5]);
    click('tool-mode-pick');
    assert.equal(panel.dataset.lock, 'spool');
    pin(1); lift(2);
    // Pin 3 is pinched first, so lifting pin 2 does not catch it.
    assert.equal(panel.dataset.caught, '');
    // The arrow keys move along the three locks; the choice is not saved.
    page.listeners.get('lock-spool:keydown')({ key: 'ArrowRight', preventDefault() {} });
    assert.equal(panel.dataset.lock, 'mushroom');
    assert.doesNotMatch(read('app.js'), /save\('lockType'\)/);
  }
});

test('with the pick, the hint switch shows or hides which pin is pinched; it is off at first, and changes nothing else', () => {
  for (const lang of ['ja', 'en']) {
    const { page, text, tension, panel } = gunPage(lang);
    const ja = lang === 'ja';
    const pin = i => page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: String(i) } } : null } });
    const lift = value => page.listeners.get('tool-lift:input')({ target: { value: String(value) } });
    const lower = () => page.listeners.get('tool-release:click')();
    const hint = on => page.listeners.get('tool-hint:change')({ target: { checked: on } });
    const aha = () => { const node = page.elements.get('tool-aha-text'); return (node.parts || []).map(part => typeof part === 'string' ? part : part.textContent || '').join('') || node.textContent || ''; };
    const lastDraw = () => page.drawn[page.drawn.length - 1];
    // A switch at the right end of the row above the diagram, for the pick only. Off at first, and not saved.
    assert.match(page.markup(), new RegExp('<label class="tension-switch hint-switch" for="tool-hint" data-tool-mode="pick"><input type="checkbox" role="switch" id="tool-hint"><span class="switch-track" aria-hidden="true"></span><span class="tension-label">' + (ja ? 'ヒント' : 'Hint') + '</span></label>\\s*</div>'));
    assert.doesNotMatch(read('app.js'), /save\('hint'\)/);
    assert.deepEqual([panel.dataset.hint, lastDraw().hint, page.elements.get('legend-binding').hidden], [false, false, false]);
    assert.ok(read('app.js').includes("$('tool-hint').checked=state.hint;"));
    // Off: no sentence names the pinched pin.
    const named = ja ? /いま挟まれている|が挟まれました|[1-5]番の上ピンが、穴のふちに|[1-5]番を押し上げます|図の[①-⑤]/ : /pinched right now is|is pinched next|Driver pin \d is pinched|Push pin \d up|Select circle \d/;
    tension(true);
    const seen = [];
    const step = () => { seen.push(text('tool-body') + ' ' + aha()); assert.doesNotMatch(text('tool-body') + aha(), named, seen[seen.length - 1]); };
    step();
    pin(0); step(); lift(3); step();
    assert.match(text('tool-body'), ja ? /^1番は挟まれていないので、ピックを下げると元に戻ります。$/ : /^Pin 1 is not pinched, so it drops back when the pick is lowered\.$/);
    lower(); step();
    pin(2); lift(2); step(); lower(); step();
    assert.equal(text('tool-body'), ja ? '3番の上ピンがシアラインの上に残りました。内筒がわずかに回りました。' : 'Driver pin 3 stayed above the shear line. The plug turned a tiny bit.');
    // Turning the hint on changes only what is shown.
    const before = [panel.dataset.setCount, panel.dataset.binding, panel.dataset.lift, panel.dataset.pick, panel.dataset.order];
    hint(true);
    assert.deepEqual([panel.dataset.setCount, panel.dataset.binding, panel.dataset.lift, panel.dataset.pick, panel.dataset.order], before);
    assert.deepEqual([panel.dataset.hint, lastDraw().hint, page.elements.get('legend-binding').hidden], [true, true, false]);
    assert.match(text('tool-body'), ja ? /次は5番が挟まれました。$/ : /pin 5 is pinched next\.$/);
    hint(false);
    assert.deepEqual([panel.dataset.setCount, panel.dataset.binding], before.slice(0, 2));
    assert.doesNotMatch(text('tool-body'), named);
    // The anti-picking pin: the false set is the result of a move, so it is still told.
    page.listeners.get('lock-spool:click')({ target: { closest() { return null; } } });
    for (const i of [2, 4]) { pin(i); lift([3, 5, 2, 4, 3][i]); lower(); }
    pin(1); lift(2); step();
    assert.match(text('tool-body'), ja ? /^2番のくびれがシアラインに来て、内筒がわずかに回りました（フォールスセット）。上ピンは、まだシアラインをまたいだままです。$/ : /\(a false set\)\. The driver pin is still across the shear line\.$/);
    lower(); step(); pin(4); step();
    assert.match(aha(), ja ? /2番はスプールピンで、くびれがシアラインに引っかかっています（フォールスセット）。/ : /Pin 2 is a spool pin, and its waist is caught/);
    // The other tools have no hint switch, and strike all five pins at once,
    // so the legend has no line for a pinched pin.
    page.listeners.get('tool-mode-electric:click')({ target: { closest() { return null; } } });
    assert.deepEqual([lastDraw().hint, page.elements.get('legend-binding').hidden], [true, true]);
    page.listeners.get('tool-mode-gun:click')({ target: { closest() { return null; } } });
    assert.deepEqual([lastDraw().hint, page.elements.get('legend-binding').hidden], [true, true]);
  }
});

test('with the pick, no tension and the hint on, the status says no pin is pinched; not with the hint off, with tension, or with other tools', () => {
  for (const lang of ['ja', 'en']) {
    const { page, text, tension, panel } = gunPage(lang);
    const ja = lang === 'ja';
    const sentence = ja ? 'テンションをかけていないので、挟まれているピンはありません。' : 'No tension is applied, so no pin is pinched.';
    const pin = i => page.listeners.get('tool-side:click')({ target: { closest: selector => selector === '[data-tool-pin]' ? { dataset: { toolPin: String(i) } } : null } });
    const lift = value => page.listeners.get('tool-lift:input')({ target: { value: String(value) } });
    const lower = () => page.listeners.get('tool-release:click')();
    const hint = on => page.listeners.get('tool-hint:change')({ target: { checked: on } });
    const aha = () => { const node = page.elements.get('tool-aha-text'); return (node.parts || []).map(part => typeof part === 'string' ? part : part.textContent || '').join('') || node.textContent || ''; };
    const said = () => (text('tool-body') + aha()).includes(sentence);
    // Off at first: not said.
    assert.equal(panel.dataset.tension, false);
    assert.equal(said(), false);
    hint(true);
    assert.equal(aha(), sentence);
    assert.equal(page.elements.get('tool-aha').hidden, false);
    // Said in each state with no tension: the pick under a pin, pushed up, lowered.
    pin(2); assert.equal(aha(), sentence);
    lift(2); assert.equal(aha(), sentence);
    lower(); assert.equal(aha(), sentence);
    // It changes only what is said, not the pins.
    assert.deepEqual([panel.dataset.setCount, panel.dataset.binding], [0, '']);
    hint(false);
    assert.equal(said(), false);
    assert.equal(page.elements.get('tool-aha').hidden, true);
    // With tension, a pin is pinched, so the sentence is not said.
    hint(true); tension(true);
    assert.equal(said(), false);
    tension(false);
    assert.equal(aha(), sentence);
    // The other tools never say it.
    for (const mode of ['gun', 'electric', 'bump']) {
      page.listeners.get('tool-mode-' + mode + ':click')({ target: { closest() { return null; } } });
      assert.equal(said(), false, mode);
    }
  }
});

test('the legend line for the pinched pin is a color key: always shown with the pick, whatever the hint or the tension, and never with the tools that strike all five pins', () => {
  for (const lang of ['ja', 'en']) {
    const { page, click, tension } = gunPage(lang);
    const hint = on => page.listeners.get('tool-hint:change')({ target: { checked: on } });
    const hidden = () => page.elements.get('legend-binding').hidden;
    const lastDraw = () => page.drawn[page.drawn.length - 1];
    click('tool-mode-pick');
    for (const on of [false, true]) {
      tension(on);
      for (const shown of [false, true]) {
        hint(shown);
        assert.equal(hidden(), false, [on, shown].join(' '));
      }
    }
    tension(false);
    // The marks in the diagram still follow the hint and the tension.
    hint(false); tension(true);
    assert.equal(lastDraw().hint, false);
    // The electric pick gun strikes all five pins at once like the pick gun,
    // so no pin is marked as pinched, with or without tension.
    click('tool-mode-electric');
    for (const on of [false, true]) {
      tension(on);
      assert.ok(lastDraw().pins.every(pin => !pin.binding), String(on));
      assert.equal(hidden(), true);
    }
    for (const mode of ['gun', 'bump']) {
      click('tool-mode-' + mode);
      assert.equal(hidden(), true, mode);
    }
  }
});
