'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const core = require('../core.js');

test('published README examples reproduce the stated junctions and alignment counts in both languages', () => {
  for (const name of ['README.md', 'README.en.md']) {
    const examples = [...read(name).matchAll(/\|[^\n]*`(\[[\d, ]+\])`[^\n]*`(\[[\d, ]+\])`[^\n]*`?(\d)\/5`?[^\n]*\|/g)];
    assert.equal(examples.length, 3, name);
    for (const [, key, junctions, count] of examples) {
      const result = core.sample(JSON.parse(key), 1);
      assert.deepEqual(result.pins.map(pin => pin.boundary), JSON.parse(junctions), name + ': ' + key);
      assert.equal(result.alignedCount, Number(count));
    }
  }
});

test('README metadata and both language editions reference the published project and complete screenshots', () => {
  const ja = read('README.md'), en = read('README.en.md');
  for (const [field, value] of Object.entries({id: 'day133', slug: 'pin-tumbler-explorer', repo_url: 'https://github.com/ipusiron/pin-tumbler-explorer', demo_url: 'https://ipusiron.github.io/pin-tumbler-explorer/'})) {
    assert.match(ja, new RegExp('^' + field + ': *["\']?' + value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '["\']? *$', 'm'));
  }
  assert.deepEqual([...ja.matchAll(/^(#{2,6}) /gm)].map(m => m[1]), [...en.matchAll(/^(#{2,6}) /gm)].map(m => m[1]));
  for (const [name, source] of [['README.md', ja], ['README.en.md', en]]) {
    const images = [...source.matchAll(/!\[[^\]]*\]\((assets\/[^)]+)\)/g)];
    assert.equal(images.length, 2, name);
    for (const [, file] of images) {
      const bytes = fs.readFileSync(path.join(root, file));
      assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', file);
      assert.ok(bytes.length > 10000, file);
    }
  }
});

test('all learning and quiz destinations exist in both rendered language editions', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) {
    const html = context.PinContent.learning(lang);
    const cards = [...html.matchAll(/id="(theory-\d+)"/g)].map(m => m[1]);
    assert.deepEqual(cards, ['01', '02', '03', '04', '05', '06', '07', '08', '09', '10'].map(number => 'theory-' + number));
    // Two groups: six cards on how the lock opens, four on the words for a key.
    const groups = html.split('<section class="theory-group"').slice(1).map(part => (part.match(/<article /g) || []).length);
    assert.deepEqual(groups, [6, 4]);
    assert.equal((html.match(/<fieldset class="quiz-item"/g) || []).length, 5);
    assert.equal((html.match(/class="quiz-option"/g) || []).length, 15);
    assert.equal((html.match(/class="quiz-feedback sr-only"/g) || []).length, 5);
    const links = [...html.matchAll(/href="#(theory-\d+)"/g)].map(m => m[1]);
    assert.ok(links.length >= 6);
    for (const id of links) assert.ok(cards.includes(id), id);
    for (const [, id] of html.matchAll(/href="#([a-z][^"]*)"/g)) assert.ok(html.includes('id="' + id + '"'), id);
    // Each question sends a wrong answer to the card that explains it.
    const answers = context.PinContent.quiz(lang);
    assert.equal(answers.length, 5);
    answers.forEach((answer, i) => {
      assert.ok([0, 1, 2].includes(answer.correct));
      assert.ok(html.includes('id="quiz-review-' + i + '" href="#theory-' + answer.card + '"'), 'question ' + (i + 1));
    });
    assert.equal(answers.map(answer => answer.card).join(' '), '03 04 04 06 05');
    // The card a question points to has to contain the fact the question asks about.
    const card04 = html.slice(html.indexOf('id="theory-04"'), html.indexOf('id="theory-05"'));
    assert.match(card04, lang === 'en' ? /3,125 different keys/ : /3125通り/);
  }
});

test('the four cards on the words for a key keep their text', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  const html = context.PinContent.learning('ja');
  for (const sentence of [
    'この教材では、下ピンが当たる各刻みを「鍵山（かぎやま）」と呼びます。',
    '鍵山の高さは、背中（この図の下端）から、下ピンが接する刻みの底までの垂直距離です。',
    'この教材の「削る深さ」は、削る前の上端から刻みの底までの垂直距離です。',
    'ピッチは、隣り合うピンの接触位置の中心どうしを結ぶ横の間隔です。'
  ]) assert.ok(html.includes(sentence), sentence);
});

test('help has four sections in both languages', () => {
  const context = {};
  vm.runInNewContext(read('content.js'), context);
  for (const lang of ['ja', 'en']) assert.equal((context.PinContent.help(lang).match(/<h3>/g) || []).length, 4);
});

test('the standalone page has local assets and a restrictive CSP without inline executable content', () => {
  const html = read('index.html');
  assert.match(html, /default-src 'none'/);
  assert.match(html, /connect-src 'none'/);
  assert.doesNotMatch(html, /unsafe-inline|unsafe-eval|\son[a-z]+\s*=/i);
  for (const [, file] of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|svg))"/g)) assert.ok(fs.existsSync(path.join(root, file)), file);
  assert.match(read('app.js'), /href="https:\/\/github\.com\/ipusiron\/pin-tumbler-explorer" target="_blank" rel="noopener noreferrer"/);
});
